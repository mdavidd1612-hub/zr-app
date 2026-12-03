'use client'

import { Select } from '@/components/ui/Select'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { BotonVolver } from '@/components/ui/BotonVolver'
import { IconoReloj, IconoCerrar } from '@/components/ui/Iconos'
import { esDireccionAcademica } from '@/lib/auth-helpers'
import type { UserRole } from '@/lib/types'

/**
 * "Registrar Evaluación" -- corrección explícita del coordinador (sept.
 * 2026) sobre lo que antes era "Por Examen". Aquí se registran exámenes,
 * prácticas u otras cosas evaluativas (columna `kind`, migración 110).
 * Dirección Académica solo define esto -- nunca una nota por estudiante,
 * eso lo llena el profesor. teoría y práctica del módulo se calculan solas
 * a partir de estas notas (trigger `fn_recalc_evaluacion_general`).
 *
 * Reunión de sept. 2026: dos casillas separadas, Programa (la cohorte) y
 * Módulo (TODA la malla de ese programa, no solo el módulo actual) para
 * poder cargar de una vez las evaluaciones de módulos que aún no empiezan.
 * Orden del formulario: Título → Programa → Módulo → Tipo → Fecha → Escala →
 * Mínimo. "Otro" pide escribir de qué se trata (migración 125). El historial
 * se filtra por Programa y luego por Módulo.
 */

type Tipo = 'examen' | 'practica' | 'prepractica' | 'exposicion' | 'participacion' | 'otro' | 'tarea'

interface Cohorte {
  id: string
  nombre: string
  programId: string
}

interface Modulo {
  id: string
  nombre: string
  orden: number
  programId: string
}

interface Evaluacion {
  id: string
  moduleId: string
  // Cohorte dueña de esta evaluación manual (migr. 198). Nunca null para lo
  // creado desde este formulario -- null es solo para lo sincronizado de un
  // examen/tarea digital compartido entre cohortes (migr. 193), que no se
  // crea ni edita aquí.
  cohortId: string | null
  moduloNombre: string
  examDate: string
  title: string
  scaleMax: number
  passingMin: number
  pesoPct: number
  kind: Tipo
  kindDetail: string | null
}

const ETIQUETA_KIND: Record<Tipo, string> = {
  examen: 'Examen',
  practica: 'Práctica',
  prepractica: 'Pre-práctica',
  exposicion: 'Exposición',
  participacion: 'Participación',
  otro: 'Otro',
  // "tarea" no se crea a mano desde aquí -- llega sola desde una tarea de
  // Aula Virtual (migración 193, H.33). Solo falta la etiqueta para que se
  // vea bien donde ya se lista junto a las demás.
  tarea: 'Tarea (Aula Virtual)',
}
const TIPOS: Tipo[] = ['examen', 'practica', 'prepractica', 'exposicion', 'participacion', 'otro']

const CAMPO =
  'w-full rounded-lg border border-zr-border bg-zr-bg px-3 py-2.5 text-sm text-zr-text focus:border-zr-blue focus:outline-none'

type ExamenCrudo = {
  id: string; module_id: string; cohort_id: string | null; exam_date: string; title: string
  scale_max: number; passing_min: number; weight_pct: number; kind: string; kind_detail: string | null
  modules: { name: string } | null
}

function aEvaluacion(e: ExamenCrudo): Evaluacion {
  return {
    id: e.id,
    moduleId: e.module_id,
    cohortId: e.cohort_id,
    moduloNombre: e.modules?.name ?? '—',
    examDate: e.exam_date,
    title: e.title,
    scaleMax: Number(e.scale_max),
    passingMin: Number(e.passing_min),
    pesoPct: Number(e.weight_pct),
    kind: e.kind as Tipo,
    kindDetail: e.kind_detail,
  }
}

const COLUMNAS = 'id, module_id, cohort_id, exam_date, title, scale_max, passing_min, weight_pct, kind, kind_detail, modules(name)'

/**
 * `modo` 'direccion': Dirección Académica ve todos los programas y módulos.
 * `modo` 'profesor' (reunión oct. 2026): el profesor registra evaluaciones
 * solo de lo que da -- si da un solo programa o módulo se elige solo; si da
 * varios, escoge entre los suyos. Las reglas las impone la base (migración 144).
 */
export function RegistrarEvaluacion({ modo }: { modo: 'direccion' | 'profesor' }) {
  const router = useRouter()
  const [autorizado, setAutorizado] = useState<boolean | null>(null)
  const [cohortes, setCohortes] = useState<Cohorte[]>([])
  const [modulos, setModulos] = useState<Modulo[]>([])
  const [evaluaciones, setEvaluaciones] = useState<Evaluacion[]>([])
  const [error, setError] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)

  // Formulario (en el orden pedido)
  const [titulo, setTitulo] = useState('')
  const [cohorteId, setCohorteId] = useState('')
  const [moduloId, setModuloId] = useState('')
  const [kind, setKind] = useState<Tipo>('examen')
  const [kindDetail, setKindDetail] = useState('')
  const [fecha, setFecha] = useState('')
  const [escala, setEscala] = useState('20')
  const [minimo, setMinimo] = useState('12')
  const [peso, setPeso] = useState('')
  // Si hay un id, el formulario está editando esa evaluación (no creando una).
  const [editandoId, setEditandoId] = useState<string | null>(null)
  // Rango del peso de la participación (system_config, en %).
  const [partMin, setPartMin] = useState(5)
  const [partMax, setPartMax] = useState(10)

  // Filtros del historial
  const [filtroCohorteId, setFiltroCohorteId] = useState('')
  const [filtroModuloId, setFiltroModuloId] = useState('')

  // Pedido de Dirección Académica (nov. 2026): la lista de abajo confundía
  // porque mostraba evaluaciones de módulos pasados. Ahora, SOLO para Dirección
  // y super_admin (modo 'direccion'), esa lista arranca vacía y muestra únicamente
  // lo que se registra en ESTA sesión (en memoria: al salir y volver, vacía otra
  // vez). El historial completo, filtrable por programa y módulo, vive detrás del
  // botón "Historial de evaluaciones". El profesor mantiene la lista completa.
  const esSesion = modo === 'direccion'
  const [tocadas, setTocadas] = useState<Set<string>>(new Set())
  const [historialAbierto, setHistorialAbierto] = useState(false)

  useEffect(() => {
    let vigente = true
    const supabase = createClient()

    async function cargar() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.replace('/login')
        return
      }

      const { data: perfil } = await supabase.from('profiles').select('role').eq('id', user.id).single()
      if (!vigente) return

      const permitido = modo === 'profesor'
        ? perfil?.role === 'profesor'
        : esDireccionAcademica(perfil?.role as UserRole | undefined)
      if (!permitido) {
        setAutorizado(false)
        return
      }
      setAutorizado(true)

      // El profesor solo ve lo que da: sus módulos y los programas de esos módulos.
      let idsModulos: string[] | null = null
      if (modo === 'profesor') {
        const { data: mios } = await supabase.rpc('modulos_que_imparto')
        idsModulos = ((mios ?? []) as unknown as string[])
      }

      const consultaModulos = supabase.from('modules').select('id, name, order_index, program_id').order('order_index')
      const [{ data: cohs }, { data: mods }, { data: exs }, { data: cfg }] = await Promise.all([
        supabase.from('cohorts').select('id, name, program_id').eq('status', 'activa').order('name'),
        idsModulos ? consultaModulos.in('id', idsModulos.length ? idsModulos : ['00000000-0000-0000-0000-000000000000']) : consultaModulos,
        supabase.from('manual_exam_definitions').select(COLUMNAS).order('exam_date', { ascending: false }),
        supabase.from('system_config').select('key, value').in('key', ['module.participation_weight_min', 'module.participation_weight_max']),
      ])
      if (!vigente) return

      for (const c of cfg ?? []) {
        const pct = Math.round(Number(c.value) * 100)
        if (c.key === 'module.participation_weight_min') setPartMin(pct)
        else setPartMax(pct)
      }
      const listaModulos = (mods ?? []).map((m) => ({ id: m.id, nombre: m.name, orden: m.order_index, programId: m.program_id }))
      const programasPermitidos = new Set(listaModulos.map((m) => m.programId))
      const listaCohortes = (cohs ?? [])
        .filter((c) => modo === 'direccion' || programasPermitidos.has(c.program_id))
        .map((c) => ({ id: c.id, nombre: c.name, programId: c.program_id }))
      const idsPermitidos = new Set(listaModulos.map((m) => m.id))
      setCohortes(listaCohortes)
      setModulos(listaModulos)
      setEvaluaciones(
        ((exs ?? []) as unknown as ExamenCrudo[])
          .filter((e) => modo === 'direccion' || idsPermitidos.has(e.module_id))
          .map(aEvaluacion),
      )
      // Si solo hay un programa, se elige solo.
      if (listaCohortes.length === 1) setCohorteId(listaCohortes[0].id)
    }

    cargar()
    return () => { vigente = false }
  }, [router, modo])

  const cohorteForm = cohortes.find((c) => c.id === cohorteId)
  const modulosForm = modulos.filter((m) => m.programId === cohorteForm?.programId)
  const unSoloPrograma = modo === 'profesor' && cohortes.length === 1
  const cohorteFiltro = cohortes.find((c) => c.id === filtroCohorteId)
  const modulosFiltro = modulos.filter((m) => m.programId === cohorteFiltro?.programId)
  const idsModulosFiltro = new Set(modulosFiltro.map((m) => m.id))

  const visibles = evaluaciones.filter((e) => {
    if (filtroModuloId) return e.moduleId === filtroModuloId
    if (filtroCohorteId) return idsModulosFiltro.has(e.moduleId)
    return true
  })

  // FIX dic-2026: solo cuenta evaluaciones de ESTA cohorte + las compartidas
  // (cohort_id null, de Aula Virtual, migr. 193). Nunca las de otra cohorte
  // del mismo programa aunque compartan module_id (p. ej. PTMA-2026-II y III).
  const evalsDelModulo = evaluaciones.filter(
    (e) => e.moduleId === moduloId && (e.cohortId === cohorteId || e.cohortId === null),
  )
  const sumaEvals = evalsDelModulo.filter((e) => e.id !== editandoId).reduce((t, e) => t + e.pesoPct, 0)
  const pesoNuevo = Number(peso.replace(',', '.')) || 0
  const sumaTotal = sumaEvals + pesoNuevo

  function limpiarFormulario() {
    setEditandoId(null)
    setTitulo('')
    setKindDetail('')
    setFecha('')
    setPeso('')
    setKind('examen')
    setEscala('20')
    setMinimo('12')
  }

  function empezarEdicion(e: Evaluacion) {
    // Usa la cohorte REAL de la evaluación (migr. 198) -- antes se adivinaba
    // por programId, y con dos cohortes activas del mismo programa (p. ej.
    // PTMA-2026-II y PTMA-2026-III) podía escoger la equivocada.
    setEditandoId(e.id)
    if (e.cohortId) setCohorteId(e.cohortId)
    setModuloId(e.moduleId)
    setTitulo(e.title)
    setKind(e.kind)
    setKindDetail(e.kindDetail ?? '')
    setFecha(e.examDate)
    setEscala(String(e.scaleMax))
    setMinimo(String(e.passingMin))
    setPeso(String(e.pesoPct))
    setError(null)
    setHistorialAbierto(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function crear() {
    if (!titulo.trim() || !cohorteId || !moduloId || !fecha) {
      setError('El nombre, el programa, el módulo y la fecha son obligatorios.')
      return
    }
    if (!(pesoNuevo > 0)) {
      setError('Escribe el porcentaje que vale esta evaluación en la nota del módulo.')
      return
    }
    if (kind === 'participacion' && (pesoNuevo < partMin || pesoNuevo > partMax)) {
      setError(`La participación debe valer entre ${partMin} % y ${partMax } %.`)
      return
    }
    if (sumaTotal > 100) {
      setError(`Los porcentajes pasan de 100 % (${sumaTotal} %). Baja el de esta evaluación o el de otra.`)
      return
    }
    if (kind === 'otro' && !kindDetail.trim()) {
      setError('Escribe de qué se trata la evaluación de tipo "Otro".')
      return
    }

    setGuardando(true)
    setError(null)
    const supabase = createClient()
    const campos = {
      module_id: moduloId,
      // Toda evaluación creada aquí es manual, de UNA cohorte (migr. 198) --
      // nunca compartida (eso es solo para lo sincronizado de un examen/
      // tarea digital, migr. 193, que no pasa por este formulario).
      cohort_id: cohorteId,
      exam_date: fecha,
      title: titulo.trim(),
      scale_max: Number(escala.replace(',', '.')) || 20,
      passing_min: Number(minimo.replace(',', '.')) || 12,
      weight_pct: pesoNuevo,
      kind,
      kind_detail: kind === 'otro' ? kindDetail.trim() : null,
    }
    const { data, error: fallo } = editandoId
      ? await supabase.from('manual_exam_definitions').update(campos).eq('id', editandoId).select(COLUMNAS).single()
      : await supabase.from('manual_exam_definitions').insert(campos).select(COLUMNAS).single()

    if (fallo) {
      setError(fallo.message)
      setGuardando(false)
      return
    }

    const nueva = aEvaluacion(data as unknown as ExamenCrudo)
    setEvaluaciones((ex) => editandoId ? ex.map((x) => x.id === editandoId ? nueva : x) : [nueva, ...ex])
    // Lo registrado/editado en esta sesión entra en la lista de abajo (modo direccion).
    setTocadas((prev) => new Set(prev).add(nueva.id))
    // Programa y módulo se conservan: lo normal es cargar varias seguidas.
    limpiarFormulario()
    setGuardando(false)
  }

  async function borrar(id: string) {
    if (!confirm('¿Quitar esta evaluación? También se borran las notas que ya tenga cargadas.')) return
    const supabase = createClient()
    // Reunión 14-nov-2026: si la evaluación viene de Unidades (examen o tarea),
    // borrarla aquí también la borra allá -- todo es una sola conexión.
    const { data: origen } = await supabase
      .from('manual_exam_definitions' as never)
      .select('source_exam_id, source_assignment_id')
      .eq('id', id)
      .maybeSingle() as { data: { source_exam_id: string | null; source_assignment_id: string | null } | null }
    if (origen?.source_exam_id) {
      const r = await fetch('/api/delete-exams', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: [origen.source_exam_id] }),
      })
      if (!r.ok) { setError('No se pudo borrar el examen de Unidades. Intenta de nuevo.'); return }
    } else if (origen?.source_assignment_id) {
      const { error: fa } = await supabase.from('assignments').delete().eq('id', origen.source_assignment_id)
      if (fa) { setError('No se pudo borrar la tarea de Unidades. Intenta de nuevo.'); return }
    }
    const { error: fallo } = await supabase.from('manual_exam_definitions').delete().eq('id', id)
    if (!fallo || origen?.source_exam_id) {
      setEvaluaciones((ex) => ex.filter((e) => e.id !== id))
      setTocadas((prev) => { const s = new Set(prev); s.delete(id); return s })
    }
    if (editandoId === id) limpiarFormulario()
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
      <div className="flex min-h-dvh items-center justify-center bg-zr-bg">
        <p className="text-sm text-zr-text-muted">Cargando…</p>
      </div>
    )
  }

  // Evaluaciones de esta sesión (modo direccion): solo las que se tocaron ahora.
  const listaSesion = evaluaciones.filter((e) => tocadas.has(e.id))

  const tarjetaEval = (e: Evaluacion) => (
    <div key={e.id} className="zr-card flex items-center justify-between gap-3 p-4">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-zr-text">
          {e.title}{' '}
          <span className="text-xs font-normal text-zr-text-muted">
            · {e.kind === 'otro' && e.kindDetail ? `Otro: ${e.kindDetail}` : ETIQUETA_KIND[e.kind]}
          </span>
        </p>
        <p className="text-xs text-zr-text-muted">
          {/* FIX dic-2026: usa cohort_id real en vez de adivinar por programa */}
          {cohortes.find((c) => c.id === e.cohortId)?.nombre ?? '—'} ·{' '}
          {e.moduloNombre} · {e.examDate} · Vale {e.pesoPct} % · Escala {e.scaleMax} · Mínimo {e.passingMin}
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1.5">
        <button onClick={() => empezarEdicion(e)} className="text-xs font-bold text-zr-blue-mid">
          Editar
        </button>
        <button onClick={() => borrar(e.id)} className="text-xs font-bold text-zr-error">
          Quitar
        </button>
      </div>
    </div>
  )

  return (
    <div className="space-y-8 px-5 pt-[calc(3.5rem+env(safe-area-inset-top))] pb-10">
      <BotonVolver href={modo === 'profesor' ? '/notas-docente' : '/notas-academicas'} />

      <header>
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-zr-blue-mid">
          {modo === 'profesor' ? 'Notas' : 'Dirección Académica'}
        </p>
        <h1 className="zr-display mt-3 text-3xl text-zr-text">Registrar Evaluación</h1>
        <p className="mt-2 text-sm text-zr-text-muted">
          Exámenes, prácticas u otra cosa evaluativa. El profesor pone la nota de cada estudiante en
          su propia pantalla. Cada evaluación vale un porcentaje de la nota del módulo y todas deben sumar 100 %. La participación también se registra aquí, como una evaluación más.
        </p>
      </header>

      {error && (
        <p className="rounded-lg border border-zr-error/30 bg-zr-error/12 px-4 py-3 text-sm font-medium text-zr-error">
          {error}
        </p>
      )}

      <div className="zr-card space-y-3 p-5">
        <p className="text-xs font-bold uppercase tracking-wide text-zr-text-muted">
          {editandoId ? 'Editando evaluación' : 'Nueva evaluación'}
        </p>

        {!unSoloPrograma && (
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase text-zr-text-muted">Programa</label>
          <Select
            value={cohorteId}
            onChange={(e) => { setCohorteId(e.target.value); setModuloId('') }}
            className={CAMPO}
          >
            <option value="">Elige el programa…</option>
            {cohortes.map((c) => (
              <option key={c.id} value={c.id}>{c.nombre}</option>
            ))}
          </Select>
        </div>
        )}

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase text-zr-text-muted">Módulo</label>
          <Select
            value={moduloId}
            onChange={(e) => setModuloId(e.target.value)}
            disabled={!cohorteId}
            className={`${CAMPO} disabled:opacity-50`}
          >
            <option value="">{cohorteId ? 'Elige el módulo…' : 'Primero elige el programa'}</option>
            {modulosForm.map((m) => (
              <option key={m.id} value={m.id}>Módulo {m.orden} · {m.nombre}</option>
            ))}
          </Select>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase text-zr-text-muted">Nombre de la evaluación</label>
          <input
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            placeholder='Ej. "Examen 2 Instrumentación"'
            className={CAMPO}
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase text-zr-text-muted">Tipo</label>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {TIPOS.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setKind(k)}
                className={`min-h-11 rounded-lg border px-1 text-xs font-bold ${kind === k ? 'border-zr-blue bg-zr-blue text-white' : 'border-zr-border text-zr-text-muted'}`}
              >
                {ETIQUETA_KIND[k]}
              </button>
            ))}
          </div>
          {kind === 'otro' && (
            <input
              value={kindDetail}
              onChange={(e) => setKindDetail(e.target.value)}
              placeholder='¿De qué se trata? Ej. "Recuperación", "Bonificación"'
              className={`${CAMPO} mt-2`}
            />
          )}
        </div>

        {/* Fecha, escala, mínimo y porcentaje: números cortos, los cuatro en una fila. */}
        <div className="grid grid-cols-[minmax(0,1.7fr)_repeat(3,minmax(0,1fr))] gap-2">
          <div>
            <label className="mb-1.5 block truncate text-[11px] font-semibold uppercase text-zr-text-muted">Fecha</label>
            <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className={`${CAMPO} px-2`} />
          </div>
          <div>
            <label className="mb-1.5 block truncate text-[11px] font-semibold uppercase text-zr-text-muted">Escala</label>
            <input
              type="text"
              inputMode="decimal"
              value={escala}
              onChange={(e) => setEscala(e.target.value)}
              className={`${CAMPO} px-2 text-center`}
            />
          </div>
          <div>
            <label className="mb-1.5 block truncate text-[11px] font-semibold uppercase text-zr-text-muted">Mínimo</label>
            <input
              type="text"
              inputMode="decimal"
              value={minimo}
              onChange={(e) => setMinimo(e.target.value)}
              className={`${CAMPO} px-2 text-center`}
            />
          </div>
          <div>
            <label className="mb-1.5 block truncate text-[11px] font-semibold uppercase text-zr-text-muted">Vale (%)</label>
            <input
              type="text"
              inputMode="decimal"
              value={peso}
              onChange={(e) => setPeso(e.target.value)}
              placeholder="30"
              className={`${CAMPO} px-2 text-center`}
            />
          </div>
        </div>
        <p className="-mt-1 text-[11px] text-zr-text-muted">
          Fecha en que se realiza · escala · mínimo aprobatorio · porcentaje de la nota del módulo
          {kind === 'participacion' ? ` (la participación vale entre ${partMin} % y ${partMax} %)` : ''}
        </p>

        {moduloId && (
          <p className={`text-xs font-semibold ${sumaTotal === 100 ? 'text-zr-success' : sumaTotal > 100 ? 'text-zr-error' : 'text-zr-warning'}`}>
            Suma de porcentajes del módulo: {sumaTotal} %
            {sumaTotal === 100 ? ' ✓ completo' : sumaTotal > 100 ? ' · se pasa de 100 %' : ` · faltan ${100 - sumaTotal} %`}
          </p>
        )}

        <div className="flex gap-2">
          {editandoId && (
            <button
              onClick={limpiarFormulario}
              className="rounded-lg border border-zr-border px-4 py-2.5 text-sm font-bold text-zr-text"
            >
              Cancelar
            </button>
          )}
          <button
            onClick={crear}
            disabled={guardando}
            className="flex-1 rounded-lg bg-zr-blue px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"
          >
            {guardando ? 'Guardando…' : editandoId ? 'Guardar cambios' : 'Registrar'}
          </button>
        </div>
      </div>

      {esSesion ? (
        /* Dirección / super_admin: solo esta sesión + botón al historial completo. */
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-bold uppercase tracking-wide text-zr-text-muted">
              Evaluaciones registradas ({listaSesion.length})
            </p>
            <button
              type="button"
              onClick={() => setHistorialAbierto(true)}
              className="flex shrink-0 items-center gap-1.5 text-xs font-bold text-zr-blue-mid"
            >
              <IconoReloj size={16} />
              Historial de evaluaciones
            </button>
          </div>

          {listaSesion.length === 0 ? (
            <p className="text-sm text-zr-text-muted">
              Aquí aparecen las evaluaciones que registres en esta sesión. El historial completo,
              por programa y módulo, está en «Historial de evaluaciones».
            </p>
          ) : (
            listaSesion.map(tarjetaEval)
          )}
        </div>
      ) : (
        /* Profesor: lista completa con filtros, como antes. */
        <div className="space-y-3">
          <p className="text-xs font-bold uppercase tracking-wide text-zr-text-muted">
            Evaluaciones registradas ({visibles.length})
          </p>

          <div className="grid grid-cols-2 gap-3">
            <Select
              value={filtroCohorteId}
              onChange={(e) => { setFiltroCohorteId(e.target.value); setFiltroModuloId('') }}
              className={CAMPO}
            >
              <option value="">Todos los programas</option>
              {cohortes.map((c) => (
                <option key={c.id} value={c.id}>{c.nombre}</option>
              ))}
            </Select>
            <Select
              value={filtroModuloId}
              onChange={(e) => setFiltroModuloId(e.target.value)}
              disabled={!filtroCohorteId}
              className={`${CAMPO} disabled:opacity-50`}
            >
              <option value="">Todos los módulos</option>
              {modulosFiltro.map((m) => (
                <option key={m.id} value={m.id}>Módulo {m.orden} · {m.nombre}</option>
              ))}
            </Select>
          </div>

          {visibles.length === 0 && (
            <p className="text-sm text-zr-text-muted">No hay evaluaciones con ese filtro.</p>
          )}

          {visibles.map(tarjetaEval)}
        </div>
      )}

      {/* Historial completo (modo direccion): todas las evaluaciones, filtrables
          por programa y luego por módulo. */}
      {historialAbierto && (
        <div
          className="fixed inset-0 z-[80] flex items-end justify-center bg-black/45 backdrop-blur-md sm:items-center sm:p-5"
          onClick={() => setHistorialAbierto(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[85dvh] w-full max-w-lg flex-col gap-4 rounded-t-2xl border border-white/15 bg-zr-surface/95 p-6 pb-8 shadow-[0_16px_48px_rgba(0,0,0,0.55)] backdrop-blur-xl sm:rounded-2xl sm:pb-6"
          >
            <div className="flex items-center justify-between gap-3">
              <p className="zr-display text-xl text-zr-text">Historial de evaluaciones</p>
              <button
                type="button"
                onClick={() => setHistorialAbierto(false)}
                className="shrink-0 text-zr-text-muted"
                aria-label="Cerrar"
              >
                <IconoCerrar size={22} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Select
                value={filtroCohorteId}
                onChange={(e) => { setFiltroCohorteId(e.target.value); setFiltroModuloId('') }}
                className={CAMPO}
              >
                <option value="">Todos los programas</option>
                {cohortes.map((c) => (
                  <option key={c.id} value={c.id}>{c.nombre}</option>
                ))}
              </Select>
              <Select
                value={filtroModuloId}
                onChange={(e) => setFiltroModuloId(e.target.value)}
                disabled={!filtroCohorteId}
                className={`${CAMPO} disabled:opacity-50`}
              >
                <option value="">Todos los módulos</option>
                {modulosFiltro.map((m) => (
                  <option key={m.id} value={m.id}>Módulo {m.orden} · {m.nombre}</option>
                ))}
              </Select>
            </div>

            <div className="flex flex-col gap-3 overflow-y-auto">
              <p className="text-xs font-bold uppercase tracking-wide text-zr-text-muted">
                {visibles.length} evaluación{visibles.length === 1 ? '' : 'es'}
              </p>
              {visibles.length === 0 ? (
                <p className="text-sm text-zr-text-muted">No hay evaluaciones con ese filtro.</p>
              ) : (
                visibles.map(tarjetaEval)
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
