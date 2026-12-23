'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { ToggleSwitch } from '@/components/ui/ToggleSwitch'
import { Etiqueta } from '@/components/ui/Editorial'
import { IconoCheck, IconoAviso } from '@/components/ui/Iconos'
import { mensajeError } from '@/lib/errores'

interface CriterioRubrica {
  id: string
  label: string
  critical: boolean
}

export interface RubricaRapida {
  id: string
  title: string
  competency_label: string | null
  criteria: CriterioRubrica[]
}

export interface EstudianteRapido {
  id: string
  full_name: string
}

export interface EvaluacionResumen {
  id: string
  student_id: string
  student_name: string
  rubric_title: string
  practice_date: string
  attempt_number: number
  defense_level: number
  final_score: number
  critical_failed: boolean
  critical_items_failed: string[]
  domain_status: 'dominada' | 'en_desarrollo' | 'requiere_refuerzo'
}

const DEFENSA_RAPIDA = [
  { nivel: 1, corto: '1 · No explica' },
  { nivel: 2, corto: '2 · Dudas' },
  { nivel: 3, corto: '3 · Claro' },
  { nivel: 4, corto: '4 · Domina' },
] as const

const CHECKLIST_BASE_TALLER: CriterioRubrica[] = [
  { id: 'seg', label: 'Seguridad y orden en puesto', critical: true },
  { id: 'herr', label: 'Usa instrumento correcto', critical: true },
  { id: 'med', label: 'Realiza la prueba/medición', critical: false },
  { id: 'diag', label: 'Identifica causa antes de cambiar pieza', critical: false },
  { id: 'limp', label: 'Entrega equipo limpio y armado', critical: false },
]

function hoyCaracasISO(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Caracas',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

function badgeDominio(e: EvaluacionResumen['domain_status']): { txt: string; tono: 'exito' | 'aviso' | 'error' } {
  if (e === 'dominada') return { txt: 'Dominada', tono: 'exito' }
  if (e === 'en_desarrollo') return { txt: 'En desarrollo', tono: 'aviso' }
  return { txt: 'Refuerzo', tono: 'error' }
}

export function EvaluacionRapidaTaller({
  cohortId,
  moduleId,
  moduleName,
  rubricas,
  estudiantes,
  evaluaciones,
  onActualizado,
}: {
  cohortId: string
  moduleId: string
  moduleName: string
  rubricas: RubricaRapida[]
  estudiantes: EstudianteRapido[]
  evaluaciones: EvaluacionResumen[]
  onActualizado: () => Promise<void>
}) {
  const [modo, setModo] = useState<'individual' | 'equipo'>('individual')
  const [rubricaId, setRubricaId] = useState<string>(rubricas[0]?.id ?? '')
  const [estudianteSel, setEstudianteSel] = useState<string>(estudiantes[0]?.id ?? '')
  const [equipoSel, setEquipoSel] = useState<string[]>([])
  const [checks, setChecks] = useState<Record<string, boolean>>({})
  const [nivelDefensa, setNivelDefensa] = useState<number>(3)
  const [notaOpcional, setNotaOpcional] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [creandoBase, setCreandoBase] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)

  const hoy = hoyCaracasISO()
  const rubricaActiva = rubricas.find((r) => r.id === rubricaId) ?? rubricas[0] ?? null
  const evaluadosHoy = new Set(
    evaluaciones.filter((e) => e.practice_date === hoy).map((e) => e.student_id),
  )

  async function crearChecklistRapido() {
    setCreandoBase(true)
    setError(null)
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      setCreandoBase(false)
      return
    }
    const { data: nueva, error: err } = await supabase
      .from('practice_rubrics' as never)
      .insert({
        module_id: moduleId,
        cohort_id: cohortId,
        title: `Práctica rápida · ${moduleName}`,
        competency_label: 'Checklist base de taller (5 pasos)',
        criteria: CHECKLIST_BASE_TALLER,
        created_by: user.id,
      } as never)
      .select('id')
      .single()

    setCreandoBase(false)
    if (err) {
      setError(mensajeError(err.message))
      return
    }
    const idNueva = (nueva as unknown as { id: string } | null)?.id
    await onActualizado()
    if (idNueva) setRubricaId(idNueva)
    setAviso('Checklist base creado (5 ítems cortos). Ya puedes evaluar en 10 segundos.')
  }

  function alternarEnEquipo(id: string) {
    setEquipoSel((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 6 ? [...prev, id] : prev,
    )
  }

  function marcarTodoRapido(valor: boolean) {
    if (!rubricaActiva) return
    const next: Record<string, boolean> = {}
    for (const c of rubricaActiva.criteria) next[c.id] = valor
    setChecks(next)
  }

  async function guardarYSiguiente() {
    if (!rubricaActiva) return
    const destino = modo === 'individual' ? (estudianteSel ? [estudianteSel] : []) : equipoSel
    if (destino.length === 0) {
      setError(modo === 'individual' ? 'Elige un estudiante.' : 'Selecciona entre 1 y 6 estudiantes del equipo.')
      return
    }

    setGuardando(true)
    setError(null)
    setAviso(null)

    const payloadCriterios = rubricaActiva.criteria.map((c) => ({
      id: c.id,
      passed: !!checks[c.id],
    }))

    const supabase = createClient()
    if (modo === 'individual') {
      const { error: errRpc } = await supabase.rpc('fn_registrar_evaluacion_practica' as never, {
        p_rubric_id: rubricaActiva.id,
        p_cohort_id: cohortId,
        p_module_id: moduleId,
        p_student_id: destino[0],
        p_criteria_results: payloadCriterios,
        p_defense_level: nivelDefensa,
        p_defense_notes: notaOpcional.trim() || null,
        p_practice_case_id: null,
        p_practice_date: hoy,
      } as never)

      setGuardando(false)
      if (errRpc) {
        setError(mensajeError(errRpc.message))
        return
      }

      const nom = estudiantes.find((e) => e.id === destino[0])?.full_name ?? 'Estudiante'
      setAviso(`Evaluación guardada para ${nom}.`)
      setNotaOpcional('')
      await onActualizado()

      // Auto-avanzar al siguiente estudiante sin evaluar hoy
      const idxActual = estudiantes.findIndex((e) => e.id === destino[0])
      const siguiente =
        estudiantes.slice(idxActual + 1).find((e) => !evaluadosHoy.has(e.id) && e.id !== destino[0]) ??
        estudiantes.find((e) => !evaluadosHoy.has(e.id) && e.id !== destino[0]) ??
        estudiantes[(idxActual + 1) % estudiantes.length]
      if (siguiente) setEstudianteSel(siguiente.id)
    } else {
      const { error: errRpc } = await supabase.rpc('fn_evaluar_equipo_practica' as never, {
        p_rubric_id: rubricaActiva.id,
        p_cohort_id: cohortId,
        p_module_id: moduleId,
        p_student_ids: destino,
        p_criteria_results: payloadCriterios,
        p_defense_level: nivelDefensa,
        p_defense_notes: notaOpcional.trim() || null,
        p_practice_date: hoy,
      } as never)

      setGuardando(false)
      if (errRpc) {
        setError(mensajeError(errRpc.message))
        return
      }
      setAviso(`Evaluación aplicada al equipo (${destino.length} estudiantes).`)
      setEquipoSel([])
      setNotaOpcional('')
      await onActualizado()
    }
  }

  return (
    <div className="space-y-5">
      {!rubricaActiva ? (
        <div className="zr-card flex flex-col items-center gap-3 p-7 text-center">
          <p className="text-base font-bold text-zr-text">Este módulo aún no tiene checklist de taller</p>
          <p className="max-w-md text-xs text-zr-text-muted">
            Crea un checklist corto pre-armado de 5 pasos (con 2 ítems críticos de seguridad y herramienta) en un solo toque para empezar a evaluar sin escribir nada.
          </p>
          <button
            type="button"
            disabled={creandoBase}
            onClick={() => void crearChecklistRapido()}
            className="min-h-12 rounded-xl bg-zr-blue px-6 text-sm font-bold text-white shadow-md shadow-zr-blue/25 disabled:opacity-50"
          >
            {creandoBase ? 'Creando…' : 'Crear checklist rápido (5 ítems)'}
          </button>
        </div>
      ) : (
        <div className="zr-card space-y-5 p-4 sm:p-5">
          {/* Modo y selector de rúbrica */}
          <div className="space-y-3">
            <ToggleSwitch
              opciones={[
                { id: 'individual', label: 'Individual (10 seg)' },
                { id: 'equipo', label: 'Por equipo (2–6)' },
              ]}
              valor={modo}
              onChange={setModo}
            />

            {rubricas.length > 1 && (
              <select
                value={rubricaActiva.id}
                onChange={(e) => {
                  setRubricaId(e.target.value)
                  setChecks({})
                }}
                className="min-h-11 w-full rounded-xl border border-zr-border bg-zr-bg px-3.5 text-sm text-zr-text"
              >
                {rubricas.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title} ({r.criteria.length} ítems)
                  </option>
                ))}
              </select>
            )}
          </div>

          {error && (
            <p className="rounded-xl border border-zr-error/40 bg-zr-error/12 px-3.5 py-2.5 text-xs font-semibold text-zr-error">
              {error}
            </p>
          )}
          {aviso && (
            <p className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/12 px-3.5 py-2.5 text-xs font-semibold text-emerald-300">
              <IconoCheck size={16} />
              <span>{aviso}</span>
            </p>
          )}

          {/* Selección rápida de estudiante(s) con botones grandes táctiles */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-bold uppercase tracking-wider text-zr-text-muted">
                {modo === 'individual'
                  ? `Toca al estudiante (${evaluadosHoy.size}/${estudiantes.length} hoy)`
                  : `Selecciona el equipo (${equipoSel.length}/6)`}
              </p>
            </div>
            <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto pr-1">
              {estudiantes.map((e) => {
                const activo = modo === 'individual' ? estudianteSel === e.id : equipoSel.includes(e.id)
                const listoHoy = evaluadosHoy.has(e.id)
                return (
                  <button
                    key={e.id}
                    type="button"
                    onClick={() => (modo === 'individual' ? setEstudianteSel(e.id) : alternarEnEquipo(e.id))}
                    className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3 text-xs font-bold transition-all ${
                      activo
                        ? 'border-zr-blue bg-zr-blue text-white shadow-sm'
                        : listoHoy
                          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                          : 'border-zr-border bg-zr-bg text-zr-text hover:border-zr-blue/50'
                    }`}
                  >
                    {listoHoy && <IconoCheck size={13} />}
                    <span className="truncate max-w-[160px]">{e.full_name.split(' ').slice(0, 2).join(' ')}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Checklist corto de 1 toque */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-bold uppercase tracking-wider text-zr-text-muted">
                Checklist (70 % · toca para marcar logrado)
              </p>
              <button
                type="button"
                onClick={() => {
                  const todosOk = rubricaActiva.criteria.every((c) => !!checks[c.id])
                  marcarTodoRapido(!todosOk)
                }}
                className="text-xs font-bold text-zr-blue-mid hover:underline"
              >
                Marcar todo
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {rubricaActiva.criteria.map((c) => {
                const ok = !!checks[c.id]
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setChecks((prev) => ({ ...prev, [c.id]: !prev[c.id] }))}
                    aria-pressed={ok}
                    className={`flex min-h-14 items-center justify-between gap-2.5 rounded-xl border p-3 text-left transition-all ${
                      ok
                        ? 'border-emerald-500/60 bg-emerald-500/15 text-white'
                        : c.critical
                          ? 'border-zr-error/45 bg-zr-error/10 text-zr-text'
                          : 'border-zr-border bg-zr-bg text-zr-text'
                    }`}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-bold leading-snug sm:text-sm">{c.label}</span>
                      {c.critical && (
                        <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-bold text-zr-error">
                          <IconoAviso size={11} /> Crítico
                        </span>
                      )}
                    </span>
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border ${
                        ok
                          ? 'border-emerald-400 bg-emerald-500 text-white'
                          : 'border-zr-border bg-zr-surface text-transparent'
                      }`}
                    >
                      <IconoCheck size={14} />
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Defensa oral en 1 toque */}
          <div className="space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-zr-text-muted">
              Defensa oral (30 % · 1 toque)
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {DEFENSA_RAPIDA.map((d) => (
                <button
                  key={d.nivel}
                  type="button"
                  onClick={() => setNivelDefensa(d.nivel)}
                  className={`min-h-12 rounded-xl border px-2 text-xs font-bold transition-all ${
                    nivelDefensa === d.nivel
                      ? 'border-zr-blue bg-zr-blue text-white shadow-sm'
                      : 'border-zr-border bg-zr-bg text-zr-text-muted hover:text-zr-text'
                  }`}
                >
                  {d.corto}
                </button>
              ))}
            </div>
          </div>

          {/* Nota opcional colapsada */}
          <details className="rounded-xl border border-zr-border/60 bg-zr-bg/50 px-3.5 py-2.5">
            <summary className="cursor-pointer text-xs font-semibold text-zr-text-muted">
              Agregar nota corta (opcional)
            </summary>
            <input
              value={notaOpcional}
              onChange={(e) => setNotaOpcional(e.target.value)}
              placeholder="Ej. Excelente manejo del multímetro"
              className="mt-2 min-h-10 w-full rounded-lg border border-zr-border bg-zr-surface px-3 text-xs text-zr-text"
            />
          </details>

          <button
            type="button"
            disabled={guardando}
            onClick={() => void guardarYSiguiente()}
            className="min-h-13 w-full rounded-xl bg-zr-blue text-sm font-bold text-white shadow-lg shadow-zr-blue/25 disabled:opacity-50"
          >
            {guardando
              ? 'Guardando…'
              : modo === 'individual'
                ? 'Guardar y siguiente estudiante ›'
                : `Guardar evaluación al equipo (${equipoSel.length})`}
          </button>
        </div>
      )}

      {/* Historial compacto */}
      {evaluaciones.length > 0 && (
        <div className="space-y-2.5">
          <p className="zr-eyebrow">Últimas evaluaciones ({evaluaciones.length})</p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {evaluaciones.slice(0, 10).map((ev) => {
              const b = badgeDominio(ev.domain_status)
              return (
                <div key={ev.id} className="zr-card flex items-center justify-between gap-2 p-3.5 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-bold text-zr-text">{ev.student_name}</p>
                    <p className="truncate text-[11px] text-zr-text-muted">
                      {ev.practice_date} · Defensa {ev.defense_level}/4 · Nota {ev.final_score}/20
                    </p>
                    {ev.critical_failed && (
                      <p className="truncate text-[10px] font-bold text-zr-error">
                        Crítico fallado: {ev.critical_items_failed.join(', ')}
                      </p>
                    )}
                  </div>
                  <Etiqueta tono={b.tono}>{b.txt}</Etiqueta>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
