'use client'

import { Suspense, useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { ContextoDocente, type ContextoSel } from '@/components/ui/ContextoDocente'
import { Encabezado, Etiqueta, Regla, Seccion } from '@/components/ui/Editorial'
import { PantallaEsqueleto } from '@/components/ui/Esqueleto'
import { IconoCheck, IconoAviso, IconoCalificar, IconoDocumento } from '@/components/ui/Iconos'
import { mensajeError } from '@/lib/errores'

type Pestana = 'sinteticos' | 'reales' | 'evaluacion'

interface CasoPractica {
  id: string
  kind: 'sintetico' | 'real'
  status: 'borrador' | 'publicado' | 'archivado'
  practice_date: string
  title: string
  vehicle_context: string | null
  scenario: string
  symptoms: string[]
  reference_hypothesis: string
  reference_measurements: string
  reference_reasoning: string
  correct_diagnosis: string
  created_at: string
}

interface CriterioRubrica {
  id: string
  label: string
  critical: boolean
}

interface Rubrica {
  id: string
  title: string
  competency_label: string | null
  practice_case_id: string | null
  criteria: CriterioRubrica[]
  created_at: string
}

interface EstudianteCohorte {
  id: string
  full_name: string
}

interface EvaluacionReciente {
  id: string
  rubric_id: string
  practice_case_id: string | null
  student_id: string
  student_name: string
  rubric_title: string
  practice_date: string
  attempt_number: number
  defense_level: number
  checklist_score: number
  defense_score: number
  final_score: number
  critical_failed: boolean
  critical_items_failed: string[]
  domain_status: 'dominada' | 'en_desarrollo' | 'requiere_refuerzo'
}

interface ResultadoEvaluacionRpc {
  id: string
  attempt_number: number
  checklist_score: number
  defense_score: number
  final_score: number
  critical_failed: boolean
  critical_items_failed: string[]
  domain_status: 'dominada' | 'en_desarrollo' | 'requiere_refuerzo'
  peso_checklist_pct: number
  peso_defensa_pct: number
  escala_max: number
}

const NIVELES_DEFENSA = [
  { nivel: 1, titulo: 'Nivel 1', desc: 'No logra justificar sus pasos' },
  { nivel: 2, titulo: 'Nivel 2', desc: 'Explicación parcial o dubitativa' },
  { nivel: 3, titulo: 'Nivel 3', desc: 'Justifica con mediciones claras' },
  { nivel: 4, titulo: 'Nivel 4', desc: 'Domina y anticipa fallas' },
] as const

function hoyCaracasISO(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Caracas',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

function etiquetaDominio(estado: EvaluacionReciente['domain_status']): { texto: string; tono: 'exito' | 'aviso' | 'error' } {
  if (estado === 'dominada') return { texto: 'Dominada', tono: 'exito' }
  if (estado === 'en_desarrollo') return { texto: 'En desarrollo', tono: 'aviso' }
  return { texto: 'Requiere refuerzo', tono: 'error' }
}

function PracticasInterno({ ctx }: { ctx: ContextoSel }) {
  const [pestana, setPestana] = useState<Pestana>('sinteticos')
  const [casos, setCasos] = useState<CasoPractica[]>([])
  const [rubricas, setRubricas] = useState<Rubrica[]>([])
  const [estudiantes, setEstudiantes] = useState<EstudianteCohorte[]>([])
  const [evaluaciones, setEvaluaciones] = useState<EvaluacionReciente[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)

  // Formulario de caso (sintético o real)
  const [tituloCaso, setTituloCaso] = useState('')
  const [vehiculoCaso, setVehiculoCaso] = useState('')
  const [fechaCaso, setFechaCaso] = useState(hoyCaracasISO())
  const [escenarioCaso, setEscenarioCaso] = useState('')
  const [sintomasTexto, setSintomasTexto] = useState('')
  const [refHipotesis, setRefHipotesis] = useState('')
  const [refMediciones, setRefMediciones] = useState('')
  const [refRazonamiento, setRefRazonamiento] = useState('')
  const [refDiagnostico, setRefDiagnostico] = useState('')
  const [guardandoCaso, setGuardandoCaso] = useState(false)
  const [actualizandoCasoId, setActualizandoCasoId] = useState<string | null>(null)

  // Constructor rápido de rúbrica
  const [creandoRubrica, setCreandoRubrica] = useState(false)
  const [tituloRubrica, setTituloRubrica] = useState('')
  const [competenciaRubrica, setCompetenciaRubrica] = useState('')
  const [criteriosNuevos, setCriteriosNuevos] = useState<CriterioRubrica[]>([
    { id: 'c1', label: '', critical: true },
    { id: 'c2', label: '', critical: false },
  ])
  const [guardandoRubrica, setGuardandoRubrica] = useState(false)

  // Evaluación práctica digital
  const [rubricaSelId, setRubricaSelId] = useState('')
  const [casoSelId, setCasoSelId] = useState('')
  const [estudianteSelId, setEstudianteSelId] = useState('')
  const [fechaEval, setFechaEval] = useState(hoyCaracasISO())
  const [checks, setChecks] = useState<Record<string, boolean>>({})
  const [nivelDefensa, setNivelDefensa] = useState<number>(3)
  const [notasDefensa, setNotasDefensa] = useState('')
  const [guardandoEval, setGuardandoEval] = useState(false)
  const [ultimoResultado, setUltimoResultado] = useState<ResultadoEvaluacionRpc | null>(null)

  const cargarTodo = useCallback(async () => {
    setCargando(true)
    setError(null)
    const supabase = createClient()
    const filtroCohorte = `cohort_id.is.null,cohort_id.eq.${ctx.cohortId}`

    const [resCasos, resRubricas, resEst, resEvals] = await Promise.all([
      supabase
        .from('practice_cases' as never)
        .select('id, kind, status, practice_date, title, vehicle_context, scenario, symptoms, reference_hypothesis, reference_measurements, reference_reasoning, correct_diagnosis, created_at')
        .eq('module_id', ctx.moduleId)
        .or(filtroCohorte)
        .neq('status', 'archivado')
        .order('practice_date', { ascending: false })
        .order('created_at', { ascending: false }),
      supabase
        .from('practice_rubrics' as never)
        .select('id, title, competency_label, practice_case_id, criteria, created_at')
        .eq('module_id', ctx.moduleId)
        .or(filtroCohorte)
        .order('created_at', { ascending: false }),
      supabase
        .from('students')
        .select('id, profiles!students_id_fkey(full_name, status)')
        .eq('cohort_id', ctx.cohortId),
      supabase
        .from('practice_evaluations' as never)
        .select('id, rubric_id, practice_case_id, student_id, practice_date, attempt_number, defense_level, checklist_score, defense_score, final_score, critical_failed, critical_items_failed, domain_status')
        .eq('cohort_id', ctx.cohortId)
        .eq('module_id', ctx.moduleId)
        .order('created_at', { ascending: false })
        .limit(40),
    ])

    if (resCasos.error) setError(mensajeError(resCasos.error.message))

    const listaCasos = ((resCasos.data ?? []) as unknown as CasoPractica[]).map((c) => ({
      ...c,
      symptoms: Array.isArray(c.symptoms) ? c.symptoms.map(String) : [],
    }))
    setCasos(listaCasos)

    const listaRubricas = ((resRubricas.data ?? []) as unknown as Rubrica[]).map((r) => ({
      ...r,
      criteria: Array.isArray(r.criteria) ? r.criteria : [],
    }))
    setRubricas(listaRubricas)
    setRubricaSelId((prev) => (prev && listaRubricas.some((r) => r.id === prev) ? prev : (listaRubricas[0]?.id ?? '')))

    const filasEst = (resEst.data ?? []) as unknown as {
      id: string
      profiles: { full_name: string; status: string } | null
    }[]
    const listaEst = filasEst
      .filter((e) => e.profiles && e.profiles.status === 'activo')
      .map((e) => ({ id: e.id, full_name: e.profiles!.full_name }))
      .sort((a, b) => a.full_name.localeCompare(b.full_name, 'es'))
    setEstudiantes(listaEst)

    const nombreEst = new Map(listaEst.map((e) => [e.id, e.full_name]))
    const tituloRub = new Map(listaRubricas.map((r) => [r.id, r.title]))
    const filasEval = (resEvals.data ?? []) as unknown as Omit<EvaluacionReciente, 'student_name' | 'rubric_title'>[]
    setEvaluaciones(
      filasEval.map((ev) => ({
        ...ev,
        student_name: nombreEst.get(ev.student_id) ?? 'Estudiante',
        rubric_title: tituloRub.get(ev.rubric_id) ?? 'Rúbrica',
        critical_items_failed: Array.isArray(ev.critical_items_failed) ? ev.critical_items_failed.map(String) : [],
      })),
    )

    setCargando(false)
  }, [ctx.cohortId, ctx.moduleId])

  useEffect(() => {
    let cancelado = false
    Promise.resolve().then(() => {
      if (!cancelado) void cargarTodo()
    })
    return () => { cancelado = true }
  }, [cargarTodo])

  const rubricaActiva = rubricas.find((r) => r.id === rubricaSelId) ?? null

  function cargarEjemploSintetico() {
    setTituloCaso('Motor gira pero no enciende · bomba sin presión')
    setVehiculoCaso('Sedán 1.6L inyección multipunto · batería 12.4 V')
    setEscenarioCaso('Un vehículo llega remolcado porque el motor de arranque gira con fuerza normal, pero no enciende. El cliente comenta que falló de golpe luego de pasar por un bache.')
    setSintomasTexto('Motor gira normal al dar arranque\nNo se escucha cebado de bomba al pasar el switch\nSin códigos de falla activos en escáner básico')
    setRefHipotesis('Interrupción de alimentación o masa en el circuito de la bomba de combustible (relé, fusible, interruptor inercial o conector sulfatado).')
    setRefMediciones('1. Verificar tensión en fusible y relé de bomba con llave en ON.\n2. Medir caída de tensión y continuidad de masa directamente en el conector de la bomba bajo carga.\n3. Confirmar presión de combustible en riel si hay 12 V presentes.')
    setRefRazonamiento('Antes de condenar la bomba, siempre se valida alimentación bajo carga y masa en el conector. Una caída de tensión en el relé o conector simula una bomba dañada.')
    setRefDiagnostico('Falso contacto en terminal de relé principal de bomba de combustible (caída de 4.8 V bajo carga).')
  }

  function cargarEjemploRubrica() {
    setTituloRubrica('Diagnóstico eléctrico de circuito de alimentación')
    setCompetenciaRubrica('Medición de voltaje, continuidad y caída de tensión con multímetro')
    setCriteriosNuevos([
      { id: 'c1', label: 'Aplica normas de seguridad y verifica voltaje de batería antes de diagnosticar', critical: true },
      { id: 'c2', label: 'Selecciona correctamente la escala del multímetro y polaridad sin provocar cortocircuito', critical: true },
      { id: 'c3', label: 'Mide caída de tensión en el circuito bajo carga siguiendo el diagrama', critical: false },
      { id: 'c4', label: 'Registra valores medidos y concluye la causa raíz antes de sustituir piezas', critical: false },
    ])
  }

  async function guardarCaso(e: React.FormEvent, kind: 'sintetico' | 'real') {
    e.preventDefault()
    if (!tituloCaso.trim() || escenarioCaso.trim().length < 10) {
      setError('Escribe un título y un escenario de al menos 10 caracteres.')
      return
    }
    setGuardandoCaso(true)
    setError(null)
    setAviso(null)

    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      setGuardandoCaso(false)
      return
    }

    const sintomas = sintomasTexto
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)

    const { error: errInsert } = await supabase
      .from('practice_cases' as never)
      .insert({
        module_id: ctx.moduleId,
        cohort_id: ctx.cohortId,
        kind,
        status: 'borrador',
        practice_date: kind === 'real' ? fechaCaso : hoyCaracasISO(),
        title: tituloCaso.trim(),
        vehicle_context: vehiculoCaso.trim() || null,
        scenario: escenarioCaso.trim(),
        symptoms: sintomas,
        reference_hypothesis: refHipotesis.trim(),
        reference_measurements: refMediciones.trim(),
        reference_reasoning: refRazonamiento.trim(),
        correct_diagnosis: refDiagnostico.trim(),
        is_prototype: true,
        created_by: user.id,
      } as never)

    setGuardandoCaso(false)
    if (errInsert) {
      setError(mensajeError(errInsert.message))
      return
    }

    setTituloCaso('')
    setVehiculoCaso('')
    setEscenarioCaso('')
    setSintomasTexto('')
    setRefHipotesis('')
    setRefMediciones('')
    setRefRazonamiento('')
    setRefDiagnostico('')
    setAviso(kind === 'sintetico' ? 'Caso sintético creado en borrador.' : 'Caso real de la práctica guardado.')
    await cargarTodo()
  }

  async function alternarPublicacion(c: CasoPractica) {
    setActualizandoCasoId(c.id)
    setError(null)
    const nuevoEstado = c.status === 'publicado' ? 'borrador' : 'publicado'
    const { error: errUpd } = await createClient()
      .from('practice_cases' as never)
      .update({ status: nuevoEstado, updated_at: new Date().toISOString() } as never)
      .eq('id', c.id)
    setActualizandoCasoId(null)
    if (errUpd) {
      setError(mensajeError(errUpd.message))
      return
    }
    setCasos((prev) => prev.map((x) => (x.id === c.id ? { ...x, status: nuevoEstado } : x)))
  }

  async function crearRubrica(e: React.FormEvent) {
    e.preventDefault()
    const limpios = criteriosNuevos
      .map((c, idx) => ({ id: c.id || `c${idx + 1}`, label: c.label.trim(), critical: c.critical }))
      .filter((c) => c.label.length >= 3)

    if (!tituloRubrica.trim() || limpios.length === 0) {
      setError('Escribe un título y al menos un ítem observable de la rúbrica.')
      return
    }

    setGuardandoRubrica(true)
    setError(null)
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      setGuardandoRubrica(false)
      return
    }

    const { data: nueva, error: errRub } = await supabase
      .from('practice_rubrics' as never)
      .insert({
        module_id: ctx.moduleId,
        cohort_id: ctx.cohortId,
        practice_case_id: casoSelId || null,
        title: tituloRubrica.trim(),
        competency_label: competenciaRubrica.trim() || null,
        criteria: limpios,
        created_by: user.id,
      } as never)
      .select('id')
      .single()

    setGuardandoRubrica(false)
    if (errRub) {
      setError(mensajeError(errRub.message))
      return
    }

    setTituloRubrica('')
    setCompetenciaRubrica('')
    setCriteriosNuevos([
      { id: 'c1', label: '', critical: true },
      { id: 'c2', label: '', critical: false },
    ])
    setCreandoRubrica(false)
    setAviso('Rúbrica práctica creada.')
    await cargarTodo()
    const nuevaId = (nueva as unknown as { id: string } | null)?.id
    if (nuevaId) {
      setRubricaSelId(nuevaId)
      setChecks({})
    }
  }

  async function registrarEvaluacion(e: React.FormEvent) {
    e.preventDefault()
    if (!rubricaActiva || !estudianteSelId) {
      setError('Selecciona una rúbrica y un estudiante para registrar la evaluación.')
      return
    }

    setGuardandoEval(true)
    setError(null)
    setAviso(null)
    setUltimoResultado(null)

    const payloadCriterios = rubricaActiva.criteria.map((c) => ({
      id: c.id,
      passed: !!checks[c.id],
    }))

    const { data, error: errRpc } = await createClient().rpc('fn_registrar_evaluacion_practica' as never, {
      p_rubric_id: rubricaActiva.id,
      p_cohort_id: ctx.cohortId,
      p_module_id: ctx.moduleId,
      p_student_id: estudianteSelId,
      p_criteria_results: payloadCriterios,
      p_defense_level: nivelDefensa,
      p_defense_notes: notasDefensa.trim() || null,
      p_practice_case_id: casoSelId || null,
      p_practice_date: fechaEval || hoyCaracasISO(),
    } as never)

    setGuardandoEval(false)
    if (errRpc) {
      setError(mensajeError(errRpc.message))
      return
    }

    const res = data as unknown as ResultadoEvaluacionRpc
    setUltimoResultado(res)
    setNotasDefensa('')
    setAviso(`Evaluación registrada (intento #${res.attempt_number}).`)
    await cargarTodo()
  }

  function saltarAEvaluar(casoId: string) {
    setCasoSelId(casoId)
    setPestana('evaluacion')
    setUltimoResultado(null)
  }

  if (cargando) return <PantallaEsqueleto />

  const casosSinteticos = casos.filter((c) => c.kind === 'sintetico')
  const casosReales = casos.filter((c) => c.kind === 'real')

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-5 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-8">
      <Encabezado
        sobretitulo={`${ctx.cohorteNombre}${ctx.sede ? ` · ${ctx.sede}` : ''} · Módulo ${ctx.moduloOrden}`}
        titulo="Prácticas y evaluación digital"
        descripcion="Espacio de prototipado para casos sintéticos, casos reales de la práctica del día y evaluación práctica digital (70 % checklist observable + 30 % defensa técnica)."
      />

      <div className="rounded-2xl border border-zr-blue/30 bg-zr-blue/10 px-4 py-3 text-xs leading-relaxed text-zr-text">
        <span className="font-bold text-zr-blue-mid">Entorno de prototipado:</span> los casos de práctica no generan nota (Regla 1), los ítems críticos no promedian (Regla 2) y repetir una práctica no penaliza la calificación (Regla 3). No modifica la vista actual del estudiante.
      </div>

      {/* Pestañas principales */}
      <div id="tour-practicas-tabs" role="tablist" aria-label="Secciones de prácticas" className="grid grid-cols-3 gap-1.5 rounded-2xl border border-zr-border bg-zr-surface/60 p-1.5">
        <button
          type="button"
          role="tab"
          aria-selected={pestana === 'sinteticos'}
          onClick={() => { setPestana('sinteticos'); setError(null) }}
          className={`min-h-11 rounded-xl px-1.5 py-1.5 text-[11px] font-bold leading-tight transition-colors sm:px-3 sm:text-sm ${
            pestana === 'sinteticos' ? 'bg-zr-blue text-white' : 'text-zr-text-muted hover:text-zr-text'
          }`}
        >
          Sintéticos ({casosSinteticos.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={pestana === 'reales'}
          onClick={() => { setPestana('reales'); setError(null) }}
          className={`min-h-11 rounded-xl px-1.5 py-1.5 text-[11px] font-bold leading-tight transition-colors sm:px-3 sm:text-sm ${
            pestana === 'reales' ? 'bg-zr-blue text-white' : 'text-zr-text-muted hover:text-zr-text'
          }`}
        >
          Reales hoy ({casosReales.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={pestana === 'evaluacion'}
          onClick={() => { setPestana('evaluacion'); setError(null) }}
          className={`min-h-11 rounded-xl px-1.5 py-1.5 text-[11px] font-bold leading-tight transition-colors sm:px-3 sm:text-sm ${
            pestana === 'evaluacion' ? 'bg-zr-blue text-white' : 'text-zr-text-muted hover:text-zr-text'
          }`}
        >
          Evaluar ({evaluaciones.length})
        </button>
      </div>

      {error && (
        <p className="rounded-xl border border-zr-error/40 bg-zr-error/12 px-4 py-3 text-sm font-medium text-zr-error">
          {error}
        </p>
      )}
      {aviso && (
        <p className="rounded-xl border border-zr-success/40 bg-zr-success/12 px-4 py-3 text-sm font-medium text-zr-success">
          {aviso}
        </p>
      )}

      {/* PESTAÑA 1 y 2: CASOS SINTÉTICOS / CASOS REALES DEL DÍA */}
      {(pestana === 'sinteticos' || pestana === 'reales') && (
        <>
          <Seccion
            numero={1}
            titulo={pestana === 'sinteticos' ? 'Crear caso sintético de prototipado' : 'Documentar caso real de la práctica del día'}
          >
            <form
              onSubmit={(e) => guardarCaso(e, pestana === 'sinteticos' ? 'sintetico' : 'real')}
              className="zr-card space-y-4 p-5"
            >
              {pestana === 'sinteticos' && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-zr-text-muted">Diseña un escenario controlado para validar el flujo de 4 pasos.</p>
                  <button
                    type="button"
                    onClick={cargarEjemploSintetico}
                    className="inline-flex min-h-11 items-center rounded-full border border-zr-blue/40 bg-zr-blue/10 px-4 text-xs font-bold text-zr-blue-mid transition-colors hover:bg-zr-blue/15"
                  >
                    Cargar ejemplo automotriz
                  </button>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className={pestana === 'sinteticos' ? 'sm:col-span-2' : ''}>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-zr-text-muted">
                    Título del caso
                  </label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={180}
                    value={tituloCaso}
                    onChange={(e) => setTituloCaso(e.target.value)}
                    placeholder={pestana === 'sinteticos' ? 'Ej. Caída de tensión en bomba de combustible' : 'Ej. Corolla 2012 · falla de cilindro 3 en ralentí'}
                    className="min-h-12 w-full rounded-xl border border-zr-border bg-zr-bg px-4 text-sm text-zr-text placeholder:text-zr-text-muted focus:border-zr-blue focus:outline-none"
                  />
                </div>

                {pestana === 'reales' && (
                  <div>
                    <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-zr-text-muted">
                      Fecha de la práctica (Caracas)
                    </label>
                    <input
                      type="date"
                      value={fechaCaso}
                      onChange={(e) => setFechaCaso(e.target.value)}
                      className="min-h-12 w-full rounded-xl border border-zr-border bg-zr-bg px-4 text-sm text-zr-text focus:border-zr-blue focus:outline-none"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-zr-text-muted">
                  Vehículo / sistema en banco (opcional)
                </label>
                <input
                  type="text"
                  value={vehiculoCaso}
                  onChange={(e) => setVehiculoCaso(e.target.value)}
                  placeholder="Ej. Motor 1.6L MPFI · batería 12.4 V · banco de pruebas #2"
                  className="min-h-12 w-full rounded-xl border border-zr-border bg-zr-bg px-4 text-sm text-zr-text placeholder:text-zr-text-muted focus:border-zr-blue focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-zr-text-muted">
                  Escenario observable
                </label>
                <textarea
                  required
                  minLength={10}
                  rows={3}
                  value={escenarioCaso}
                  onChange={(e) => setEscenarioCaso(e.target.value)}
                  placeholder="Describe la falla o condición real con la que llega el vehículo o maqueta…"
                  className="w-full rounded-xl border border-zr-border bg-zr-bg px-4 py-3 text-sm text-zr-text placeholder:text-zr-text-muted focus:border-zr-blue focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-zr-text-muted">
                  Síntomas clave (uno por línea)
                </label>
                <textarea
                  rows={3}
                  value={sintomasTexto}
                  onChange={(e) => setSintomasTexto(e.target.value)}
                  placeholder={'Luz Check Engine encendida\nVibración fuerte al acelerar en frío'}
                  className="w-full rounded-xl border border-zr-border bg-zr-bg px-4 py-3 text-sm text-zr-text placeholder:text-zr-text-muted focus:border-zr-blue focus:outline-none"
                />
              </div>

              <details className="rounded-xl border border-zr-border bg-zr-bg/70 p-4">
                <summary className="cursor-pointer select-none text-sm font-bold text-zr-text">
                  Referencia docente (se revela solo al completar los 4 pasos)
                </summary>
                <div className="mt-4 space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-zr-text-muted">Hipótesis esperada</label>
                    <textarea
                      rows={2}
                      value={refHipotesis}
                      onChange={(e) => setRefHipotesis(e.target.value)}
                      className="w-full rounded-xl border border-zr-border bg-zr-surface px-3 py-2 text-sm text-zr-text focus:border-zr-blue focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-zr-text-muted">Mediciones clave recomendadas</label>
                    <textarea
                      rows={2}
                      value={refMediciones}
                      onChange={(e) => setRefMediciones(e.target.value)}
                      className="w-full rounded-xl border border-zr-border bg-zr-surface px-3 py-2 text-sm text-zr-text focus:border-zr-blue focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-zr-text-muted">Razonamiento técnico</label>
                    <textarea
                      rows={2}
                      value={refRazonamiento}
                      onChange={(e) => setRefRazonamiento(e.target.value)}
                      className="w-full rounded-xl border border-zr-border bg-zr-surface px-3 py-2 text-sm text-zr-text focus:border-zr-blue focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-zr-text-muted">Diagnóstico confirmado</label>
                    <input
                      type="text"
                      value={refDiagnostico}
                      onChange={(e) => setRefDiagnostico(e.target.value)}
                      className="min-h-11 w-full rounded-xl border border-zr-border bg-zr-surface px-3 text-sm text-zr-text focus:border-zr-blue focus:outline-none"
                    />
                  </div>
                </div>
              </details>

              <button
                type="submit"
                disabled={guardandoCaso || !tituloCaso.trim() || escenarioCaso.trim().length < 10}
                className="min-h-12 w-full rounded-xl bg-zr-blue px-5 text-sm font-bold text-white transition-colors hover:bg-zr-blue-deep disabled:opacity-40"
              >
                {guardandoCaso
                  ? 'Guardando…'
                  : pestana === 'sinteticos'
                    ? 'Guardar caso sintético'
                    : 'Guardar caso real del día'}
              </button>
            </form>
          </Seccion>

          <Regla />

          <Seccion
            numero={2}
            titulo={pestana === 'sinteticos' ? 'Casos sintéticos del módulo' : 'Casos reales documentados'}
          >
            {(pestana === 'sinteticos' ? casosSinteticos : casosReales).length === 0 ? (
              <div className="zr-card flex flex-col items-center gap-3 p-8 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-zr-blue/12 text-zr-blue-mid">
                  <IconoDocumento size={22} />
                </span>
                <p className="text-base font-bold text-zr-text">
                  {pestana === 'sinteticos' ? 'Todavía no hay casos sintéticos' : 'Sin casos reales registrados'}
                </p>
                <p className="max-w-sm text-sm text-zr-text-muted">
                  {pestana === 'sinteticos'
                    ? 'Crea uno arriba o toca "Cargar ejemplo automotriz" para ensayar el flujo diagnóstico de 4 pasos.'
                    : 'Documenta la falla real trabajada hoy en el taller para enlazarla con la evaluación práctica.'}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {(pestana === 'sinteticos' ? casosSinteticos : casosReales).map((c) => (
                  <article key={c.id} className="zr-card space-y-3 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Etiqueta tono={c.kind === 'sintetico' ? 'info' : 'aviso'}>
                          {c.kind === 'sintetico' ? 'Sintético' : `Práctica · ${c.practice_date}`}
                        </Etiqueta>
                        <Etiqueta tono={c.status === 'publicado' ? 'exito' : 'aviso'}>
                          {c.status === 'publicado' ? 'Publicado' : 'Borrador'}
                        </Etiqueta>
                      </div>
                      {c.vehicle_context && (
                        <span className="text-xs text-zr-text-muted">{c.vehicle_context}</span>
                      )}
                    </div>

                    <h3 className="break-words text-lg font-bold text-zr-text">{c.title}</h3>
                    <p className="text-sm leading-relaxed text-zr-text-muted">{c.scenario}</p>

                    {c.symptoms.length > 0 && (
                      <ul className="space-y-1 text-xs text-zr-text">
                        {c.symptoms.map((s, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-zr-blue-mid" />
                            <span>{s}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    <div className="flex flex-wrap items-center gap-2 border-t border-zr-border/60 pt-3">
                      <Link
                        href={`/practicas/${c.id}`}
                        className="inline-flex min-h-11 items-center rounded-full bg-zr-blue px-4 text-xs font-bold text-white"
                      >
                        Probar 4 pasos
                      </Link>
                      <button
                        type="button"
                        onClick={() => saltarAEvaluar(c.id)}
                        className="inline-flex min-h-11 items-center rounded-full border border-zr-blue/40 bg-zr-blue/10 px-4 text-xs font-bold text-zr-blue-mid"
                      >
                        Evaluar en taller
                      </button>
                      <button
                        type="button"
                        onClick={() => alternarPublicacion(c)}
                        disabled={actualizandoCasoId === c.id}
                        className="inline-flex min-h-11 items-center rounded-full border border-zr-border px-3.5 text-xs font-bold text-zr-text disabled:opacity-50"
                      >
                        {actualizandoCasoId === c.id
                          ? 'Guardando…'
                          : c.status === 'publicado'
                            ? 'Pasar a borrador'
                            : 'Marcar publicado'}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </Seccion>
        </>
      )}

      {/* PESTAÑA 3: EVALUACIÓN PRÁCTICA DIGITAL */}
      {pestana === 'evaluacion' && (
        <>
          <Seccion numero={1} titulo="Rúbrica y lista de cotejo">
            <div className="zr-card space-y-4 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-bold text-zr-text">Rúbrica activa</p>
                <button
                  type="button"
                  onClick={() => setCreandoRubrica((v) => !v)}
                  className="inline-flex min-h-11 items-center rounded-full border border-zr-blue/40 bg-zr-blue/10 px-4 text-xs font-bold text-zr-blue-mid transition-colors hover:bg-zr-blue/15"
                >
                  {creandoRubrica ? 'Cerrar constructor' : '+ Nueva rúbrica'}
                </button>
              </div>

              {rubricas.length > 0 && !creandoRubrica && (
                <select
                  value={rubricaSelId}
                  onChange={(e) => { setRubricaSelId(e.target.value); setChecks({}); setUltimoResultado(null) }}
                  className="min-h-12 w-full rounded-xl border border-zr-border bg-zr-bg px-4 text-sm text-zr-text focus:border-zr-blue focus:outline-none"
                >
                  {rubricas.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.title} ({r.criteria.length} ítems)
                    </option>
                  ))}
                </select>
              )}

              {(creandoRubrica || rubricas.length === 0) && (
                <form onSubmit={crearRubrica} className="space-y-4 border-t border-zr-border/60 pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-zr-text-muted">Define ítems observables y marca cuáles son críticos (no promedian).</p>
                    <button
                      type="button"
                      onClick={cargarEjemploRubrica}
                      className="inline-flex min-h-11 items-center rounded-full border border-zr-border px-4 text-xs font-bold text-zr-text transition-colors hover:bg-zr-surface"
                    >
                      Cargar rúbrica ejemplo
                    </button>
                  </div>

                  <input
                    type="text"
                    required
                    value={tituloRubrica}
                    onChange={(e) => setTituloRubrica(e.target.value)}
                    placeholder="Nombre de la rúbrica (ej. Diagnóstico de circuito de arranque)"
                    className="min-h-12 w-full rounded-xl border border-zr-border bg-zr-bg px-4 text-sm text-zr-text focus:border-zr-blue focus:outline-none"
                  />
                  <input
                    type="text"
                    value={competenciaRubrica}
                    onChange={(e) => setCompetenciaRubrica(e.target.value)}
                    placeholder="Competencia evaluada (opcional)"
                    className="min-h-12 w-full rounded-xl border border-zr-border bg-zr-bg px-4 text-sm text-zr-text focus:border-zr-blue focus:outline-none"
                  />

                  <div className="space-y-2.5">
                    {criteriosNuevos.map((crit, i) => (
                      <div key={crit.id} className="flex flex-col gap-2 rounded-xl border border-zr-border bg-zr-bg p-3 sm:flex-row sm:items-center">
                        <input
                          type="text"
                          value={crit.label}
                          onChange={(e) => setCriteriosNuevos((prev) => prev.map((x, idx) => (idx === i ? { ...x, label: e.target.value } : x)))}
                          placeholder={`Ítem observable #${i + 1}`}
                          className="min-h-11 flex-1 rounded-lg border border-zr-border bg-zr-surface px-3 text-sm text-zr-text focus:border-zr-blue focus:outline-none"
                        />
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setCriteriosNuevos((prev) => prev.map((x, idx) => (idx === i ? { ...x, critical: !x.critical } : x)))}
                            aria-pressed={crit.critical}
                            className={`min-h-11 rounded-lg border px-3 text-xs font-bold ${
                              crit.critical
                                ? 'border-zr-error/45 bg-zr-error/15 text-zr-error'
                                : 'border-zr-border text-zr-text-muted'
                            }`}
                          >
                            {crit.critical ? 'Crítico' : 'Normal'}
                          </button>
                          {criteriosNuevos.length > 1 && (
                            <button
                              type="button"
                              onClick={() => setCriteriosNuevos((prev) => prev.filter((_, idx) => idx !== i))}
                              className="min-h-11 rounded-lg border border-zr-border px-3 text-xs font-bold text-zr-text-muted"
                            >
                              Quitar
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => setCriteriosNuevos((prev) => [...prev, { id: `c${Date.now()}`, label: '', critical: false }])}
                      className="min-h-11 w-full rounded-xl border border-dashed border-zr-border text-xs font-bold text-zr-blue-mid"
                    >
                      + Agregar ítem observable
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={guardandoRubrica}
                    className="min-h-12 w-full rounded-xl bg-zr-blue text-sm font-bold text-white disabled:opacity-40"
                  >
                    {guardandoRubrica ? 'Guardando rúbrica…' : 'Guardar rúbrica'}
                  </button>
                </form>
              )}
            </div>
          </Seccion>

          {rubricaActiva && (
            <>
              <Regla />
              <Seccion numero={2} titulo="Evaluar en taller">
                <form onSubmit={registrarEvaluacion} className="zr-card space-y-5 p-5">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-zr-text-muted">
                        Estudiante
                      </label>
                      <select
                        required
                        value={estudianteSelId}
                        onChange={(e) => { setEstudianteSelId(e.target.value); setUltimoResultado(null) }}
                        className="min-h-12 w-full rounded-xl border border-zr-border bg-zr-bg px-4 text-sm text-zr-text focus:border-zr-blue focus:outline-none"
                      >
                        <option value="">Elige un estudiante…</option>
                        {estudiantes.map((e) => (
                          <option key={e.id} value={e.id}>{e.full_name}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-zr-text-muted">
                        Fecha de práctica (Caracas)
                      </label>
                      <input
                        type="date"
                        value={fechaEval}
                        onChange={(e) => setFechaEval(e.target.value)}
                        className="min-h-12 w-full rounded-xl border border-zr-border bg-zr-bg px-4 text-sm text-zr-text focus:border-zr-blue focus:outline-none"
                      />
                    </div>
                  </div>

                  {casos.length > 0 && (
                    <div>
                      <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-zr-text-muted">
                        Caso asociado (opcional)
                      </label>
                      <select
                        value={casoSelId}
                        onChange={(e) => setCasoSelId(e.target.value)}
                        className="min-h-12 w-full rounded-xl border border-zr-border bg-zr-bg px-4 text-sm text-zr-text focus:border-zr-blue focus:outline-none"
                      >
                        <option value="">Sin caso asociado</option>
                        {casos.map((c) => (
                          <option key={c.id} value={c.id}>
                            [{c.kind === 'real' ? 'Real' : 'Sintético'}] {c.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="space-y-2.5">
                    <p className="text-xs font-bold uppercase tracking-wider text-zr-text-muted">
                      Checklist observable (70 % · toca para marcar logrado)
                    </p>
                    {rubricaActiva.criteria.map((c) => {
                      const marcado = !!checks[c.id]
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setChecks((prev) => ({ ...prev, [c.id]: !prev[c.id] }))}
                          aria-pressed={marcado}
                          className={`flex min-h-14 w-full items-center justify-between gap-3 rounded-xl border p-4 text-left transition-colors ${
                            marcado
                              ? 'border-zr-success/50 bg-zr-success/12'
                              : c.critical
                                ? 'border-zr-error/35 bg-zr-error/5'
                                : 'border-zr-border bg-zr-bg'
                          }`}
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <p className="break-words text-sm font-semibold text-zr-text">{c.label}</p>
                            {c.critical && (
                              <p className="text-[11px] font-bold text-zr-error">
                                Ítem crítico — si falla no promedia
                              </p>
                            )}
                          </div>
                          <span
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border ${
                              marcado
                                ? 'border-zr-success bg-zr-success text-white'
                                : 'border-zr-border bg-zr-surface text-transparent'
                            }`}
                          >
                            <IconoCheck size={14} />
                          </span>
                        </button>
                      )
                    })}
                  </div>

                  <div className="space-y-2.5">
                    <p className="text-xs font-bold uppercase tracking-wider text-zr-text-muted">
                      Defensa técnica oral (30 % · 1 pregunta al cierre)
                    </p>
                    <div className="grid grid-cols-2 gap-2.5">
                      {NIVELES_DEFENSA.map((n) => (
                        <button
                          key={n.nivel}
                          type="button"
                          onClick={() => setNivelDefensa(n.nivel)}
                          aria-pressed={nivelDefensa === n.nivel}
                          className={`min-h-16 rounded-xl border p-3 text-left transition-colors ${
                            nivelDefensa === n.nivel
                              ? 'border-zr-blue bg-zr-blue/15'
                              : 'border-zr-border bg-zr-bg'
                          }`}
                        >
                          <p className="text-sm font-bold text-zr-text">{n.titulo}</p>
                          <p className="mt-0.5 text-xs text-zr-text-muted">{n.desc}</p>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-zr-text-muted">
                      Observación de la práctica (opcional)
                    </label>
                    <textarea
                      rows={2}
                      value={notasDefensa}
                      onChange={(e) => setNotasDefensa(e.target.value)}
                      placeholder="Qué hizo bien o qué debe repetir en la próxima sesión…"
                      className="w-full rounded-xl border border-zr-border bg-zr-bg px-4 py-3 text-sm text-zr-text placeholder:text-zr-text-muted focus:border-zr-blue focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={guardandoEval || !estudianteSelId}
                    className="min-h-12 w-full rounded-xl bg-zr-blue px-5 text-sm font-bold text-white transition-colors hover:bg-zr-blue-deep disabled:opacity-40"
                  >
                    {guardandoEval ? 'Calculando en servidor…' : 'Registrar evaluación práctica'}
                  </button>

                  {ultimoResultado && (
                    <div
                      className={`space-y-2 rounded-2xl border p-4 ${
                        ultimoResultado.critical_failed
                          ? 'border-zr-error/45 bg-zr-error/10'
                          : 'border-zr-success/45 bg-zr-success/10'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-base font-bold text-zr-text">
                          Nota calculada: {ultimoResultado.final_score} / {ultimoResultado.escala_max}
                        </p>
                        <Etiqueta tono={etiquetaDominio(ultimoResultado.domain_status).tono}>
                          {etiquetaDominio(ultimoResultado.domain_status).texto}
                        </Etiqueta>
                      </div>
                      <p className="text-xs text-zr-text-muted">
                        Checklist ({ultimoResultado.peso_checklist_pct} %): {ultimoResultado.checklist_score} · Defensa ({ultimoResultado.peso_defensa_pct} %): {ultimoResultado.defense_score} · Intento #{ultimoResultado.attempt_number}
                      </p>
                      {ultimoResultado.critical_failed && (
                        <div className="flex items-start gap-2 rounded-xl border border-zr-error/40 bg-zr-bg/70 p-3 text-xs text-zr-error">
                          <IconoAviso size={16} className="mt-0.5 shrink-0" />
                          <div>
                            <p className="font-bold">Falló ítem crítico (no promedia · requiere refuerzo):</p>
                            <ul className="mt-1 list-disc pl-4">
                              {ultimoResultado.critical_items_failed.map((it, i) => (
                                <li key={i}>{it}</li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </form>
              </Seccion>
            </>
          )}

          <Regla />

          <Seccion numero={rubricaActiva ? 3 : 2} titulo="Historial de evaluaciones prácticas">
            {evaluaciones.length === 0 ? (
              <div className="zr-card flex flex-col items-center gap-3 p-8 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-zr-blue/12 text-zr-blue-mid">
                  <IconoCalificar size={22} />
                </span>
                <p className="text-base font-bold text-zr-text">Aún no hay evaluaciones registradas</p>
                <p className="max-w-sm text-sm text-zr-text-muted">
                  Las notas y el estado de dominio se calculan en el servidor al guardar cada evaluación.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {evaluaciones.map((ev) => {
                  const badge = etiquetaDominio(ev.domain_status)
                  return (
                    <div key={ev.id} className="zr-card space-y-2 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-bold text-zr-text">{ev.student_name}</p>
                        <Etiqueta tono={badge.tono}>{badge.texto}</Etiqueta>
                      </div>
                      <p className="text-xs text-zr-text-muted">
                        {ev.rubric_title} · {ev.practice_date} · Intento #{ev.attempt_number}
                      </p>
                      <p className="text-sm font-semibold tabular-nums text-zr-text">
                        Final: {ev.final_score}/20{' '}
                        <span className="font-normal text-zr-text-muted">
                          (Checklist {ev.checklist_score} · Defensa N{ev.defense_level} → {ev.defense_score})
                        </span>
                      </p>
                      {ev.critical_failed && (
                        <p className="text-xs font-semibold text-zr-error">
                          Ítem crítico fallado: {ev.critical_items_failed.join(', ')}
                        </p>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </Seccion>
        </>
      )}
    </div>
  )
}

export default function PracticasPage() {
  return (
    <Suspense fallback={<PantallaEsqueleto />}>
      <ContextoDocente sobretitulo="Prototipo · Taller" titulo="Prácticas y evaluación">
        {(ctx) => <PracticasInterno ctx={ctx} />}
      </ContextoDocente>
    </Suspense>
  )
}
