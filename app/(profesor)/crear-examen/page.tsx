'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Encabezado, Regla, Seccion, Etiqueta } from '@/components/ui/Editorial'

type EstadoExamen = 'oculto' | 'habilitado' | 'cerrado' | 'calificado'

interface Examen {
  id: string
  titulo: string
  estado: EstadoExamen
  modulo: string
  preguntas: number
  puntosAsignados: number
  puntajeMaximo: number
}

/** Forma que devuelve el select de arriba. Las relaciones anidadas de
 *  PostgREST no quedan bien tipadas por los tipos generados, así que se
 *  declara aquí lo que de verdad llega. */
interface FilaExamen {
  id: string
  title: string
  status: EstadoExamen
  max_score: number
  modules: { name: string } | null
  exam_questions: { points: number }[] | null
}

const ESTADO: Record<EstadoExamen, { texto: string; tono: 'exito' | 'neutro' | 'info' | 'aviso' }> = {
  oculto:     { texto: 'Borrador',   tono: 'neutro' },
  habilitado: { texto: 'Publicado',  tono: 'exito'  },
  cerrado:    { texto: 'Cerrado',    tono: 'aviso'  },
  calificado: { texto: 'Calificado', tono: 'info'   },
}

export default function ExamenesProfesor() {
  const router = useRouter()
  const [examenes, setExamenes] = useState<Examen[]>([])
  const [cargando, setCargando] = useState(true)
  const [ocupado, setOcupado] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Se incrementa para volver a pedir la lista después de publicar o duplicar,
  // en vez de llamar a la carga desde el manejador: así el efecto sigue siendo
  // el único sitio que escribe el estado y React no encadena renders.
  const [version, setVersion] = useState(0)
  const [seleccionados, setSeleccionados] = useState<Set<string>>(new Set())
  const [borrandoLote, setBorrandoLote] = useState(false)

  useEffect(() => {
    let vigente = true

    async function cargar() {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.replace('/login')
        return
      }

      // Dirección Académica y super_admin ven los de todos (la RLS ya se lo
      // permite); el profesor, solo los suyos.
      const { data: perfil } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle()
      const veTodos = perfil?.role === 'direccion_academica' || perfil?.role === 'super_admin' || perfil?.role === 'admin'
      let consulta = supabase
        .from('exams')
        .select('id, title, status, max_score, module_id, modules(name), exam_questions(points)')
        .order('created_at', { ascending: false })
      if (!veTodos) consulta = consulta.eq('teacher_id', user.id)
      const { data } = await consulta

      if (!vigente) return

      const filas = (data ?? []) as unknown as FilaExamen[]

      setExamenes(
        filas.map((e) => ({
          id: e.id,
          titulo: e.title,
          estado: e.status,
          modulo: e.modules?.name ?? 'Módulo',
          preguntas: e.exam_questions?.length ?? 0,
          puntosAsignados: (e.exam_questions ?? []).reduce((s, q) => s + Number(q.points), 0),
          puntajeMaximo: Number(e.max_score),
        })),
      )
      setCargando(false)
    }

    cargar()
    return () => { vigente = false }
  }, [router, version])

  function toggleSeleccion(id: string) {
    setSeleccionados((prev) => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  async function borrarSeleccionados() {
    if (seleccionados.size === 0) return
    const tienenPublicados = [...seleccionados].some(
      (id) => examenes.find((e) => e.id === id)?.estado !== 'oculto',
    )
    if (
      tienenPublicados &&
      !window.confirm(
        '¿Eliminar estos exámenes? Se borrarán también todos los intentos y calificaciones de los estudiantes. Esta acción no se puede deshacer.',
      )
    ) return

    setBorrandoLote(true)
    setError(null)
    const ids = [...seleccionados]

    const res = await fetch('/api/delete-exams', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids }),
    })

    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      setError(body.error ?? 'No se pudieron eliminar los exámenes.')
    } else {
      setExamenes((xs) => xs.filter((x) => !ids.includes(x.id)))
      setSeleccionados(new Set())
    }
    setBorrandoLote(false)
  }

  async function publicar(examen: Examen) {
    setOcupado(examen.id)
    setError(null)

    // La interfaz también valida, pero la garantía real es el disparador
    // trg_validate_exam_publish. Si la base dice que no, se muestra su mensaje.
    const { error: fallo } = await createClient()
      .from('exams')
      .update({ status: 'habilitado', published_at: new Date().toISOString() })
      .eq('id', examen.id)

    if (fallo) {
      setError(fallo.message)
    } else {
      setExamenes((xs) => xs.map((x) => (x.id === examen.id ? { ...x, estado: 'habilitado' } : x)))
    }
    setOcupado(null)
  }

  // "Usar en otro corte" (19-nov-2026). Antes "Duplicar para otro programa"
  // copiaba en el MISMO corte y perdía tipo, intentos, % y el enlace con la
  // unidad. Como los exámenes son por corte y las unidades se comparten entre
  // cortes del mismo módulo, un corte nuevo (p. ej. Inglés virtual para
  // PTMA-2026-II) necesita su propia copia enganchada en la misma unidad.
  const [destino, setDestino] = useState<{ examen: Examen; opciones: { id: string; nombre: string }[]; origen: string | null } | null>(null)

  async function duplicar(examen: Examen) {
    setError(null)
    const supabase = createClient()
    const { data: original } = await supabase.from('exams').select('cohort_id, module_id').eq('id', examen.id).single()
    if (!original) return
    const { data: mod } = await supabase.from('modules').select('program_id').eq('id', original.module_id).single()
    const { data: cohs } = await supabase
      .from('cohorts').select('id, name').eq('status', 'activa').eq('program_id', mod?.program_id ?? '').order('name')
    setDestino({ examen, opciones: (cohs ?? []).map((c) => ({ id: c.id, nombre: c.name })), origen: original.cohort_id })
  }

  async function duplicarEn(examen: Examen, cohortId: string) {
    setOcupado(examen.id)
    setError(null)
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { data: original } = await supabase.from('exams').select('*').eq('id', examen.id).single()
    if (!original) { setOcupado(null); return }

    const mismoCorte = cohortId === original.cohort_id
    // Copia completa: todo lo del examen salvo identidad y fechas de sistema.
    const { id: _id, created_at: _c, updated_at: _u, published_at: _p, published_by: _pb, ...resto } =
      original as unknown as Record<string, unknown> & { id: string; created_at?: string; updated_at?: string; published_at?: string; published_by?: string }
    void _id; void _c; void _u; void _p; void _pb
    const base = {
      ...resto,
      title: mismoCorte ? `${original.title} (copia)` : original.title,
      cohort_id: cohortId,
      teacher_id: user.id,
      status: 'oculto',
    }
    let { data: copia, error: falloExamen } = await supabase.from('exams').insert(base as never).select().single()
    let avisoPeso = false
    if (falloExamen && /100|suma|porcentaje|%/i.test(falloExamen.message)) {
      // El % no cabe en Notas de ese corte: se crea igual, con 0 %, y se avisa.
      ;({ data: copia, error: falloExamen } = await supabase.from('exams').insert({ ...base, weight: 0 } as never).select().single())
      avisoPeso = true
    }
    if (falloExamen || !copia) {
      setError(falloExamen?.message ?? 'No se pudo copiar el examen.')
      setOcupado(null)
      return
    }

    const { data: preguntas } = await supabase.from('exam_questions').select('*').eq('exam_id', examen.id)
    if (preguntas?.length) {
      await supabase.from('exam_questions').insert(
        preguntas.map((q) => ({
          exam_id: copia!.id,
          order_index: q.order_index,
          type: q.type,
          statement: q.statement,
          options: q.options,
          correct_answer: q.correct_answer,
          points: q.points,
          rubric: q.rubric,
          learning_guide_id: q.learning_guide_id,
        })),
      )
    }

    // Se engancha en la misma unidad, justo donde estaba el original.
    const unidad = (original as unknown as { unit_id: string | null }).unit_id
    if (unidad) {
      const { siguienteOrdenUnidad } = await import('@/lib/unidad-orden')
      await supabase.from('unit_items').insert({
        unit_id: unidad, type: 'quiz', exam_id: copia.id, order_index: await siguienteOrdenUnidad(supabase, unidad),
      } as never)
    }

    // Publicado si el original lo estaba (los puntos ya cuadraban).
    if (original.status === 'habilitado' && !mismoCorte) {
      await supabase.from('exams').update({ status: 'habilitado' }).eq('id', copia.id)
    }

    if (avisoPeso) setError('Se copió, pero con 0 % en Notas: el % del original no cabía en ese corte. Ajústalo en «Editar».')
    setDestino(null)
    setVersion((v) => v + 1)
    setOcupado(null)
  }

  if (cargando) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <p className="text-sm text-zr-text-muted">Cargando exámenes…</p>
      </div>
    )
  }

  const borradores = examenes.filter((e) => e.estado === 'oculto')
  const publicados = examenes.filter((e) => e.estado !== 'oculto')

  const esBorrador = (e: Examen) => e.estado === 'oculto'

  const Tarjeta = ({ e, i }: { e: Examen; i: number }) => {
    const cuadran = e.puntosAsignados === e.puntajeMaximo
    const seleccionado = seleccionados.has(e.id)
    return (
      <div
        className={`zr-card animate-rise overflow-hidden transition-all ${seleccionado ? 'ring-2 ring-zr-blue' : ''}`}
        style={{ animationDelay: `${60 * i}ms` }}
      >
        <div className="p-5">
          <div className="flex items-start gap-3">
            {/* Checkbox — solo en borradores */}
            <input
              type="checkbox"
              checked={seleccionado}
              onChange={() => toggleSeleccion(e.id)}
              className="mt-1 h-5 w-5 shrink-0 cursor-pointer accent-zr-blue"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-base font-bold text-zr-text">{e.titulo}</h3>
                <Etiqueta tono={ESTADO[e.estado].tono}>{ESTADO[e.estado].texto}</Etiqueta>
              </div>
              <p className="mt-0.5 text-sm text-zr-text-muted">{e.modulo}</p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-6 border-t border-zr-border/60 pt-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-zr-text-muted">Preguntas</p>
              <p className="zr-metric mt-1 text-xl text-zr-text">{e.preguntas}</p>
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-zr-text-muted">Puntos</p>
              <p className={`zr-metric mt-1 text-xl ${cuadran ? 'text-zr-success' : 'text-zr-error'}`}>
                {e.puntosAsignados} / {e.puntajeMaximo}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 border-t border-zr-border bg-zr-bg/40 p-4">
          {esBorrador(e) ? (
            <>
              <button
                onClick={() => publicar(e)}
                disabled={ocupado === e.id || !cuadran || e.preguntas === 0}
                title={!cuadran ? 'Los puntos tienen que sumar el puntaje máximo' : undefined}
                className="min-h-11 flex-1 rounded-lg bg-zr-success px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-zr-success/90 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {ocupado === e.id ? 'Publicando…' : 'Publicar'}
              </button>
              <button
                onClick={() => router.push(`/crear-examen/${e.id}`)}
                disabled={ocupado === e.id}
                className="min-h-11 rounded-lg border border-zr-blue px-4 py-2.5 text-sm font-semibold text-zr-blue transition-colors hover:bg-zr-blue/8 disabled:opacity-40"
              >
                Editar
              </button>
              <button
                onClick={() => duplicar(e)}
                disabled={ocupado === e.id}
                className="min-h-11 rounded-lg border border-zr-border px-4 py-2.5 text-sm font-semibold text-zr-text transition-colors hover:border-zr-blue/30 disabled:opacity-40"
              >
                Duplicar
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => router.push(`/calificar/${e.id}`)}
                className="min-h-11 flex-1 rounded-lg bg-zr-blue px-4 py-2.5 text-sm font-bold text-white transition-opacity hover:opacity-95"
              >
                Ver entregas / Calificar
              </button>
              <button
                onClick={() => duplicar(e)}
                disabled={ocupado === e.id}
                className="min-h-11 rounded-lg border border-zr-border px-4 py-2.5 text-sm font-semibold text-zr-text transition-colors hover:border-zr-blue/45 disabled:opacity-40"
              >
                {ocupado === e.id ? 'Copiando…' : 'Usar en otro corte'}
              </button>
              <button
                onClick={async () => {
                  if (!window.confirm(
                    '¿Eliminar este examen? Se borrarán todos los intentos y calificaciones de los estudiantes.',
                  )) return
                  setOcupado(e.id)
                  setError(null)
                  const res = await fetch('/api/delete-exams', {
                    method: 'DELETE',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ ids: [e.id] }),
                  })
                  if (!res.ok) {
                    const body = await res.json().catch(() => ({}))
                    setError(body.error ?? 'No se pudo eliminar el examen.')
                  } else {
                    setExamenes((xs) => xs.filter((x) => x.id !== e.id))
                  }
                  setOcupado(null)
                }}
                disabled={ocupado === e.id}
                className="min-h-11 rounded-lg border border-zr-error/60 px-4 py-2.5 text-sm font-semibold text-zr-error transition-colors hover:bg-zr-error/8 disabled:opacity-40"
              >
                Eliminar
              </button>
            </>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-11 px-5 pt-[calc(3.5rem+env(safe-area-inset-top))]">
      {destino && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/60" onClick={() => setDestino(null)}>
          <div
            className="w-full max-w-md space-y-3 rounded-t-3xl border border-zr-border bg-zr-bg p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
            onClick={(ev) => ev.stopPropagation()}
          >
            <p className="text-sm font-bold text-zr-text">¿Para qué corte es «{destino.examen.titulo}»?</p>
            <p className="text-xs text-zr-text-muted">
              Se copia completo (preguntas, tipo, intentos y %) y queda en la misma unidad. Cada corte ve solo su examen.
            </p>
            <div className="space-y-2">
              {destino.opciones.map((c) => (
                <button
                  key={c.id}
                  onClick={() => duplicarEn(destino.examen, c.id)}
                  disabled={ocupado === destino.examen.id}
                  className="flex min-h-12 w-full items-center justify-between rounded-xl border border-zr-border px-4 text-left text-sm font-semibold text-zr-text disabled:opacity-50"
                >
                  <span>{c.nombre}</span>
                  {c.id === destino.origen && <span className="text-xs text-zr-text-muted">copia en el mismo corte</span>}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
      {/* Bug real reportado en vivo (8-nov-2026): no había ningún acceso a
          esta pantalla desde el menú -- un examen creado dentro de una
          unidad se quedaba sin publicar porque no había forma de
          encontrar dónde publicarlo. Ahora es una pestaña fija ("Exámenes"
          en app/(profesor)/layout.tsx), así que ya no hace falta
          BotonVolver (las pestañas principales no lo llevan).
          Pedido explícito, mismo reporte: aquí SOLO se ve/edita/publica/
          borra lo que ya existe -- crear un examen nuevo sigue siendo
          solo desde dentro de una unidad, en Aula Virtual. */}
      <Encabezado
        sobretitulo="Docencia"
        titulo="Exámenes"
        descripcion={`${examenes.length} en total · ${borradores.length} sin publicar`}
      />

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => router.push('/calificar')}
          className="min-h-11 rounded-xl bg-zr-blue/15 px-4 text-xs font-bold text-zr-blue-light transition-colors hover:bg-zr-blue hover:text-white sm:text-sm"
        >
          Bandeja por corregir
        </button>
        <button
          type="button"
          onClick={() => router.push('/rehabilitaciones')}
          className="min-h-11 rounded-xl border border-zr-border bg-zr-surface px-4 text-xs font-bold text-zr-text transition-colors hover:border-zr-blue sm:text-sm"
        >
          Apelaciones de intento
        </button>
        <button
          type="button"
          onClick={() => router.push('/unidades-docente')}
          className="min-h-11 rounded-xl border border-zr-border bg-zr-bg px-4 text-xs font-semibold text-zr-text-muted transition-colors hover:border-zr-blue hover:text-zr-text sm:text-sm"
        >
          + Crear examen dentro de una Unidad →
        </button>
      </div>

      {/* Barra de selección masiva */}
      {seleccionados.size > 0 && (
        <div className="flex items-center justify-between rounded-xl border border-zr-error/30 bg-zr-error/10 px-5 py-4">
          <p className="text-sm font-semibold text-zr-error">
            {seleccionados.size} {seleccionados.size === 1 ? 'examen seleccionado' : 'exámenes seleccionados'}
          </p>
          <div className="flex gap-3">
            <button
              onClick={() => setSeleccionados(new Set())}
              className="rounded-lg border border-zr-border px-4 py-2 text-sm font-semibold text-zr-text"
            >
              Cancelar
            </button>
            <button
              onClick={borrarSeleccionados}
              disabled={borrandoLote}
              className="rounded-lg bg-zr-error px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
            >
              {borrandoLote ? 'Borrando…' : 'Eliminar seleccionados'}
            </button>
          </div>
        </div>
      )}

      <Regla delay={60} />

      {error && (
        <p className="rounded-lg border border-zr-error/30 bg-zr-error/12 px-4 py-3 text-sm font-medium text-zr-error">
          {error}
        </p>
      )}

      {examenes.length === 0 ? (
        <div className="zr-card animate-rise p-12 text-center" style={{ animationDelay: '120ms' }}>
          <p className="text-lg font-semibold text-zr-text">Todavía no has creado exámenes</p>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-zr-text-muted">
            Un examen se crea desde dentro de una unidad, en Aula Virtual -- aquí aparece apenas
            lo crees, para que lo publiques, lo edites o lo borres.
          </p>
          <button
            onClick={() => router.push('/unidades-docente')}
            className="mt-8 rounded-lg bg-zr-blue px-6 py-3.5 text-sm font-bold text-white transition-colors hover:bg-zr-blue-deep"
          >
            Ir a Aula Virtual
          </button>
        </div>
      ) : (
        <>
          {borradores.length > 0 && (
            <Seccion numero={1} titulo="Sin publicar" delay={120}>
              <div className="space-y-4">
                {borradores.map((e, i) => <Tarjeta key={e.id} e={e} i={i} />)}
              </div>
            </Seccion>
          )}

          {publicados.length > 0 && (
            <Seccion
              numero={borradores.length > 0 ? 2 : 1}
              titulo="Publicados"
              delay={borradores.length > 0 ? 220 : 120}
            >
              <div className="space-y-4">
                {publicados.map((e, i) => <Tarjeta key={e.id} e={e} i={i} />)}
              </div>
            </Seccion>
          )}
        </>
      )}
    </div>
  )
}
