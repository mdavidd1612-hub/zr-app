'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Etiqueta } from '@/components/ui/Editorial'
import { IconoCheck, IconoCalendario, IconoDocumento } from '@/components/ui/Iconos'
import { mensajeError } from '@/lib/errores'

interface OpcionCaso {
  key: string
  text: string
}

interface CasoIA {
  id: string
  module_id: string
  cohort_id: string | null
  source_type?: string
  status: 'borrador' | 'publicado' | 'archivado'
  difficulty?: 'basica' | 'media' | 'avanzada'
  xp_reward?: number
  scheduled_date?: string | null
  practice_date: string
  title: string
  vehicle_context: string | null
  scenario: string
  symptoms: string[]
  mc_options?: OpcionCaso[]
  mc_correct_key?: string | null
  measure_options?: OpcionCaso[]
  measure_correct_key?: string | null
  correct_diagnosis: string
  solution_explanation?: string | null
  reference_reasoning: string
  created_at: string
}

interface ModuloOpcion {
  id: string
  nombre: string
  orden: number
}

interface RankingFila {
  student_id: string
  full_name: string
  total_xp: number
  current_streak: number
  cases_completed: number
}

function hoyCaracasISO(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Caracas',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

const ETIQUETA_DIF: Record<string, { txt: string; cls: string }> = {
  basica: { txt: 'Básica · 20 XP', cls: 'bg-emerald-500/15 text-emerald-300' },
  media: { txt: 'Media · 25 XP', cls: 'bg-zr-blue/15 text-zr-blue-mid' },
  avanzada: { txt: 'Avanzada · 40 XP', cls: 'bg-amber-500/15 text-amber-300' },
}

export function VistaCasosIABiblioteca({
  modulos = [],
  moduleIdFijo,
  cohortIdFijo = null,
}: {
  modulos?: ModuloOpcion[]
  moduleIdFijo?: string
  cohortIdFijo?: string | null
}) {
  const [moduloSelId, setModuloSelId] = useState<string>(moduleIdFijo ?? modulos[0]?.id ?? '')
  const [casos, setCasos] = useState<CasoIA[]>([])
  const [ranking, setRanking] = useState<RankingFila[]>([])
  const [filtro, setFiltro] = useState<'todos' | 'borrador' | 'publicado' | 'programados'>('todos')
  const [cargando, setCargando] = useState(true)
  const [generando, setGenerando] = useState(false)
  const [actualizandoId, setActualizandoId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)

  const hoy = hoyCaracasISO()

  useEffect(() => {
    if (moduleIdFijo) {
      setModuloSelId(moduleIdFijo)
    } else if (!moduloSelId && modulos[0]?.id) {
      setModuloSelId(modulos[0].id)
    }
  }, [moduleIdFijo, modulos, moduloSelId])

  const cargar = useCallback(async () => {
    if (!moduloSelId) {
      setCasos([])
      setCargando(false)
      return
    }
    setCargando(true)
    setError(null)
    const supabase = createClient()

    const [resCasos, resRank] = await Promise.all([
      supabase
        .from('practice_cases' as never)
        .select(
          'id, module_id, cohort_id, source_type, status, difficulty, xp_reward, scheduled_date, practice_date, title, vehicle_context, scenario, symptoms, mc_options, mc_correct_key, measure_options, measure_correct_key, correct_diagnosis, solution_explanation, reference_reasoning, created_at',
        )
        .eq('module_id', moduloSelId)
        .neq('status', 'archivado')
        .order('scheduled_date', { ascending: false, nullsFirst: false })
        .order('created_at', { ascending: false }),
      cohortIdFijo
        ? supabase.rpc('fn_ranking_casos_cohorte' as never, { p_cohort_id: cohortIdFijo } as never)
        : Promise.resolve({ data: [] }),
    ])

    if (resCasos.error) {
      setError(mensajeError(resCasos.error.message))
    }

    const lista = ((resCasos.data ?? []) as unknown as CasoIA[]).map((c) => ({
      ...c,
      symptoms: Array.isArray(c.symptoms) ? c.symptoms.map(String) : [],
      mc_options: Array.isArray(c.mc_options) ? c.mc_options : [],
      measure_options: Array.isArray(c.measure_options) ? c.measure_options : [],
    }))
    setCasos(lista)
    setRanking((resRank.data ?? []) as unknown as RankingFila[])
    setCargando(false)
  }, [moduloSelId, cohortIdFijo])

  useEffect(() => {
    void cargar()
  }, [cargar])

  async function generarLoteIA(cantidad: number) {
    if (!moduloSelId) return
    setGenerando(true)
    setError(null)
    setAviso(null)

    const supabase = createClient()
    const { data, error: errFn } = await supabase.functions.invoke('generar-casos', {
      body: {
        mode: 'banco',
        moduleId: moduloSelId,
        cohortId: cohortIdFijo,
        cantidad,
      },
    })

    setGenerando(false)
    if (errFn) {
      setError(mensajeError(errFn.message || 'No se pudo generar el lote de casos IA.'))
      return
    }

    const total = (data as { generados?: number } | null)?.generados ?? cantidad
    setAviso(`Se generaron ${total} casos nuevos en borrador. Revísalos, apruébalos y prográmalos por día.`)
    await cargar()
  }

  async function cambiarPublicacion(c: CasoIA, nuevoEstado: 'publicado' | 'borrador' | 'archivado') {
    setActualizandoId(c.id)
    setError(null)
    const { error: errUpd } = await createClient()
      .from('practice_cases' as never)
      .update({ status: nuevoEstado, updated_at: new Date().toISOString() } as never)
      .eq('id', c.id)
    setActualizandoId(null)
    if (errUpd) {
      setError(mensajeError(errUpd.message))
      return
    }
    if (nuevoEstado === 'archivado') {
      setCasos((prev) => prev.filter((x) => x.id !== c.id))
    } else {
      setCasos((prev) => prev.map((x) => (x.id === c.id ? { ...x, status: nuevoEstado } : x)))
    }
  }

  async function programarFecha(c: CasoIA, fecha: string | null) {
    setActualizandoId(c.id)
    setError(null)
    const payload: Record<string, unknown> = {
      scheduled_date: fecha || null,
      updated_at: new Date().toISOString(),
    }
    if (fecha) {
      payload.status = 'publicado'
    }
    const { error: errUpd } = await createClient()
      .from('practice_cases' as never)
      .update(payload as never)
      .eq('id', c.id)
    setActualizandoId(null)
    if (errUpd) {
      setError(mensajeError(errUpd.message))
      return
    }
    setCasos((prev) =>
      prev.map((x) =>
        x.id === c.id
          ? { ...x, scheduled_date: fecha || null, status: fecha ? 'publicado' : x.status }
          : x,
      ),
    )
    setAviso(fecha ? `Caso programado y publicado para el ${fecha}.` : 'Fecha programada quitada.')
  }

  const filtrados = casos.filter((c) => {
    if (filtro === 'borrador') return c.status === 'borrador'
    if (filtro === 'publicado') return c.status === 'publicado'
    if (filtro === 'programados') return Boolean(c.scheduled_date)
    return true
  })

  const nBorradores = casos.filter((c) => c.status === 'borrador').length
  const nPublicados = casos.filter((c) => c.status === 'publicado').length
  const nProgramados = casos.filter((c) => Boolean(c.scheduled_date)).length

  return (
    <div className="space-y-5">
      {/* Cabecera de acción rápida */}
      <div className="zr-card space-y-4 p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-1">
            <p className="text-sm font-bold text-zr-text">Banco de casos diarios con IA</p>
            <p className="text-xs text-zr-text-muted">
              La IA arma los casos usando el resumen, competencias, unidades, guías, presentaciones y bloques de texto cargados en el módulo. Corrobora los que te gusten, apruébalos y asígnales un día. Son retos extra gamificados (no afectan notas).
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            {casos.length === 0 ? (
              <button
                type="button"
                disabled={generando || !moduloSelId}
                onClick={() => void generarLoteIA(10)}
                className="min-h-11 rounded-xl bg-zr-blue px-4 text-xs font-bold text-white shadow-md shadow-zr-blue/25 disabled:opacity-50"
              >
                {generando ? 'Generando banco IA…' : 'Generar 10 casos IA'}
              </button>
            ) : (
              <button
                type="button"
                disabled={generando || !moduloSelId}
                onClick={() => void generarLoteIA(5)}
                className="min-h-11 rounded-xl bg-zr-blue px-4 text-xs font-bold text-white shadow-md shadow-zr-blue/25 disabled:opacity-50"
              >
                {generando ? 'Generando…' : '+5 casos nuevos IA'}
              </button>
            )}
          </div>
        </div>

        {!moduleIdFijo && modulos.length > 0 && (
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-zr-text-muted">
              Módulo
            </label>
            <select
              value={moduloSelId}
              onChange={(e) => setModuloSelId(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-zr-border bg-zr-bg px-3.5 text-sm text-zr-text focus:border-zr-blue focus:outline-none"
            >
              {modulos.map((m) => (
                <option key={m.id} value={m.id}>
                  Módulo {m.orden} · {m.nombre}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Filtros compactos */}
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'todos' as const, label: `Todos (${casos.length})` },
            { id: 'borrador' as const, label: `Por revisar (${nBorradores})` },
            { id: 'publicado' as const, label: `Publicados (${nPublicados})` },
            { id: 'programados' as const, label: `Programados (${nProgramados})` },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFiltro(f.id)}
              className={`min-h-9 rounded-full border px-3 text-xs font-bold transition-colors ${
                filtro === f.id
                  ? 'border-zr-blue bg-zr-blue text-white'
                  : 'border-zr-border bg-zr-bg text-zr-text-muted hover:text-zr-text'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <p className="rounded-xl border border-zr-error/40 bg-zr-error/12 px-4 py-3 text-xs font-semibold text-zr-error">
          {error}
        </p>
      )}
      {aviso && (
        <p className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/12 px-4 py-3 text-xs font-semibold text-emerald-300">
          <IconoCheck size={16} />
          <span>{aviso}</span>
        </p>
      )}

      {/* Lista de casos */}
      {cargando ? (
        <p className="py-8 text-center text-sm text-zr-text-muted">Cargando banco de casos…</p>
      ) : filtrados.length === 0 ? (
        <div className="zr-card flex flex-col items-center gap-3 p-8 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-zr-blue/12 text-zr-blue-mid">
            <IconoDocumento size={22} />
          </span>
          <p className="text-base font-bold text-zr-text">
            {casos.length === 0 ? 'Este módulo todavía no tiene casos IA' : 'No hay casos en este filtro'}
          </p>
          <p className="max-w-sm text-xs text-zr-text-muted">
            Toca &quot;Generar 10 casos IA&quot; arriba y el sistema armará escenarios reales listos para revisar, aprobar y programar por día.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filtrados.map((c) => {
            const dif = ETIQUETA_DIF[c.difficulty ?? 'media'] ?? ETIQUETA_DIF.media
            const esHoy = c.scheduled_date === hoy
            const ocupado = actualizandoId === c.id

            return (
              <article
                key={c.id}
                className={`zr-card flex flex-col justify-between gap-3.5 p-4 sm:p-5 ${
                  esHoy ? 'border-zr-blue/60 ring-1 ring-zr-blue/30' : ''
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${dif.cls}`}>
                        {dif.txt}
                      </span>
                      <Etiqueta tono={c.status === 'publicado' ? 'exito' : 'aviso'}>
                        {c.status === 'publicado' ? 'Publicado' : 'Por revisar'}
                      </Etiqueta>
                      {c.scheduled_date && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-zr-blue/15 px-2.5 py-0.5 text-[10px] font-bold text-zr-blue-mid">
                          <IconoCalendario size={11} />
                          {esHoy ? 'Hoy' : c.scheduled_date}
                        </span>
                      )}
                    </div>
                  </div>

                  <div>
                    <h3 className="text-base font-bold leading-snug text-zr-text">{c.title}</h3>
                    {c.vehicle_context && (
                      <p className="mt-0.5 text-[11px] text-zr-text-muted">{c.vehicle_context}</p>
                    )}
                  </div>

                  <p className="text-xs leading-relaxed text-zr-text-muted">{c.scenario}</p>

                  {/* Respuesta y solución docente (desplegable para no recargar) */}
                  <details className="rounded-xl border border-zr-border/70 bg-zr-bg/60 p-3 text-xs">
                    <summary className="cursor-pointer font-bold text-zr-blue-mid">
                      Ver diagnóstico, opciones y solución
                    </summary>
                    <div className="mt-2.5 space-y-2 text-zr-text-muted">
                      {c.correct_diagnosis && (
                        <p>
                          <strong className="text-zr-text">Causa raíz:</strong> {c.correct_diagnosis}
                        </p>
                      )}
                      {(c.solution_explanation || c.reference_reasoning) && (
                        <p>
                          <strong className="text-zr-text">Solución:</strong>{' '}
                          {c.solution_explanation || c.reference_reasoning}
                        </p>
                      )}
                      {c.mc_options && c.mc_options.length > 0 && (
                        <div className="space-y-1 border-t border-zr-border/50 pt-2">
                          <p className="font-bold text-zr-text">Diagnóstico (opción múltiple):</p>
                          {c.mc_options.map((op) => (
                            <p
                              key={op.key}
                              className={op.key === c.mc_correct_key ? 'font-bold text-emerald-300' : ''}
                            >
                              {op.key}) {op.text} {op.key === c.mc_correct_key ? '✓' : ''}
                            </p>
                          ))}
                        </div>
                      )}
                    </div>
                  </details>
                </div>

                {/* Controles rápidos: Programar día + Aprobar + Probar + Archivar */}
                <div className="space-y-2.5 border-t border-zr-border/60 pt-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="date"
                      value={c.scheduled_date ?? ''}
                      disabled={ocupado}
                      aria-label="Programar día del caso"
                      onChange={(e) => void programarFecha(c, e.target.value || null)}
                      className="min-h-9 flex-1 rounded-lg border border-zr-border bg-zr-bg px-2.5 text-xs text-zr-text"
                    />
                    <button
                      type="button"
                      disabled={ocupado}
                      onClick={() => void programarFecha(c, hoy)}
                      className="min-h-9 rounded-lg border border-zr-blue/40 bg-zr-blue/12 px-3 text-xs font-bold text-zr-blue-mid hover:bg-zr-blue/20"
                    >
                      Activar hoy
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={ocupado}
                      onClick={() =>
                        void cambiarPublicacion(c, c.status === 'publicado' ? 'borrador' : 'publicado')
                      }
                      className={`min-h-9 flex-1 rounded-lg px-3 text-xs font-bold disabled:opacity-50 ${
                        c.status === 'publicado'
                          ? 'border border-zr-border text-zr-text-muted'
                          : 'bg-zr-blue text-white'
                      }`}
                    >
                      {c.status === 'publicado' ? 'Pasar a borrador' : 'Aprobar y publicar'}
                    </button>
                    <Link
                      href={`/practicas/${c.id}`}
                      className="inline-flex min-h-9 items-center rounded-lg border border-zr-border px-3 text-xs font-bold text-zr-text hover:bg-white/5"
                    >
                      Probar
                    </Link>
                    <button
                      type="button"
                      disabled={ocupado}
                      onClick={() => void cambiarPublicacion(c, 'archivado')}
                      className="min-h-9 rounded-lg border border-zr-error/30 px-2.5 text-xs font-bold text-zr-error hover:bg-zr-error/10"
                    >
                      Quitar
                    </button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}

      {/* Ranking amistoso del corte (solo si hay estudiantes con XP) */}
      {ranking.length > 0 && (
        <details className="zr-card p-4">
          <summary className="cursor-pointer text-xs font-bold uppercase tracking-wider text-zr-blue-mid">
            Ranking de retos diarios del corte (Top {ranking.length}) ▾
          </summary>
          <div className="mt-3 space-y-1.5">
            {ranking.map((r, i) => (
              <div
                key={r.student_id}
                className="flex items-center justify-between gap-2 rounded-xl border border-zr-border/50 bg-zr-bg/60 px-3 py-2 text-xs"
              >
                <span className="truncate font-semibold text-zr-text">
                  #{i + 1} · {r.full_name}
                </span>
                <span className="shrink-0 tabular-nums text-zr-text-muted">
                  <strong className="text-zr-blue-mid">{r.total_xp} XP</strong> · {r.current_streak}d racha · {r.cases_completed} casos
                </span>
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  )
}
