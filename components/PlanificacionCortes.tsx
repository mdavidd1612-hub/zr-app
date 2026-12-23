'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { esDireccionAcademica } from '@/lib/auth-helpers'
import type { UserRole } from '@/lib/types'
import { EditorTramoModal, type TramoEditable } from '@/components/calendario/EditorTramoModal'

/**
 * Planificación interactiva (Gantt Trimestre / Semestre / Año):
 * - Tocar cualquier barra abre el EditorTramoModal (Estirar, Mover, Picar vacaciones, Profesor).
 * - En computadora, arrastrar una barra hacia otra columna semanal la mueve encadenada,
 *   y los botones +/- en el borde derecho estiran o encogen ±1 semana al instante.
 * - Tocar una celda semanal vacía en la fila de un corte permite programar un módulo allí.
 * - Si un corte activo aún no tiene calendario, ofrece "Auto-planificar" en 1 toque.
 */

interface Corte {
  id: string
  name: string
  program_id: string
  sede: string | null
  turno: string | null
  status: string
  start_date: string | null
  programs?: { tipo: string | null } | null
}

interface Tramo {
  id: string
  cohort_id: string
  module_id: string
  start_date: string
  end_date: string
  modalidad: string | null
}

const COLORES = ['#3869B1', '#16A34A', '#9333EA', '#EA580C', '#0891B2', '#DB2777', '#CA8A04', '#4F46E5']
const ANCHO = 'minmax(36px, 1fr)'

const deISO = (s: string) => new Date(`${s}T12:00:00`)
const aISO = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
function lunesDe(d: Date) {
  const x = new Date(d)
  x.setHours(12, 0, 0, 0)
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7))
  return x
}

interface Props {
  meses: number
  inicio: Date
}

export function PlanificacionCortes({ meses, inicio }: Props) {
  const [cortes, setCortes] = useState<Corte[]>([])
  const [tramos, setTramos] = useState<Tramo[]>([])
  const [modulos, setModulos] = useState<Record<string, string>>({})
  const [profes, setProfes] = useState<Record<string, string>>({})
  const [verTerminados, setVerTerminados] = useState(false)
  const [sedeFiltro, setSedeFiltro] = useState('')
  const [cargando, setCargando] = useState(true)
  const [puedeEditar, setPuedeEditar] = useState(false)
  const [procesandoId, setProcesandoId] = useState<string | null>(null)
  const [tramoEditando, setTramoEditando] = useState<TramoEditable | null>(null)
  const [arrastrando, setArrastrando] = useState<{ tramo: Tramo; colOrigen: number } | null>(null)
  const [colHover, setColHover] = useState<{ cohortId: string; col: number } | null>(null)

  const cargar = useCallback(async () => {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    const [c, t, m, a, pRes, rRes] = await Promise.all([
      supabase.from('cohorts').select('id, name, program_id, sede, turno, status, start_date, programs(tipo)').order('sede').order('name'),
      supabase.from('cohort_module_calendar' as never).select('id, cohort_id, module_id, start_date, end_date, modalidad'),
      supabase.from('modules').select('id, name, order_index').order('order_index'),
      supabase.from('teacher_module_assignments').select('cohort_id, module_id, teacher_id'),
      user ? supabase.from('profiles').select('role').eq('id', user.id).maybeSingle() : Promise.resolve({ data: null }),
      user ? supabase.from('profile_roles').select('role').eq('profile_id', user.id) : Promise.resolve({ data: [] }),
    ])

    const rolesExtra = ((rRes.data ?? []) as { role: string }[]).map((r) => r.role)
    setPuedeEditar(esDireccionAcademica((pRes.data as { role?: UserRole } | null)?.role, rolesExtra))

    const asig = (a.data ?? []) as { cohort_id: string | null; module_id: string; teacher_id: string }[]
    const ids = [...new Set(asig.map((x) => x.teacher_id))]
    const { data: p } = ids.length
      ? await supabase.from('profiles').select('id, full_name').in('id', ids)
      : { data: [] as { id: string; full_name: string | null }[] }
    const nombre = Object.fromEntries((p ?? []).map((x) => [x.id, (x.full_name ?? '').split(' ')[0]]))
    const pr: Record<string, string[]> = {}
    for (const x of asig) {
      const k = `${x.cohort_id}|${x.module_id}`
      ;(pr[k] ??= []).push(nombre[x.teacher_id] ?? '')
    }
    setCortes((c.data ?? []) as unknown as Corte[])
    setTramos((t.data ?? []) as unknown as Tramo[])
    setModulos(Object.fromEntries(((m.data ?? []) as { id: string; name: string }[]).map((x) => [x.id, x.name])))
    setProfes(Object.fromEntries(Object.entries(pr).map(([k, v]) => [k, v.filter(Boolean).join(' / ')])))
    setCargando(false)
  }, [])

  useEffect(() => {
    void cargar()
  }, [cargar])

  const semanas = useMemo(() => {
    const fin = new Date(inicio)
    fin.setMonth(fin.getMonth() + meses)
    const out: Date[] = []
    for (let d = lunesDe(inicio); d < fin; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7, 12)) {
      out.push(d)
    }
    return out
  }, [inicio, meses])

  const primera = semanas[0]
  const n = semanas.length
  const colDe = (iso: string) => Math.floor((deISO(iso).getTime() - primera.getTime()) / (7 * 864e5))
  const sabadoDeCol = (i: number) => {
    const sab = new Date(semanas[i])
    sab.setDate(sab.getDate() + 5)
    return aISO(sab)
  }
  const hoyCol = colDe(aISO(new Date()))

  const sedes = useMemo(
    () => [...new Set(cortes.map((c) => c.sede).filter(Boolean) as string[])].sort(),
    [cortes],
  )

  const filas = cortes.filter(
    (c) => (verTerminados || c.status === 'activa') && (!sedeFiltro || c.sede === sedeFiltro),
  )
  const clavesModulos = useMemo(() => Object.keys(modulos), [modulos])
  const colorModulo = (id: string) => COLORES[Math.max(0, clavesModulos.indexOf(id)) % COLORES.length]

  async function ajusteRapido(tramoId: string, accion: 'estirar' | 'mover', delta: number) {
    setProcesandoId(tramoId)
    await createClient().rpc('fn_editar_tramo_calendario', {
      p_tramo_id: tramoId,
      p_accion: accion,
      p_semanas_delta: delta,
      p_encadenar: true,
    })
    setProcesandoId(null)
    void cargar()
  }

  async function autoPlanificarCorte(c: Corte) {
    setProcesandoId(c.id)
    const inicioBase = c.start_date || sabadoDeCol(Math.max(0, hoyCol))
    await createClient().rpc('fn_autoplanificar_cohorte', {
      p_cohort_id: c.id,
      p_fecha_inicio: inicioBase,
      p_semanas_por_modulo: 4,
      p_reemplazar: false,
    })
    setProcesandoId(null)
    void cargar()
  }

  if (cargando) return <p className="text-sm text-zr-text-muted">Cargando planificación…</p>

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {sedes.length > 1 && (
            <select
              value={sedeFiltro}
              onChange={(e) => setSedeFiltro(e.target.value)}
              className="min-h-10 rounded-xl border border-zr-border bg-zr-surface/50 px-3 text-xs font-semibold text-zr-text"
            >
              <option value="">Todas las sedes</option>
              {sedes.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          )}
          {puedeEditar && (
            <button
              type="button"
              onClick={() =>
                setTramoEditando({
                  cohort_id: filas[0]?.id ?? '',
                  cohorte_nombre: filas[0]?.name,
                  program_id: filas[0]?.program_id,
                  start_date: sabadoDeCol(Math.max(0, Math.min(n - 1, hoyCol >= 0 ? hoyCol : 0))),
                })
              }
              className="min-h-10 rounded-xl bg-zr-blue px-3.5 text-xs font-bold text-white shadow-sm hover:bg-zr-blue/90"
            >
              + Programar módulo
            </button>
          )}
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-xs text-zr-text-muted">
          <input
            type="checkbox"
            checked={verTerminados}
            onChange={(e) => setVerTerminados(e.target.checked)}
            className="h-4 w-4 accent-zr-blue"
          />
          Ver cortes terminados
        </label>
      </div>

      <div className="zr-scroll overflow-x-auto rounded-2xl border border-zr-border bg-zr-bg/40">
        <div
          className="grid min-w-max text-xs"
          style={{ gridTemplateColumns: `176px repeat(${n}, ${meses >= 6 ? '32px' : ANCHO})` }}
        >
          {/* Encabezado: fechas de cada semana (sábado) */}
          <div className="sticky left-0 z-20 flex items-center justify-between border-b border-r border-zr-border bg-zr-bg px-2.5 py-2 font-bold text-zr-text-muted">
            <span>Corte</span>
            {puedeEditar && <span className="text-[10px] font-normal text-zr-blue-mid">Interactivo</span>}
          </div>
          {semanas.map((s, i) => {
            const sab = new Date(s)
            sab.setDate(s.getDate() + 5)
            return (
              <div
                key={i}
                className={`flex h-20 items-end justify-center border-b border-r border-zr-border pb-1.5 ${
                  i === hoyCol ? 'bg-zr-blue/30' : ''
                }`}
              >
                <span className="text-[10px] text-zr-text-muted [writing-mode:vertical-rl] rotate-180">
                  {sab.toLocaleDateString('es-VE', { day: '2-digit', month: '2-digit', year: '2-digit' })}
                </span>
              </div>
            )
          })}

          {filas.map((c) => {
            const tramosCorte = tramos.filter((t) => t.cohort_id === c.id)
            return (
              <div key={c.id} className="contents">
                <div className="sticky left-0 z-10 flex flex-col justify-center gap-0.5 border-b border-r border-zr-border bg-zr-bg px-2.5 py-1.5">
                  <Link
                    href={`/cohortes/${c.id}`}
                    className="truncate font-bold text-zr-text hover:text-zr-blue-mid hover:underline"
                  >
                    {c.name}
                  </Link>
                  <span className="truncate text-[10px] text-zr-text-muted">
                    {[c.programs?.tipo === 'curso' ? 'Curso corto' : null, c.sede, c.turno]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                  {puedeEditar && tramosCorte.length === 0 && c.status === 'activa' && (
                    <button
                      type="button"
                      disabled={procesandoId === c.id}
                      onClick={() => autoPlanificarCorte(c)}
                      className="mt-0.5 self-start rounded-md bg-zr-blue/20 px-1.5 py-0.5 text-[10px] font-bold text-zr-blue-mid hover:bg-zr-blue/30 disabled:opacity-50"
                    >
                      {procesandoId === c.id ? 'Creando…' : 'Auto-planificar'}
                    </button>
                  )}
                </div>

                <div className="relative border-b border-zr-border" style={{ gridColumn: `2 / span ${n}` }}>
                  {/* Celdas semanales de fondo (clic para agregar tramo o soltar al arrastrar) */}
                  <div
                    className="absolute inset-0 grid"
                    style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}
                  >
                    {semanas.map((_, i) => {
                      const esDrop = colHover?.cohortId === c.id && colHover.col === i
                      return (
                        <div
                          key={i}
                          title={
                            puedeEditar
                              ? `Clic para programar módulo en ${c.name} desde el ${sabadoDeCol(i)}`
                              : undefined
                          }
                          onClick={() => {
                            if (!puedeEditar) return
                            setTramoEditando({
                              cohort_id: c.id,
                              cohorte_nombre: c.name,
                              program_id: c.program_id,
                              start_date: sabadoDeCol(i),
                            })
                          }}
                          onDragOver={(e) => {
                            if (puedeEditar && arrastrando && arrastrando.tramo.cohort_id === c.id) {
                              e.preventDefault()
                              setColHover({ cohortId: c.id, col: i })
                            }
                          }}
                          onDragLeave={() =>
                            setColHover((actual) =>
                              actual?.cohortId === c.id && actual.col === i ? null : actual,
                            )
                          }
                          onDrop={(e) => {
                            e.preventDefault()
                            setColHover(null)
                            if (!arrastrando || arrastrando.tramo.cohort_id !== c.id) return
                            const delta = i - arrastrando.colOrigen
                            const idMover = arrastrando.tramo.id
                            setArrastrando(null)
                            if (delta !== 0) {
                              void ajusteRapido(idMover, 'mover', delta)
                            }
                          }}
                          className={`border-r border-zr-border/40 transition-colors ${
                            i === hoyCol ? 'bg-zr-blue/15' : ''
                          } ${esDrop ? 'bg-zr-blue/35' : puedeEditar ? 'cursor-cell hover:bg-white/[0.04]' : ''}`}
                        />
                      )
                    })}
                  </div>

                  {/* Barras de módulos */}
                  <div
                    className="pointer-events-none relative grid min-h-[42px] items-center gap-y-1 py-1.5"
                    style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}
                  >
                    {tramosCorte.map((t) => {
                      const colRealIni = colDe(t.start_date)
                      const colRealFin = colDe(t.end_date)
                      const a = Math.max(0, colRealIni)
                      const b = Math.min(n - 1, colRealFin)
                      if (b < 0 || a > n - 1) return null
                      const virtual = t.modalidad === 'virtual'
                      const prof = profes[`${c.id}|${t.module_id}`]
                      const texto = `${modulos[t.module_id] ?? 'Módulo'}${prof ? `: ${prof}` : ''}`
                      const ocupado = procesandoId === t.id

                      return (
                        <div
                          key={t.id}
                          draggable={puedeEditar && !ocupado}
                          onDragStart={(e) => {
                            e.dataTransfer.effectAllowed = 'move'
                            setArrastrando({ tramo: t, colOrigen: Math.max(0, colRealIni) })
                          }}
                          onDragEnd={() => {
                            setArrastrando(null)
                            setColHover(null)
                          }}
                          onClick={(e) => {
                            e.stopPropagation()
                            if (!puedeEditar) return
                            setTramoEditando({
                              id: t.id,
                              cohort_id: c.id,
                              cohorte_nombre: c.name,
                              program_id: c.program_id,
                              module_id: t.module_id,
                              start_date: t.start_date,
                              end_date: t.end_date,
                              modalidad: virtual ? 'virtual' : 'presencial',
                            })
                          }}
                          title={`${texto}${virtual ? ' (virtual)' : ''} · ${t.start_date} a ${t.end_date}${
                            puedeEditar ? ' · Clic para estirar, mover o picar vacaciones' : ''
                          }`}
                          className={`group pointer-events-auto relative mx-0.5 flex min-h-[28px] items-center justify-between gap-1 overflow-hidden rounded-lg px-2 py-1 text-[11px] font-semibold text-white shadow-xs transition-all ${
                            virtual ? 'border border-dashed border-white/75 opacity-85' : ''
                          } ${
                            puedeEditar
                              ? 'cursor-pointer hover:brightness-110 hover:ring-2 hover:ring-white/60'
                              : ''
                          } ${ocupado ? 'animate-pulse opacity-60' : ''}`}
                          style={{
                            gridColumn: `${a + 1} / ${b + 2}`,
                            gridRow: virtual ? 2 : 1,
                            background: colorModulo(t.module_id),
                          }}
                        >
                          <span className="truncate">
                            {virtual ? '◇ ' : ''}
                            {texto}
                          </span>

                          {/* Controles rápidos +/-1 semana en computadora */}
                          {puedeEditar && b - a >= 1 && (
                            <span
                              onClick={(e) => e.stopPropagation()}
                              className="hidden shrink-0 items-center gap-0.5 rounded bg-black/35 px-1 py-0.5 opacity-0 transition-opacity group-hover:opacity-100 md:inline-flex"
                            >
                              {colRealFin > colRealIni && (
                                <button
                                  type="button"
                                  disabled={ocupado}
                                  title="Acortar 1 semana (encadenado)"
                                  onClick={() => ajusteRapido(t.id, 'estirar', -1)}
                                  className="px-1 text-[10px] font-black leading-none text-white/90 hover:text-white"
                                >
                                  −
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={ocupado}
                                title="Estirar 1 semana (encadenado)"
                                onClick={() => ajusteRapido(t.id, 'estirar', 1)}
                                className="px-1 text-[10px] font-black leading-none text-white/90 hover:text-white"
                              >
                                +
                              </button>
                            </span>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      <p className="text-xs text-zr-text-muted">
        {puedeEditar
          ? 'Toca cualquier barra de módulo para estirar, mover, dividir por vacaciones o cambiar su profesor. En computadora también puedes arrastrar barras o tocar una semana vacía para agregar un módulo.'
          : 'Cada columna es una semana (fecha del sábado). La franja azul es esta semana. ◇ = módulo virtual en paralelo.'}
      </p>

      <EditorTramoModal
        tramo={tramoEditando}
        onClose={() => setTramoEditando(null)}
        onSaved={() => {
          void cargar()
        }}
      />
    </div>
  )
}
