'use client'

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { PROTOTIPO_PRACTICAS_HABILITADO, CASOS_HABILITADO } from '@/lib/flags'
import { diaSemanaISO, fechaISO } from '@/lib/casos-fase0'
import { leerCohorteVistaRecorridoCookie, leerModuloVistaRecorridoCookie } from '@/lib/vista-recorrido'
import { esAdmin } from '@/lib/auth-helpers'
import type { UserRole } from '@/lib/types'
import { IlustracionCasoSVG } from '@/components/casos/IlustracionCasoSVG'
import {
  calcularRangoTecnico,
  codigoOrdenTrabajo,
  etiquetaDificultadCaso,
  INSIGNIAS_OFICIO,
} from '@/lib/casos-storytelling'
import { PantallaEsqueleto } from '@/components/ui/Esqueleto'
import { IconoAviso, IconoCheck, IconoFlechaAtras } from '@/components/ui/Iconos'
import { mensajeError } from '@/lib/errores'

interface OpcionCaso {
  key: string
  text: string
}

interface CasoDisponible {
  id: string
  module_id: string
  difficulty?: string | null
  xp_reward?: number | null
  title: string
  vehicle_context: string | null
  scenario: string
  symptoms: string[]
  mc_options: OpcionCaso[]
  measure_options: OpcionCaso[]
  already_done: boolean
}

interface GamificacionEstado {
  total_xp: number
  current_streak: number
  best_streak: number
  cases_completed: number
  badges: string[]
}

interface RespuestaOrden {
  is_new: boolean
  mc_correct: boolean
  mc_correct_key: string | null
  measure_correct: boolean
  measure_correct_key: string | null
  xp_earned: number
  total_xp: number
  current_streak: number
  best_streak: number
  cases_completed: number
  badges: string[]
  calibration_flag: string
  correct_diagnosis: string
  solution_explanation: string
  reference_measurements: string
  reference_reasoning: string
}

interface ModuloTab {
  id: string
  nombre: string
  orden?: number | null
}

function BitacoraCasosEstudianteContenido() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const caseIdParam = searchParams.get('id')

  const [cargando, setCargando] = useState(true)
  const [modulos, setModulos] = useState<ModuloTab[]>([])
  const [moduloActivoId, setModuloActivoId] = useState<string>('')
  const [casos, setCasos] = useState<CasoDisponible[]>([])
  const [casoSelId, setCasoSelId] = useState<string>('')
  const [gam, setGam] = useState<GamificacionEstado>({
    total_xp: 0,
    current_streak: 0,
    best_streak: 0,
    cases_completed: 0,
    badges: [],
  })

  const [measureChoice, setMeasureChoice] = useState('')
  const [mcChoice, setMcChoice] = useState('')
  const [confianza, setConfianza] = useState<'baja' | 'media' | 'alta'>('media')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [resultado, setResultado] = useState<RespuestaOrden | null>(null)

  const cargarCasosDeModulo = useCallback(async (modId: string, preferCaseId?: string | null) => {
    const supabase = createClient()
    const { data, error: err } = await supabase.rpc('fn_listar_casos_estudiante' as never, {
      p_module_id: modId || null,
    } as never)

    if (err) {
      setError(mensajeError(err.message))
      setCasos([])
      return
    }

    const filas = ((data ?? []) as unknown as Record<string, unknown>[]).map((f) => ({
      id: String(f.id),
      module_id: String(f.module_id),
      difficulty: (f.difficulty as string | null) ?? 'media',
      xp_reward: Number(f.xp_reward ?? 25),
      title: String(f.title ?? ''),
      vehicle_context: f.vehicle_context ? String(f.vehicle_context) : null,
      scenario: String(f.scenario ?? ''),
      symptoms: Array.isArray(f.symptoms) ? (f.symptoms as unknown[]).map(String) : [],
      mc_options: Array.isArray(f.mc_options) ? (f.mc_options as OpcionCaso[]) : [],
      measure_options: Array.isArray(f.measure_options) ? (f.measure_options as OpcionCaso[]) : [],
      already_done: Boolean(f.already_done),
    }))

    // Orden pedagógico: primero nivel base -> taller -> maestro para no abrumar
    const pesoDif: Record<string, number> = { basica: 1, media: 2, avanzada: 3 }
    filas.sort((a, b) => (pesoDif[a.difficulty ?? 'media'] ?? 2) - (pesoDif[b.difficulty ?? 'media'] ?? 2))

    setCasos(filas)
    if (filas.length > 0) {
      const elegido =
        (preferCaseId && filas.find((c) => c.id === preferCaseId)?.id) ||
        filas.find((c) => !c.already_done)?.id ||
        filas[0].id
      setCasoSelId(elegido)
    } else {
      setCasoSelId('')
    }
    setMeasureChoice('')
    setMcChoice('')
    setConfianza('media')
    setResultado(null)
  }, [])

  useEffect(() => {
    let vigente = true
    const supabase = createClient()

    async function iniciar() {
      if (!PROTOTIPO_PRACTICAS_HABILITADO && !CASOS_HABILITADO) {
        router.replace('/')
        return
      }

      const { data: { user } } = await supabase.auth.getUser()
      if (!vigente) return
      if (!user) {
        router.replace('/login')
        return
      }

      const [{ data: perfil }, { data: gamRow }, { data: est }] = await Promise.all([
        supabase.from('profiles').select('role').eq('id', user.id).maybeSingle(),
        supabase
          .from('student_case_gamification' as never)
          .select('total_xp, current_streak, best_streak, cases_completed, badges')
          .eq('student_id', user.id)
          .maybeSingle(),
        supabase.from('students').select('cohort_id, cohorts(current_module_id)').eq('id', user.id).maybeSingle(),
      ])
      if (!vigente) return

      if (gamRow) {
        const g = gamRow as unknown as GamificacionEstado
        setGam({
          total_xp: Number(g.total_xp ?? 0),
          current_streak: Number(g.current_streak ?? 0),
          best_streak: Number(g.best_streak ?? 0),
          cases_completed: Number(g.cases_completed ?? 0),
          badges: Array.isArray(g.badges) ? g.badges.map(String) : [],
        })
      }

      const rol = perfil?.role as UserRole | undefined
      const filaEst = est as unknown as { cohort_id: string | null; cohorts: { current_module_id: string | null } | null } | null
      const idsModulos: string[] = []
      let cohorteId = filaEst?.cohort_id ?? null

      if (filaEst?.cohorts?.current_module_id) {
        idsModulos.push(filaEst.cohorts.current_module_id)
      }

      // Soporte para Vista de Recorrido (Coordinador / Dirección / Admin)
      if (idsModulos.length === 0 && esAdmin(rol)) {
        const modCookie = leerModuloVistaRecorridoCookie()
        const cohCookie = leerCohorteVistaRecorridoCookie()
        if (cohCookie) cohorteId = cohCookie
        if (modCookie) {
          idsModulos.push(modCookie)
        } else if (cohCookie) {
          const { data: coh } = await supabase.from('cohorts').select('current_module_id').eq('id', cohCookie).maybeSingle()
          if (coh?.current_module_id) idsModulos.push(coh.current_module_id)
        }
        // En vista de recorrido permitimos explorar todos los módulos de PTMA con casos
        const { data: todosPtma } = await supabase
          .from('modules')
          .select('id, name, order_index, programs!inner(siglas)')
          .eq('programs.siglas', 'PTMA')
          .order('order_index')
        for (const m of (todosPtma ?? []) as unknown as { id: string }[]) {
          if (!idsModulos.includes(m.id)) idsModulos.push(m.id)
        }
      }

      // Sumar módulo virtual en paralelo si existe (ej. Inglés Técnico)
      if (cohorteId) {
        const hoyISO = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Caracas' })
        const { data: cal } = await supabase
          .from('cohort_module_calendar')
          .select('module_id, modalidad')
          .eq('cohort_id', cohorteId)
          .lte('start_date', hoyISO)
          .gte('end_date', hoyISO)
        for (const k of (cal ?? []) as { module_id: string; modalidad?: string | null }[]) {
          if (k.module_id && !idsModulos.includes(k.module_id)) idsModulos.push(k.module_id)
        }
      }

      let tabs: ModuloTab[] = []
      if (idsModulos.length > 0) {
        const { data: modsInfo } = await supabase
          .from('modules')
          .select('id, name, order_index')
          .in('id', idsModulos)
        const mapa = new Map(
          ((modsInfo ?? []) as { id: string; name: string; order_index: number }[]).map((m) => [m.id, m]),
        )
        tabs = idsModulos
          .map((id) => mapa.get(id))
          .filter((m): m is { id: string; name: string; order_index: number } => Boolean(m))
          .map((m) => ({ id: m.id, nombre: m.name, orden: m.order_index }))
      }

      if (!vigente) return
      setModulos(tabs)
      const inicial = tabs[0]?.id ?? ''
      setModuloActivoId(inicial)
      await cargarCasosDeModulo(inicial, caseIdParam)
      if (vigente) setCargando(false)
    }

    void iniciar()
    return () => {
      vigente = false
    }
  }, [router, cargarCasosDeModulo, caseIdParam])

  const moduloActivo = useMemo(
    () => modulos.find((m) => m.id === moduloActivoId) ?? null,
    [modulos, moduloActivoId],
  )

  const indiceActual = useMemo(
    () => Math.max(0, casos.findIndex((c) => c.id === casoSelId)),
    [casos, casoSelId],
  )

  const casoActual = casos[indiceActual] ?? null
  const rango = calcularRangoTecnico(gam.total_xp)

  function seleccionarCaso(id: string) {
    setCasoSelId(id)
    setMeasureChoice('')
    setMcChoice('')
    setConfianza('media')
    setError(null)
    setResultado(null)
  }

  async function cambiarModulo(nuevoId: string) {
    setModuloActivoId(nuevoId)
    setCargando(true)
    await cargarCasosDeModulo(nuevoId, null)
    setCargando(false)
  }

  async function cerrarOrdenTrabajo() {
    if (!casoActual) return
    const tieneMeas = casoActual.measure_options.length > 0
    const tieneMC = casoActual.mc_options.length > 0
    if ((tieneMeas && !measureChoice) || (tieneMC && !mcChoice)) return

    setEnviando(true)
    setError(null)
    const supabase = createClient()

    const { data, error: errRpc } = await supabase.rpc('fn_responder_caso_diario' as never, {
      p_case_id: casoActual.id,
      p_mc_choice: mcChoice || 'A',
      p_measure_choice: measureChoice || null,
      p_short_reason: '',
      p_confidence: confianza,
    } as never)

    setEnviando(false)
    if (errRpc) {
      setError(mensajeError(errRpc.message))
      return
    }

    const r = data as unknown as RespuestaOrden
    setResultado(r)
    setGam({
      total_xp: r.total_xp,
      current_streak: r.current_streak,
      best_streak: r.best_streak,
      cases_completed: r.cases_completed,
      badges: Array.isArray(r.badges) ? r.badges : [],
    })
    setCasos((prev) => prev.map((c) => (c.id === casoActual.id ? { ...c, already_done: true } : c)))

    // Sincronizar marca diaria para que la cinta semanal en Inicio se ilumine
    const hoy = new Date()
    const dia = diaSemanaISO(hoy)
    if (dia >= 1 && dia <= 6) {
      const fecha = fechaISO(hoy)
      try {
        localStorage.setItem(`zr_caso_${fecha}`, '1')
      } catch {
        // modo privado
      }
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        await supabase.from('case_completions').upsert(
          { student_id: user.id, case_date: fecha, weekday: Math.min(5, dia) },
          { onConflict: 'student_id,case_date' },
        )
      }
    }
  }

  function pasarSiguienteOrden() {
    if (casos.length === 0) return
    const siguientePendiente =
      casos.find((c, idx) => idx > indiceActual && !c.already_done) ??
      casos.find((c) => !c.already_done && c.id !== casoActual?.id) ??
      casos[(indiceActual + 1) % casos.length]
    if (siguientePendiente) seleccionarCaso(siguientePendiente.id)
  }

  if (cargando) return <PantallaEsqueleto />

  const tieneMeas = Boolean(casoActual && casoActual.measure_options.length > 0)
  const tieneMC = Boolean(casoActual && casoActual.mc_options.length > 0)
  const listoParaCerrar = (!tieneMeas || Boolean(measureChoice)) && (!tieneMC || Boolean(mcChoice))
  const resueltosModulo = casos.filter((c) => c.already_done).length

  return (
    <div className="min-h-dvh bg-zr-bg px-5 pb-[calc(7.5rem+env(safe-area-inset-bottom))] pt-[calc(3rem+env(safe-area-inset-top))]">
      <div className="mx-auto max-w-2xl space-y-6">
        {/* Barra superior limpia: volver + estado de rango y racha */}
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => router.push('/')}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm font-semibold text-zr-text-muted transition-colors hover:text-zr-text"
          >
            <IconoFlechaAtras size={20} className="text-zr-blue-mid" />
            <span>Inicio</span>
          </button>

          <div className="flex items-center gap-2">
            <span className="rounded-full border border-zr-border bg-zr-surface px-3 py-1 text-xs font-semibold text-zr-text">
              Racha: <strong className="font-mono text-zr-blue-light">{gam.current_streak}d</strong>
            </span>
            <span className="rounded-full border border-zr-blue/40 bg-zr-blue/15 px-3 py-1 font-mono text-xs font-bold text-zr-blue-light">
              {gam.total_xp} XP
            </span>
          </div>
        </div>

        {/* Cabecera de Storytelling: Rango técnico y progreso */}
        <header className="space-y-3 border-b border-zr-border pb-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-zr-blue-mid">
                Bitácora de taller · Práctica libre sin nota
              </p>
              <h1 className="zr-display mt-1 text-2xl text-zr-text">{rango.titulo}</h1>
            </div>
            {casos.length > 0 && (
              <p className="font-mono text-xs font-semibold text-zr-text-muted">
                {resueltosModulo}/{casos.length} órdenes cerradas
              </p>
            )}
          </div>
          <p className="text-sm text-zr-text-muted">{rango.lema}</p>
          {rango.siguienteTitulo && (
            <div className="space-y-1.5 pt-1">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-zr-surface">
                <div
                  className="h-full rounded-full bg-zr-blue transition-all duration-500"
                  style={{ width: `${rango.progresoPct}%` }}
                />
              </div>
              <p className="text-xs text-zr-text-muted">
                Te faltan <strong className="font-mono text-zr-text">{rango.faltanXp} XP</strong> para ascender a{' '}
                <strong className="text-zr-blue-light">{rango.siguienteTitulo}</strong>
              </p>
            </div>
          )}
        </header>

        {/* Selector de módulo cuando cursa más de uno o en Vista de Recorrido */}
        {modulos.length > 1 && (
          <div className="zr-scroll -mx-5 flex gap-2 overflow-x-auto px-5 pb-1">
            {modulos.map((m) => {
              const activo = m.id === moduloActivoId
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => void cambiarModulo(m.id)}
                  className={`min-h-10 shrink-0 rounded-full border px-4 text-xs font-semibold transition-colors ${
                    activo
                      ? 'border-zr-blue bg-zr-blue text-white'
                      : 'border-zr-border bg-zr-surface/70 text-zr-text-muted hover:text-zr-text'
                  }`}
                >
                  {m.orden ? `M${m.orden} · ` : ''}
                  {m.nombre}
                </button>
              )
            })}
          </div>
        )}

        {casos.length === 0 || !casoActual ? (
          <div className="rounded-2xl border border-zr-border bg-zr-surface/60 p-6 text-center">
            <p className="text-base font-semibold text-zr-text">Aún no hay órdenes activas en este módulo</p>
            <p className="mt-1 text-sm text-zr-text-muted">
              Cuando tu profesor habilite las órdenes de taller de la semana aparecerán aquí.
            </p>
          </div>
        ) : (
          <>
            {/* Tira seleccionable de Órdenes de Trabajo (OT-01 .. OT-10) */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-zr-text-muted">
                Elige una orden de trabajo ({moduloActivo?.nombre ?? 'Módulo actual'})
              </p>
              <div className="zr-scroll -mx-5 flex gap-2 overflow-x-auto px-5 pb-1">
                {casos.map((c, idx) => {
                  const sel = c.id === casoActual.id
                  const ot = codigoOrdenTrabajo(idx, moduloActivo?.orden)
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => seleccionarCaso(c.id)}
                      className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border px-3.5 font-mono text-xs font-bold transition-all ${
                        sel
                          ? 'border-zr-blue bg-zr-blue text-white'
                          : c.already_done
                          ? 'border-zr-success/35 bg-zr-success/10 text-[#4ADE80]'
                          : 'border-zr-border bg-zr-surface text-zr-text hover:border-zr-blue-mid/50'
                      }`}
                    >
                      {c.already_done && <IconoCheck size={14} />}
                      <span>{ot}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Ficha visual de la Orden de Trabajo */}
            <article className="space-y-5">
              <IlustracionCasoSVG
                moduloNombre={moduloActivo?.nombre}
                tituloCaso={casoActual.title}
                codigoOT={codigoOrdenTrabajo(indiceActual, moduloActivo?.orden)}
              />

              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  {(() => {
                    const dif = etiquetaDificultadCaso(casoActual.difficulty)
                    return (
                      <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${dif.tonoCls}`}>
                        {dif.nombre} · +{casoActual.xp_reward ?? 25} XP
                      </span>
                    )
                  })()}
                  {casoActual.vehicle_context && (
                    <span className="text-xs font-medium text-zr-text-muted">
                      {casoActual.vehicle_context}
                    </span>
                  )}
                </div>

                <h2 className="zr-display text-xl leading-snug text-zr-text sm:text-2xl">
                  {casoActual.title}
                </h2>

                <p className="text-base leading-relaxed text-zr-text/90">
                  {casoActual.scenario}
                </p>

                {casoActual.symptoms.length > 0 && (
                  <div className="rounded-2xl border border-zr-border bg-zr-surface/55 p-4">
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-zr-blue-mid">
                      Lo que observas al recibirlo
                    </p>
                    <ul className="mt-2.5 space-y-2 text-sm text-zr-text">
                      {casoActual.symptoms.map((s, i) => (
                        <li key={i} className="flex items-start gap-2.5">
                          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-zr-blue-light" />
                          <span>{s}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {error && (
                <p className="rounded-xl border border-zr-error/40 bg-zr-error/12 px-4 py-3 text-sm font-medium text-[#F87171]">
                  {error}
                </p>
              )}

              {/* Interacción guiada en 2 toques (sin formularios largos) */}
              {!resultado ? (
                <div className="space-y-6 pt-2">
                  {tieneMeas && (
                    <section className="space-y-3">
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="text-base font-semibold text-zr-text">
                          1. Antes de desarmar, ¿qué mides o verificas primero?
                        </h3>
                      </div>
                      <div className="space-y-2">
                        {casoActual.measure_options.map((op) => {
                          const activo = measureChoice === op.key
                          return (
                            <button
                              key={op.key}
                              type="button"
                              onClick={() => setMeasureChoice(op.key)}
                              className={`flex min-h-13 w-full items-center gap-3.5 rounded-xl border px-4 py-3 text-left text-base transition-all active:scale-[0.99] ${
                                activo
                                  ? 'border-zr-blue bg-zr-blue/20 font-semibold text-white'
                                  : 'border-zr-border bg-zr-surface text-zr-text hover:border-zr-blue-mid/50'
                              }`}
                            >
                              <span
                                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-bold ${
                                  activo ? 'bg-zr-blue text-white' : 'bg-zr-bg text-zr-text-muted'
                                }`}
                              >
                                {op.key}
                              </span>
                              <span className="min-w-0 flex-1 leading-snug">{op.text}</span>
                            </button>
                          )
                        })}
                      </div>
                    </section>
                  )}

                  {tieneMC && (
                    <section className="space-y-3">
                      <h3 className="text-base font-semibold text-zr-text">
                        {tieneMeas ? '2. ¿Cuál es tu diagnóstico técnico?' : '1. ¿Cuál es tu diagnóstico técnico?'}
                      </h3>
                      <div className="space-y-2">
                        {casoActual.mc_options.map((op) => {
                          const activo = mcChoice === op.key
                          return (
                            <button
                              key={op.key}
                              type="button"
                              onClick={() => setMcChoice(op.key)}
                              className={`flex min-h-13 w-full items-center gap-3.5 rounded-xl border px-4 py-3 text-left text-base transition-all active:scale-[0.99] ${
                                activo
                                  ? 'border-zr-blue bg-zr-blue/20 font-semibold text-white'
                                  : 'border-zr-border bg-zr-surface text-zr-text hover:border-zr-blue-mid/50'
                              }`}
                            >
                              <span
                                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-bold ${
                                  activo ? 'bg-zr-blue text-white' : 'bg-zr-bg text-zr-text-muted'
                                }`}
                              >
                                {op.key}
                              </span>
                              <span className="min-w-0 flex-1 leading-snug">{op.text}</span>
                            </button>
                          )
                        })}
                      </div>
                    </section>
                  )}

                  {/* Calibración rápida en 1 toque */}
                  <div className="space-y-2 border-t border-zr-border pt-4">
                    <p className="text-xs font-semibold text-zr-text-muted">¿Qué tan seguro vas con esta orden?</p>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'baja', txt: 'Dudando' },
                          { id: 'media', txt: 'Bastante seguro' },
                          { id: 'alta', txt: '100% seguro' },
                        ] as const
                      ).map((op) => (
                        <button
                          key={op.id}
                          type="button"
                          onClick={() => setConfianza(op.id)}
                          className={`min-h-12 rounded-xl border text-xs font-semibold transition-colors ${
                            confianza === op.id
                              ? 'border-zr-blue-mid bg-zr-blue/20 text-white'
                              : 'border-zr-border bg-zr-surface/60 text-zr-text-muted hover:text-zr-text'
                          }`}
                        >
                          {op.txt}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!listoParaCerrar || enviando}
                    onClick={() => void cerrarOrdenTrabajo()}
                    className="flex min-h-13 w-full items-center justify-center rounded-xl bg-zr-blue px-5 text-base font-semibold text-white transition-transform active:scale-[0.98] disabled:opacity-40"
                  >
                    {enviando ? 'Revisando orden…' : 'Cerrar orden de trabajo'}
                  </button>
                </div>
              ) : (
                /* Cierre didáctico del Maestro de Taller */
                <div className="space-y-4 border-t border-zr-border pt-5">
                  <div className="rounded-2xl border border-zr-blue-mid/40 bg-zr-surface p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {resultado.mc_correct && resultado.measure_correct ? (
                          <IconoCheck size={20} className="text-[#4ADE80]" />
                        ) : (
                          <IconoAviso size={20} className="text-[#FACC15]" />
                        )}
                        <p className="text-base font-semibold text-zr-text">
                          {resultado.mc_correct && resultado.measure_correct
                            ? 'Orden cerrada con ojo clínico'
                            : resultado.mc_correct
                            ? 'Diagnóstico correcto · afina la medición inicial'
                            : 'Buen entrenamiento · revisa el criterio de taller'}
                        </p>
                      </div>
                      {resultado.xp_earned > 0 && (
                        <span className="rounded-full bg-zr-blue px-3 py-1 font-mono text-xs font-bold text-white">
                          +{resultado.xp_earned} XP
                        </span>
                      )}
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                      <div
                        className={`rounded-xl border px-3 py-2 ${
                          resultado.measure_correct
                            ? 'border-zr-success/35 bg-zr-success/10 text-[#4ADE80]'
                            : 'border-zr-warning/35 bg-zr-warning/10 text-[#FACC15]'
                        }`}
                      >
                        1. Primera verificación:{' '}
                        <strong>
                          {resultado.measure_correct
                            ? 'Acertada'
                            : `Era la opción ${resultado.measure_correct_key}`}
                        </strong>
                      </div>
                      <div
                        className={`rounded-xl border px-3 py-2 ${
                          resultado.mc_correct
                            ? 'border-zr-success/35 bg-zr-success/10 text-[#4ADE80]'
                            : 'border-zr-warning/35 bg-zr-warning/10 text-[#FACC15]'
                        }`}
                      >
                        2. Diagnóstico:{' '}
                        <strong>
                          {resultado.mc_correct ? 'Acertado' : `Era la opción ${resultado.mc_correct_key}`}
                        </strong>
                      </div>
                    </div>

                    {resultado.calibration_flag === 'sobreconfianza' && (
                      <p className="mt-3 rounded-xl border border-zr-warning/35 bg-zr-warning/10 px-3.5 py-2.5 text-xs text-[#FACC15]">
                        Ojo en el taller: marcaste 100% seguro en un diagnóstico equivocado. En un vehículo real eso lleva a comprar un repuesto innecesario; mide siempre primero.
                      </p>
                    )}

                    <div className="mt-4 space-y-2.5 border-t border-zr-border pt-4 text-sm leading-relaxed">
                      <p className="text-zr-text">
                        <strong className="text-zr-blue-light">Causa raíz: </strong>
                        {resultado.correct_diagnosis}
                      </p>
                      {resultado.reference_measurements && (
                        <p className="text-zr-text-muted">
                          <strong className="text-zr-text">Qué se verifica primero: </strong>
                          {resultado.reference_measurements}
                        </p>
                      )}
                      {resultado.solution_explanation && (
                        <p className="text-zr-text-muted">
                          <strong className="text-zr-text">Criterio de taller: </strong>
                          {resultado.solution_explanation}
                        </p>
                      )}
                    </div>

                    {resultado.badges.length > 0 && (
                      <div className="mt-4 flex flex-wrap gap-1.5 border-t border-zr-border pt-3">
                        {resultado.badges.map((b) => (
                          <span
                            key={b}
                            className="rounded-full border border-zr-blue-mid/35 bg-zr-blue/15 px-2.5 py-1 text-[11px] font-semibold text-zr-blue-light"
                          >
                            {INSIGNIAS_OFICIO[b]?.titulo ?? b}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {casos.length > 1 && (
                      <button
                        type="button"
                        onClick={pasarSiguienteOrden}
                        className="flex min-h-13 w-full items-center justify-center rounded-xl bg-zr-blue px-5 text-base font-semibold text-white transition-transform active:scale-[0.98]"
                      >
                        Siguiente orden de trabajo ›
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => router.push('/')}
                      className="flex min-h-13 w-full items-center justify-center rounded-xl border border-zr-border bg-zr-surface px-5 text-base font-semibold text-zr-text transition-colors hover:border-zr-blue-mid/50"
                    >
                      Volver a Inicio
                    </button>
                  </div>
                </div>
              )}
            </article>
          </>
        )}
      </div>
    </div>
  )
}

export default function BitacoraCasosEstudiantePage() {
  return (
    <Suspense fallback={<PantallaEsqueleto />}>
      <BitacoraCasosEstudianteContenido />
    </Suspense>
  )
}
