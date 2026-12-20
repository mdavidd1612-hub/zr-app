'use client'

import { useEffect, useState } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { BotonVolver } from '@/components/ui/BotonVolver'
import { EstadoVacio } from '@/components/ui/EstadoVacio'
import { esDireccionAcademica } from '@/lib/auth-helpers'
import type { UserRole } from '@/lib/types'
import { PantallaEsqueleto } from '@/components/ui/Esqueleto'
import { ModalNuevaEvaluacionRapida } from '@/components/notas/ModalNuevaEvaluacionRapida'

/**
 * Calificaciones de una cohorte -- Dirección Académica. Pedido del
 * coordinador (oct. 2026): ver el cuadro COMPLETO, igual que lo ve el
 * profesor -- una columna por cada examen y práctica, no solo las notas
 * generales -- y poder editarlo. Teoría, práctica y nota final siguen siendo
 * de solo lectura (las calcula el servidor); se editan las notas de cada
 * evaluación, la participación y la puntualidad (que sale sola de la
 * asistencia, pero se puede escribir a mano; si se borra, vuelve a ser
 * automática).
 *
 * Reunión de oct. 2026 (migración 143): cada evaluación vale un porcentaje, ya
 * no hay Teoría / Práctica / Puntualidad como notas, y "Devolver al profesor"
 * pide un motivo que el profesor ve.
 *
 * Aquí también se VALIDA lo que el profesor envió (migración 126): hasta
 * entonces el estudiante no ve nada. Filtros por Módulo y por Tipo de
 * evaluación (Examen / Práctica / Otro).
 */

interface FilaNota {
  studentId: string
  nombre: string
  cedula: string
  finalScore: number | null
  evaluadoPct: number
  umbral: number
  status: string | null
}

interface Evaluacion { id: string; titulo: string; kind: 'examen' | 'practica' | 'prepractica' | 'exposicion' | 'participacion' | 'otro'; detalle: string | null; scaleMax: number; passingMin: number; pesoPct: number; orden: number | null }
interface Modulo { id: string; nombre: string; orden: number }
interface Envio { status: 'enviado' | 'validado' | 'devuelto'; submittedAt: string; validatedAt: string | null; motivo: string | null }
type Tipo = 'todos' | 'examen' | 'practica' | 'prepractica' | 'exposicion' | 'participacion' | 'otro'

const fmt = (v: number | null) => (v === null ? '—' : Number(v).toFixed(2))
const ABREV: Record<string, string> = { examen: 'Examen', practica: 'Práctica', prepractica: 'Pre-práctica', exposicion: 'Exposición', participacion: 'Participación', otro: 'Otro' }

const CAMPO =
  'w-full rounded-lg border border-zr-border bg-zr-bg px-3 py-2.5 text-sm text-zr-text focus:border-zr-blue focus:outline-none'
const CELDA =
  'cifra min-h-10 w-16 rounded-lg border border-zr-border bg-zr-bg px-1.5 py-1.5 text-center text-sm font-semibold focus:border-zr-blue focus:outline-none disabled:opacity-60'

export default function VerCalificacionesCohorte() {
  const router = useRouter()
  const params = useParams()
  const cohortId = params.cohortId as string

  const [autorizado, setAutorizado] = useState<boolean | null>(null)
  const [cohorteNombre, setCohorteNombre] = useState('')
  const [modulos, setModulos] = useState<Modulo[]>([])
  const [moduleId, setModuleId] = useState<string | null>(null)
  const [tipo, setTipo] = useState<Tipo>('todos')
  const [filas, setFilas] = useState<FilaNota[]>([])
  const [evaluaciones, setEvaluaciones] = useState<Evaluacion[]>([])
  const [notas, setNotas] = useState<Record<string, Record<string, number | null>>>({})
  const [envio, setEnvio] = useState<Envio | null>(null)
  const [cargando, setCargando] = useState(true)
  const [accionando, setAccionando] = useState(false)
  const [devolviendo, setDevolviendo] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [guardando, setGuardando] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [version, setVersion] = useState(0)
  // Evaluaciones con notas que Dirección tocó (o que aún no valida) y los estudiantes todavía no ven.
  const [sinPublicar, setSinPublicar] = useState(0)
  // Reordenar columnas a mano (pedido de Dirección, nov. 2026). `arrastrando`
  // es el id de la columna que se está moviendo; `reordenando` bloquea mientras
  // se guarda el nuevo orden en la base.
  const [arrastrando, setArrastrando] = useState<string | null>(null)
  const [reordenando, setReordenando] = useState(false)
  const [creandoEval, setCreandoEval] = useState(false)
  const [busquedaEst, setBusquedaEst] = useState('')
  const [modoVista, setModoVista] = useState<'tabla' | 'tarjetas'>('tabla')

  // 1) Autorización + datos de la cohorte y la malla de su programa
  useEffect(() => {
    let vigente = true
    const supabase = createClient()

    async function iniciar() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.replace('/login')
        return
      }
      const { data: perfil } = await supabase.from('profiles').select('role').eq('id', user.id).single()
      if (!vigente) return
      if (!esDireccionAcademica(perfil?.role as UserRole | undefined)) {
        setAutorizado(false)
        return
      }
      setAutorizado(true)

      const { data: cohorte } = await supabase
        .from('cohorts').select('name, current_module_id, program_id').eq('id', cohortId).single()
      if (!vigente) return
      setCohorteNombre(cohorte?.name ?? '')
      if (!cohorte) { setCargando(false); return }

      const { data: mods } = await supabase
        .from('modules').select('id, name, order_index').eq('program_id', cohorte.program_id).order('order_index')
      if (!vigente) return
      setModulos((mods ?? []).map((m) => ({ id: m.id, nombre: m.name, orden: m.order_index })))
      setModuleId(cohorte.current_module_id ?? mods?.[0]?.id ?? null)
      if (!cohorte.current_module_id && !mods?.length) setCargando(false)
    }

    iniciar()
    return () => { vigente = false }
  }, [router, cohortId])

  // 2) Cuadro del módulo elegido
  useEffect(() => {
    if (!moduleId || autorizado !== true) return
    let vigente = true
    const supabase = createClient()

    async function cargar() {
      setCargando(true)
      const [{ data: estudiantes }, { data: matriculas }, { data: sub }, { data: defs }] = await Promise.all([
        supabase.from('students').select('id, profiles!students_id_fkey(full_name, cedula)').eq('cohort_id', cohortId),
        supabase
          .from('module_enrollments')
          .select('student_id, final_score, evaluated_pct, passing_threshold, status')
          .eq('cohort_id', cohortId)
          .eq('module_id', moduleId as string),
        supabase
          .from('grade_submissions')
          .select('status, submitted_at, validated_at, return_reason')
          .eq('cohort_id', cohortId)
          .eq('module_id', moduleId as string)
          .maybeSingle(),
        supabase
          .from('manual_exam_definitions')
          .select('id, title, kind, kind_detail, scale_max, passing_min, weight_pct, exam_date, sort_order, source_exam_id, exams:source_exam_id(status)')
          .eq('module_id', moduleId as string)
          // Solo las de ESTA cohorte, o las compartidas (examen/tarea digital,
          // migr. 193). Antes salían las de cualquier cohorte que compartiera
          // el módulo (migr. 198, bug reportado por Dirección Académica).
          .or(`cohort_id.is.null,cohort_id.eq.${cohortId}`)
          // Orden manual primero (Dirección arrastra las columnas, migr. 191);
          // las que nunca se ordenaron a mano, por fecha como antes.
          .order('sort_order', { nullsFirst: false })
          .order('exam_date'),
      ])

      // Bug real reportado en vivo (8-nov-2026): un examen todavía en
      // borrador (status='oculto') ya aparecía como columna en Notas, aunque
      // nadie lo vio ni lo presentó -- un borrador no debería contar ni
      // mostrarse hasta que se publique.
      const defsVisibles = (defs ?? []).filter(
        (d) => (d.exams as unknown as { status: string } | null)?.status !== 'oculto',
      )
      const idsDefs = defsVisibles.map((d) => d.id)
      const { data: scores } = idsDefs.length
        ? await supabase.from('manual_exam_scores').select('definition_id, student_id, score').in('definition_id', idsDefs)
        : { data: [] }

      if (!vigente) return

      type EstudianteCrudo = { id: string; profiles: { full_name: string; cedula: string } | null }
      type MatriculaCruda = {
        student_id: string
        final_score: number | null; status: string | null
        evaluated_pct: number; passing_threshold: number
      }
      const porEstudiante = new Map(((matriculas ?? []) as unknown as MatriculaCruda[]).map((n) => [n.student_id, n]))

      setFilas(
        ((estudiantes ?? []) as unknown as EstudianteCrudo[])
          .map((e) => {
            const n = porEstudiante.get(e.id)
            return {
              studentId: e.id,
              nombre: e.profiles?.full_name ?? '—',
              cedula: e.profiles?.cedula ?? '—',
              finalScore: n?.final_score === null || n?.final_score === undefined ? null : Number(n.final_score),
              evaluadoPct: Number(n?.evaluated_pct ?? 0),
              umbral: Number(n?.passing_threshold ?? 12),
              status: n?.status ?? null,
            }
          })
          .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
      )
      setEvaluaciones(defsVisibles.map((d) => ({
        id: d.id, titulo: d.title, kind: d.kind as Evaluacion['kind'], detalle: d.kind_detail, scaleMax: Number(d.scale_max),
        passingMin: Number(d.passing_min), pesoPct: Number(d.weight_pct),
        orden: d.sort_order === null || d.sort_order === undefined ? null : Number(d.sort_order),
      })))
      const mapa: Record<string, Record<string, number | null>> = {}
      for (const s of (scores ?? []) as { definition_id: string; student_id: string; score: number }[]) {
        ;(mapa[s.student_id] ??= {})[s.definition_id] = Number(s.score)
      }
      setNotas(mapa)
      setEnvio(sub ? { status: sub.status as Envio['status'], submittedAt: sub.submitted_at, validatedAt: sub.validated_at, motivo: sub.return_reason } : null)
      void contarSinPublicar()
      setCargando(false)
    }

    cargar()
    return () => { vigente = false }
  }, [cohortId, moduleId, autorizado, version])

  // El servidor recalcula la nota: se vuelve a leer, nunca se suma aquí.
  async function releer(studentId: string) {
    if (!moduleId) return
    const { data } = await createClient()
      .from('module_enrollments')
      .select('final_score, evaluated_pct, status')
      .eq('student_id', studentId).eq('cohort_id', cohortId).eq('module_id', moduleId)
      .maybeSingle()
    if (!data) return
    setFilas((fs) => fs.map((f) => f.studentId === studentId
      ? { ...f, finalScore: data.final_score === null ? null : Number(data.final_score), evaluadoPct: Number(data.evaluated_pct), status: data.status }
      : f))
  }

  async function guardarNota(studentId: string, ev: Evaluacion, texto: string) {
    const previo = notas[studentId]?.[ev.id] ?? null
    const valor = texto.trim() === '' ? null : parseFloat(texto.replace(',', '.'))
    if (valor !== null && (Number.isNaN(valor) || valor < 0 || valor > ev.scaleMax)) {
      setError(`La nota de "${ev.titulo}" debe estar entre 0 y ${ev.scaleMax}.`)
      return
    }
    if (valor === previo) return
    setGuardando(`${studentId}:${ev.id}`)
    setError(null)
    const supabase = createClient()
    const { error: fallo } = valor === null
      ? await supabase.from('manual_exam_scores').delete().eq('definition_id', ev.id).eq('student_id', studentId)
      : await supabase.from('manual_exam_scores')
          .upsert({ definition_id: ev.id, student_id: studentId, score: valor }, { onConflict: 'definition_id,student_id' })
    if (fallo) { setError(fallo.message); setGuardando(null); return }
    setNotas((n) => ({ ...n, [studentId]: { ...n[studentId], [ev.id]: valor } }))
    await releer(studentId)
    void contarSinPublicar()
    setGuardando(null)
  }

  // Mueve la columna `origenId` al lugar de `destinoId` y guarda el orden nuevo.
  // Reordena el arreglo entero de evaluaciones: como el encabezado y las celdas
  // de cada fila se dibujan a partir de este mismo arreglo (por id), la columna
  // se mueve COMPLETA, con sus notas ya cargadas. No toca ninguna nota ni cálculo.
  async function reordenarColumnas(origenId: string, destinoId: string) {
    if (origenId === destinoId) return
    const desde = evaluaciones.findIndex((e) => e.id === origenId)
    const hasta = evaluaciones.findIndex((e) => e.id === destinoId)
    if (desde < 0 || hasta < 0) return
    const orden = [...evaluaciones]
    const [movida] = orden.splice(desde, 1)
    orden.splice(hasta, 0, movida)
    // Reflejo inmediato en pantalla; el orden queda con su índice nuevo.
    const conOrden = orden.map((e, i) => ({ ...e, orden: i }))
    setEvaluaciones(conOrden)
    setReordenando(true)
    setError(null)
    const supabase = createClient()
    const resultados = await Promise.all(
      conOrden.map((e, i) => supabase.from('manual_exam_definitions').update({ sort_order: i }).eq('id', e.id)),
    )
    setReordenando(false)
    const fallo = resultados.find((r) => r.error)?.error
    if (fallo) { setError(`No se pudo guardar el orden: ${fallo.message}`); setVersion((v) => v + 1) }
  }

  async function contarSinPublicar() {
    if (!moduleId) return
    const supabase = createClient()
    const { data: defs } = await supabase.from('manual_exam_definitions').select('id')
      .eq('module_id', moduleId).or(`cohort_id.is.null,cohort_id.eq.${cohortId}`)
    const ids = (defs ?? []).map((d) => d.id)
    if (ids.length === 0) { setSinPublicar(0); return }
    const [{ data: validadas }, { data: conNota }] = await Promise.all([
      supabase.from('grade_validated_evals').select('definition_id').eq('cohort_id', cohortId).eq('module_id', moduleId),
      supabase.from('manual_exam_scores').select('definition_id').in('definition_id', ids),
    ])
    const ok = new Set((validadas ?? []).map((v) => v.definition_id))
    const conNotas = new Set((conNota ?? []).map((n) => n.definition_id))
    setSinPublicar([...conNotas].filter((id) => !ok.has(id)).length)
  }

  async function publicar() {
    if (!moduleId || !confirm('¿Validar y publicar estos cambios? Los estudiantes los verán de inmediato.')) return
    setAccionando(true)
    setError(null)
    const { error: fallo } = await createClient().rpc('publicar_cambios', { p_cohort: cohortId, p_module: moduleId })
    setAccionando(false)
    if (fallo) { setError(fallo.message); return }
    setVersion((v) => v + 1)
  }

  async function validar() {
    if (!moduleId || !confirm('¿Validar estas notas? Los estudiantes las verán de inmediato.')) return
    setAccionando(true)
    setError(null)
    const { error: fallo } = await createClient().rpc('validar_notas', { p_cohort: cohortId, p_module: moduleId })
    setAccionando(false)
    if (fallo) { setError(fallo.message); return }
    setVersion((v) => v + 1)
  }

  async function devolver() {
    if (!moduleId) return
    if (!motivo.trim()) {
      setError('Escribe qué debe corregir el profesor.')
      return
    }
    setAccionando(true)
    setError(null)
    const { error: fallo } = await createClient().rpc('devolver_notas', { p_cohort: cohortId, p_module: moduleId, p_motivo: motivo.trim() })
    setAccionando(false)
    if (fallo) { setError(fallo.message); return }
    setDevolviendo(false)
    setMotivo('')
    setVersion((v) => v + 1)
  }

  if (autorizado === false) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-zr-bg px-5 text-center">
        <p className="text-sm text-zr-text-muted">Esta pantalla es solo para Dirección Académica.</p>
      </div>
    )
  }

  if (autorizado === null) {
    return (
      <PantallaEsqueleto />
    )
  }

  const visibles = tipo === 'todos' ? evaluaciones : evaluaciones.filter((e) => e.kind === tipo)
  const mostrarResto = tipo === 'todos'
  // Solo se arrastran las columnas cuando se ven TODAS (si está filtrado por
  // tipo, mover una sería ambiguo contra las ocultas). Hace falta más de una.
  const reordenable = tipo === 'todos' && visibles.length > 1
  const sumaPct = evaluaciones.reduce((t, e) => t + e.pesoPct, 0)
  // Menos del mínimo en rojo, el mínimo o más en verde (reunión oct. 2026).
  const tonoNota = (v: number | undefined, min: number) =>
    v === undefined ? 'text-zr-text' : v < min ? 'text-zr-error' : 'text-zr-success'
  const qEst = busquedaEst.trim().toLowerCase()
  const filasVisibles = qEst
    ? filas.filter((f) => `${f.nombre} ${f.cedula}`.toLowerCase().includes(qEst))
    : filas

  return (
    <div className="space-y-6 px-5 pt-[calc(3.5rem+env(safe-area-inset-top))] pb-10">
      <BotonVolver href="/notas-academicas" />

      <header>
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-zr-blue-mid">
          Dirección Académica · Calificaciones
        </p>
        <h1 className="zr-display mt-3 text-3xl text-zr-text">{cohorteNombre}</h1>
        <p className="mt-2 text-sm text-zr-text-muted">
          El cuadro completo: una columna por cada examen y práctica, con su porcentaje. Puedes editar
          las notas; la nota del módulo se calcula sola.
        </p>
      </header>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase text-zr-text-muted">Módulo</label>
          <select value={moduleId ?? ''} onChange={(e) => setModuleId(e.target.value)} className={CAMPO}>
            {modulos.map((m) => (
              <option key={m.id} value={m.id}>Módulo {m.orden} · {m.nombre}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase text-zr-text-muted">Tipo</label>
          <select value={tipo} onChange={(e) => setTipo(e.target.value as Tipo)} className={CAMPO}>
            <option value="todos">Todo</option>
            <option value="examen">Examen</option>
            <option value="practica">Práctica</option>
            <option value="prepractica">Pre-práctica</option>
            <option value="exposicion">Exposición</option>
            <option value="participacion">Participación</option>
            <option value="otro">Otro</option>
          </select>
        </div>
      </div>

      {moduleId && (
        <div className="rounded-xl border border-zr-border bg-zr-surface/60 p-4 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-zr-text">Peso del módulo definido</span>
            <span className={`cifra font-bold ${sumaPct === 100 ? 'text-zr-success' : sumaPct > 100 ? 'text-zr-error' : 'text-zr-warning'}`}>
              {sumaPct}% / 100%
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-zr-bg">
            <div
              className={`h-full transition-all ${sumaPct === 100 ? 'bg-zr-success' : sumaPct > 100 ? 'bg-zr-error' : 'bg-zr-warning'}`}
              style={{ width: `${Math.min(100, sumaPct)}%` }}
            />
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => setCreandoEval(true)}
              className="min-h-10 rounded-xl bg-zr-blue px-4 text-xs font-bold text-white shadow-sm hover:bg-zr-blue/90"
            >
              + Agregar evaluación
            </button>
            <button
              type="button"
              onClick={() => router.push('/notas-academicas/registrar-evaluacion')}
              className="min-h-10 rounded-xl border border-zr-border bg-zr-bg/70 px-4 text-xs font-semibold text-zr-text hover:border-zr-blue/60"
            >
              Editar columnas
            </button>
          </div>
        </div>
      )}

      {moduleId && (
        <ModalNuevaEvaluacionRapida
          abierto={creandoEval}
          cohortId={cohortId}
          moduleId={moduleId}
          sumaActual={sumaPct}
          onCerrar={() => setCreandoEval(false)}
          onCreada={() => {
            setCreandoEval(false)
            setVersion((v) => v + 1)
          }}
        />
      )}

      {/* Estado del envío del profesor y validación */}
      {!envio && (
        <p className="rounded-lg border border-zr-border bg-zr-surface px-4 py-3 text-sm text-zr-text-muted">
          El profesor todavía no envió las notas de este módulo. Los estudiantes no ven nada.
        </p>
      )}
      {envio?.status === 'enviado' && (
        <div className="space-y-3 rounded-lg border border-zr-warning/40 bg-zr-warning/10 p-4">
          <p className="text-sm font-semibold text-zr-text">
            Notas enviadas el {new Date(envio.submittedAt).toLocaleDateString('es-VE')} — pendientes de tu validación.
          </p>
          <p className="text-xs text-zr-text-muted">Los estudiantes las verán cuando las valides.</p>
          <div className="flex gap-2">
            <button
              onClick={validar}
              disabled={accionando}
              className="min-h-11 flex-1 rounded-lg bg-zr-success text-sm font-bold text-white disabled:opacity-50"
            >
              Validar y publicar
            </button>
            <button
              onClick={() => setDevolviendo(true)}
              disabled={accionando}
              className="min-h-11 flex-1 rounded-lg border border-zr-error/40 text-sm font-bold text-zr-error disabled:opacity-50"
            >
              Devolver al profesor
            </button>
          </div>
        </div>
      )}
      {envio?.status === 'devuelto' && (
        <div className="rounded-lg border border-zr-error/30 bg-zr-error/10 p-4 text-sm text-zr-text">
          <p className="font-semibold text-zr-error">Devueltas al profesor para corregir.</p>
          {envio.motivo && <p className="mt-1">{envio.motivo}</p>}
        </div>
      )}
      {envio?.status === 'validado' && (
        <div className="space-y-2 rounded-lg border border-zr-success/30 bg-zr-success/10 p-4">
          <p className="text-sm font-semibold text-zr-success">
            Validadas{envio.validatedAt ? ` el ${new Date(envio.validatedAt).toLocaleDateString('es-VE')}` : ''}. Los estudiantes ya las ven.
            Si cambias una nota, ese cambio no les llega hasta que pulses «Validar y publicar».
          </p>
          <p className="text-xs text-zr-text-muted">
            Si el profesor carga evaluaciones nuevas, solo esas quedan por validar; lo ya validado no se les quita a los estudiantes.
          </p>
        </div>
      )}

      {sinPublicar > 0 && envio?.status !== 'enviado' && (
        <div className="space-y-3 rounded-lg border border-zr-warning/40 bg-zr-warning/10 p-4">
          <p className="text-sm font-semibold text-zr-text">
            {sinPublicar === 1 ? 'Hay 1 evaluación con cambios sin publicar.' : `Hay ${sinPublicar} evaluaciones con cambios sin publicar.`}
          </p>
          <p className="text-xs text-zr-text-muted">
            Los estudiantes no ven esos cambios hasta que revises y pulses «Validar y publicar».
          </p>
          <button
            onClick={publicar}
            disabled={accionando}
            className="min-h-11 w-full rounded-lg bg-zr-success text-sm font-bold text-white disabled:opacity-50"
          >
            Validar y publicar
          </button>
        </div>
      )}

      {!cargando && evaluaciones.length > 0 && Math.round(sumaPct * 100) !== 10000 && (
        <p className="rounded-lg border border-zr-warning/40 bg-zr-warning/10 px-4 py-3 text-sm font-medium text-zr-text">
          Los porcentajes de este módulo suman {sumaPct} % y deben sumar 100 %.
          Ajústalos en Registrar Evaluación; mientras tanto el profesor no puede enviar las notas.
        </p>
      )}

      {error && (
        <p className="rounded-lg border border-zr-error/30 bg-zr-error/12 px-4 py-3 text-sm font-medium text-zr-error">
          {error}
        </p>
      )}

      {devolviendo && (
        <div
          className="fixed inset-0 z-[80] flex items-end justify-center bg-black/45 backdrop-blur-md sm:items-center sm:p-5"
          onClick={() => setDevolviendo(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm space-y-4 rounded-t-2xl border border-white/15 bg-zr-surface/85 p-6 pb-8 shadow-[0_16px_48px_rgba(0,0,0,0.55)] backdrop-blur-xl sm:rounded-2xl sm:pb-6"
          >
            <p className="zr-display text-xl text-zr-text">Devolver al profesor</p>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase text-zr-text-muted">¿Qué debe corregir?</label>
              <textarea
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                rows={4}
                placeholder="Ej. Falta la nota del examen 2 de varios estudiantes."
                className={CAMPO}
              />
              <p className="mt-2 text-xs text-zr-text-muted">
                El profesor recibe este mensaje y las notas dejan de verse para los estudiantes hasta que las vuelva a enviar.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setDevolviendo(false)}
                className="min-h-12 flex-1 rounded-lg border border-zr-border text-sm font-bold text-zr-text"
              >
                Cancelar
              </button>
              <button
                onClick={devolver}
                disabled={accionando}
                className="min-h-12 flex-1 rounded-lg bg-zr-error text-sm font-bold text-white disabled:opacity-50"
              >
                Devolver
              </button>
            </div>
          </div>
        </div>
      )}

      {cargando ? (
        <p className="text-sm text-zr-text-muted">Cargando…</p>
      ) : !moduleId ? (
        <EstadoVacio titulo="Sin módulos" explicacion="Este programa no tiene módulos cargados." />
      ) : filas.length === 0 ? (
        <EstadoVacio titulo="Sin estudiantes" explicacion="Esta cohorte todavía no tiene estudiantes." />
      ) : (
        <>
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <input
            type="search"
            value={busquedaEst}
            onChange={(e) => setBusquedaEst(e.target.value)}
            placeholder="Buscar estudiante por nombre o cédula…"
            className="min-h-11 flex-1 rounded-xl border border-zr-border bg-zr-surface px-3.5 text-sm text-zr-text placeholder-zr-text-muted focus:border-zr-blue focus:outline-none"
          />
          <div className="inline-flex shrink-0 rounded-xl border border-zr-border bg-zr-surface p-1">
            <button
              type="button"
              onClick={() => setModoVista('tabla')}
              className={`min-h-9 rounded-lg px-3 text-xs font-bold transition-colors ${
                modoVista === 'tabla' ? 'bg-zr-blue text-white' : 'text-zr-text-muted hover:text-zr-text'
              }`}
            >
              Tabla
            </button>
            <button
              type="button"
              onClick={() => setModoVista('tarjetas')}
              className={`min-h-9 rounded-lg px-3 text-xs font-bold transition-colors ${
                modoVista === 'tarjetas' ? 'bg-zr-blue text-white' : 'text-zr-text-muted hover:text-zr-text'
              }`}
            >
              Por estudiante
            </button>
          </div>
        </div>

        {modoVista === 'tabla' ? (
          <>
            {reordenable && (
              <p className="mb-2 text-xs text-zr-text-muted">
                Arrastra el encabezado de una columna para cambiar su orden. La columna se mueve completa, con sus notas.
              </p>
            )}
            <div className="zr-scroll max-h-[68dvh] overflow-auto rounded-xl border border-zr-border">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="bg-zr-surface">
                    <th className="sticky left-0 top-0 z-20 w-[124px] min-w-[124px] max-w-[128px] border-b border-r border-zr-border bg-zr-surface px-2.5 py-2.5 text-left text-xs font-bold text-zr-text shadow-[3px_0_10px_rgba(0,0,0,0.28)] sm:w-[175px] sm:min-w-[175px] sm:max-w-[185px] sm:px-3 sm:text-sm lg:w-[210px] lg:min-w-[210px] lg:max-w-[220px]">
                      Estudiante
                    </th>
                    {visibles.map((ev) => (
                      <th
                        key={ev.id}
                        draggable={reordenable && !reordenando}
                        onDragStart={reordenable ? () => setArrastrando(ev.id) : undefined}
                        onDragOver={reordenable ? (e) => e.preventDefault() : undefined}
                        onDrop={reordenable ? (e) => {
                          e.preventDefault()
                          if (arrastrando) void reordenarColumnas(arrastrando, ev.id)
                          setArrastrando(null)
                        } : undefined}
                        onDragEnd={reordenable ? () => setArrastrando(null) : undefined}
                        className={`group relative sticky top-0 z-10 w-[92px] min-w-[86px] max-w-[116px] border-b border-zr-border bg-zr-surface px-2 pb-2 text-center align-bottom ${
                          reordenable ? 'cursor-grab pt-5 active:cursor-grabbing' : 'pt-2'
                        } ${arrastrando === ev.id ? 'opacity-40' : ''}`}
                        title={reordenable ? `${ev.titulo} — Arrastra para reordenar` : ev.titulo}
                      >
                        {reordenable && (
                          <span className="pointer-events-none absolute inset-x-0 top-1 flex justify-center text-zr-text-muted opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                              <circle cx="9" cy="6" r="1.6" /><circle cx="15" cy="6" r="1.6" />
                              <circle cx="9" cy="12" r="1.6" /><circle cx="15" cy="12" r="1.6" />
                              <circle cx="9" cy="18" r="1.6" /><circle cx="15" cy="18" r="1.6" />
                            </svg>
                          </span>
                        )}
                        <span className="line-clamp-2 break-words text-xs font-bold leading-tight text-zr-text">
                          {ev.titulo}
                        </span>
                        <span className="mt-0.5 block text-[10px] font-normal leading-tight text-zr-text-muted">
                          {ev.kind === 'otro' && ev.detalle ? ev.detalle : ABREV[ev.kind]} · /{ev.scaleMax} · {ev.pesoPct}%
                        </span>
                      </th>
                    ))}
                    {mostrarResto && (
                      <>
                        <th className="sticky top-0 z-10 min-w-[78px] border-b border-l border-zr-border bg-zr-surface px-2 py-2.5 text-center align-bottom text-xs font-bold text-zr-text-muted">Nota</th>
                        <th className="sticky top-0 z-10 min-w-[82px] border-b border-zr-border bg-zr-surface px-2 py-2.5 text-center text-xs font-bold text-zr-text-muted">Estado</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {filasVisibles.map((f) => (
                    <tr key={f.studentId} className="border-b border-zr-border last:border-b-0 hover:bg-zr-surface/35">
                      <td className="sticky left-0 z-10 w-[124px] min-w-[124px] max-w-[128px] border-r border-zr-border bg-zr-surface px-2.5 py-2 shadow-[3px_0_10px_rgba(0,0,0,0.28)] sm:w-[175px] sm:min-w-[175px] sm:max-w-[185px] sm:px-3 lg:w-[210px] lg:min-w-[210px] lg:max-w-[220px]">
                        <p className="line-clamp-2 break-words text-xs font-semibold leading-tight text-zr-text sm:text-[13px]" title={f.nombre}>
                          {f.nombre}
                        </p>
                        <p className="mt-0.5 truncate text-[10px] tabular-nums text-zr-text-muted sm:text-[11px]">
                          {f.cedula}
                        </p>
                      </td>
                      {visibles.map((ev) => (
                        <td key={ev.id} className="px-1.5 py-2 text-center sm:px-2">
                          <input
                            key={`${f.studentId}-${ev.id}-${notas[f.studentId]?.[ev.id] ?? ''}`}
                            type="text" inputMode="decimal"
                            placeholder={notas[f.studentId]?.[ev.id] == null ? '0.00' : undefined}
                            defaultValue={notas[f.studentId]?.[ev.id] != null ? fmt(notas[f.studentId][ev.id]) : ''}
                            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); (e.target as HTMLInputElement).blur() } }}
                            onBlur={(e) => {
                              const crudo = e.target.value
                              void guardarNota(f.studentId, ev, crudo)
                              const v = crudo.trim() === '' ? null : parseFloat(crudo.replace(',', '.'))
                              if (v !== null && !Number.isNaN(v) && v >= 0 && v <= ev.scaleMax) e.target.value = fmt(v)
                            }}
                            disabled={guardando === `${f.studentId}:${ev.id}`}
                            className={`${CELDA} ${tonoNota(notas[f.studentId]?.[ev.id] ?? undefined, ev.passingMin)}`}
                          />
                        </td>
                      ))}
                      {mostrarResto && (
                        <>
                          <td className="border-l border-zr-border px-2 py-2 text-center">
                            {f.finalScore === null ? (
                              <span className={`cifra font-bold ${tonoNota(0, f.umbral)}`}>{fmt(0)}</span>
                            ) : (
                              <>
                                <span className={`cifra font-bold ${tonoNota(f.finalScore * 100 / Math.max(f.evaluadoPct, 1), f.umbral)}`}>
                                  {fmt(f.finalScore)}
                                </span>
                                <span className="block text-[10px] leading-tight text-zr-text-muted">
                                  {f.evaluadoPct >= 100 ? 'final' : `de ${fmt(Math.round(f.evaluadoPct * 20) / 100)}`}
                                </span>
                              </>
                            )}
                          </td>
                          <td
                            className={`px-2 py-2 text-center text-xs font-semibold ${
                              f.status === 'aprobado' ? 'text-zr-success' : f.status === 'reprobado' ? 'text-zr-error' : 'text-zr-text-muted'
                            }`}
                          >
                            {f.status === 'aprobado' ? 'Aprobado' : f.status === 'reprobado' ? 'Reprobado' : f.status ? 'En curso' : '—'}
                          </td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <div className="space-y-3">
            {filasVisibles.map((f) => (
              <div key={f.studentId} className="zr-card space-y-3 p-4">
                <div className="flex items-start justify-between gap-3 border-b border-zr-border/60 pb-2.5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="break-words text-sm font-bold text-zr-text sm:text-base">{f.nombre}</p>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          f.status === 'aprobado'
                            ? 'bg-zr-success/15 text-zr-success'
                            : f.status === 'reprobado'
                            ? 'bg-zr-error/15 text-zr-error'
                            : 'bg-zr-surface text-zr-text-muted'
                        }`}
                      >
                        {f.status === 'aprobado' ? 'Aprobado' : f.status === 'reprobado' ? 'Reprobado' : 'En curso'}
                      </span>
                    </div>
                    <p className="text-xs tabular-nums text-zr-text-muted">{f.cedula}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-zr-text-muted">Nota</p>
                    {f.finalScore === null ? (
                      <p className={`cifra text-base font-extrabold ${tonoNota(0, f.umbral)}`}>{fmt(0)}</p>
                    ) : (
                      <>
                        <p className={`cifra text-base font-extrabold ${tonoNota((f.finalScore * 100) / Math.max(f.evaluadoPct, 1), f.umbral)}`}>
                          {fmt(f.finalScore)}
                        </p>
                        <p className="text-[10px] text-zr-text-muted">
                          {f.evaluadoPct >= 100 ? 'final' : `de ${fmt(Math.round(f.evaluadoPct * 20) / 100)}`}
                        </p>
                      </>
                    )}
                  </div>
                </div>

                {visibles.length > 0 && (
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
                    {visibles.map((ev) => (
                      <div key={ev.id} className="flex flex-col justify-between gap-1.5 rounded-xl border border-zr-border/70 bg-zr-bg/55 p-2.5">
                        <div>
                          <p className="line-clamp-2 break-words text-xs font-bold leading-snug text-zr-text">{ev.titulo}</p>
                          <p className="mt-0.5 text-[10px] text-zr-text-muted">
                            {ev.kind === 'otro' && ev.detalle ? ev.detalle : ABREV[ev.kind]} · /{ev.scaleMax} · {ev.pesoPct}%
                          </p>
                        </div>
                        <input
                          key={`card-${f.studentId}-${ev.id}-${notas[f.studentId]?.[ev.id] ?? ''}`}
                          type="text"
                          inputMode="decimal"
                          placeholder={notas[f.studentId]?.[ev.id] == null ? '0.00' : undefined}
                          defaultValue={notas[f.studentId]?.[ev.id] != null ? fmt(notas[f.studentId][ev.id]) : ''}
                          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); (e.target as HTMLInputElement).blur() } }}
                          onBlur={(e) => {
                            const crudo = e.target.value
                            void guardarNota(f.studentId, ev, crudo)
                            const v = crudo.trim() === '' ? null : parseFloat(crudo.replace(',', '.'))
                            if (v !== null && !Number.isNaN(v) && v >= 0 && v <= ev.scaleMax) e.target.value = fmt(v)
                          }}
                          disabled={guardando === `${f.studentId}:${ev.id}`}
                          className={`cifra min-h-11 w-full rounded-lg border border-zr-border bg-zr-bg px-2 text-center text-sm font-bold focus:border-zr-blue focus:outline-none disabled:opacity-60 ${tonoNota(notas[f.studentId]?.[ev.id] ?? undefined, ev.passingMin)}`}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
        </>
      )}
    </div>
  )
}
