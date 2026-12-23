'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { EditorTramoModal, type TramoEditable } from '@/components/calendario/EditorTramoModal'

/**
 * Calendario de módulos por cohorte (dentro de la ficha del corte y Configuración).
 * Permite auto-planificar todos los módulos del programa en 1 toque, ajustar
 * inicio/fin/sábados, estirar/encoger ±1 semana en cascada y abrir el editor
 * completo para dividir por vacaciones (picar/unir) o asignar profesor.
 */

interface Tramo {
  id: string
  moduleId: string
  inicio: string
  fin: string
  modalidad: 'presencial' | 'virtual'
}

interface Modulo { id: string; nombre: string; orden: number }
interface Cohorte { id: string; nombre: string; programId: string; moduloActual: string | null; startDate: string | null }

const CAMPO =
  'w-full rounded-lg border border-zr-border bg-zr-bg px-3 py-2 text-sm text-zr-text focus:border-zr-blue focus:outline-none'

function aFecha(iso: string): Date {
  return new Date(`${iso}T12:00:00`)
}

function aISO(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${dd}`
}

function contarSabados(inicio: string, fin: string): number {
  if (!inicio || !fin || fin < inicio) return 0
  let n = 0
  for (const d = aFecha(inicio); aISO(d) <= fin; d.setDate(d.getDate() + 1)) {
    if (d.getDay() === 6) n++
  }
  return n
}

function finPorSabados(inicio: string, n: number): string {
  const d = aFecha(inicio)
  while (d.getDay() !== 6) d.setDate(d.getDate() + 1)
  d.setDate(d.getDate() + (Math.max(1, n) - 1) * 7)
  return aISO(d)
}

function formatear(iso: string): string {
  return aFecha(iso).toLocaleDateString('es-VE', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

export function CalendarioModulos({ cohorteFija }: { cohorteFija?: string } = {}) {
  const [cohortes, setCohortes] = useState<Cohorte[]>([])
  const [cohorteId, setCohorteId] = useState('')
  const [modulos, setModulos] = useState<Modulo[]>([])
  const [tramos, setTramos] = useState<Tramo[]>([])
  const [error, setError] = useState<string | null>(null)
  const [guardandoId, setGuardandoId] = useState<string | null>(null)
  const [autoPlanificando, setAutoPlanificando] = useState(false)
  const [semanasAuto, setSemanasAuto] = useState('4')
  const [version, setVersion] = useState(0)
  const [nuevoModulo, setNuevoModulo] = useState('')
  const [nuevoInicio, setNuevoInicio] = useState('')
  const [nuevosSabados, setNuevosSabados] = useState('4')
  const [nuevoVirtual, setNuevoVirtual] = useState(false)
  const [tramoModal, setTramoModal] = useState<TramoEditable | null>(null)

  const cohorte = cohortes.find((c) => c.id === cohorteId)

  useEffect(() => {
    createClient()
      .from('cohorts')
      .select('id, name, program_id, current_module_id, start_date')
      .eq('status', 'activa')
      .order('name')
      .then(({ data }) => {
        const lista = (data ?? []).map((c) => ({
          id: c.id,
          nombre: c.name,
          programId: c.program_id,
          moduloActual: c.current_module_id,
          startDate: c.start_date,
        }))
        setCohortes(lista)
        setCohorteId((actual) => cohorteFija || actual || lista.find((c) => c.nombre === 'PTMA-2026-II')?.id || lista[0]?.id || '')
      })
  }, [version, cohorteFija])

  useEffect(() => {
    if (!cohorte) return
    const supabase = createClient()
    Promise.all([
      supabase.from('modules').select('id, name, order_index').eq('program_id', cohorte.programId).order('order_index'),
      supabase.from('cohort_module_calendar').select('id, module_id, start_date, end_date, modalidad' as 'id, module_id, start_date, end_date').eq('cohort_id', cohorte.id).order('start_date'),
    ]).then(([{ data: mods }, { data: cal }]) => {
      setModulos((mods ?? []).map((m) => ({ id: m.id, nombre: m.name, orden: m.order_index })))
      setTramos((cal ?? []).map((t) => ({
        id: t.id,
        moduleId: t.module_id,
        inicio: t.start_date,
        fin: t.end_date,
        modalidad: ((t as unknown as { modalidad?: string }).modalidad === 'virtual' ? 'virtual' : 'presencial'),
      })))
    })
  }, [cohorte?.id, cohorte?.programId, version]) // eslint-disable-line react-hooks/exhaustive-deps

  const nombreModulo = (id: string) => {
    const m = modulos.find((x) => x.id === id)
    return m ? `Módulo ${m.orden} · ${m.nombre}` : '—'
  }

  async function guardar(t: Tramo, cambios: Partial<Pick<Tramo, 'inicio' | 'fin'>>) {
    const nuevo = { ...t, ...cambios }
    if (!nuevo.inicio || !nuevo.fin) return
    if (nuevo.fin < nuevo.inicio) {
      setError('La fecha de fin no puede ser anterior a la de inicio.')
      setVersion((v) => v + 1)
      return
    }
    setGuardandoId(t.id)
    setError(null)
    const { error: fallo } = await createClient()
      .from('cohort_module_calendar')
      .update({ start_date: nuevo.inicio, end_date: nuevo.fin })
      .eq('id', t.id)
    setGuardandoId(null)
    if (fallo) setError(fallo.message)
    setVersion((v) => v + 1)
  }

  async function cambiarModalidad(t: Tramo) {
    setGuardandoId(t.id)
    setError(null)
    const { error: fallo } = await createClient()
      .from('cohort_module_calendar')
      .update({ modalidad: t.modalidad === 'virtual' ? 'presencial' : 'virtual' } as never)
      .eq('id', t.id)
    setGuardandoId(null)
    if (fallo) setError(fallo.message)
    setVersion((v) => v + 1)
  }

  async function ajustarEncadenado(t: Tramo, accion: 'estirar' | 'mover', delta: number) {
    setGuardandoId(t.id)
    setError(null)
    const { error: fallo } = await createClient().rpc('fn_editar_tramo_calendario', {
      p_tramo_id: t.id,
      p_accion: accion,
      p_semanas_delta: delta,
      p_encadenar: true,
    })
    setGuardandoId(null)
    if (fallo) setError(fallo.message)
    setVersion((v) => v + 1)
  }

  async function autoPlanificar(reemplazar: boolean) {
    if (!cohorte) return
    if (reemplazar && !confirm('¿Rehacer el calendario completo encadenando todos los módulos del programa desde la fecha de inicio?')) return
    setAutoPlanificando(true)
    setError(null)
    const baseFecha = cohorte.startDate || aISO(new Date())
    const { error: fallo } = await createClient().rpc('fn_autoplanificar_cohorte', {
      p_cohort_id: cohorte.id,
      p_fecha_inicio: baseFecha,
      p_semanas_por_modulo: Math.max(1, Number(semanasAuto) || 4),
      p_reemplazar: reemplazar,
    })
    setAutoPlanificando(false)
    if (fallo) setError(fallo.message)
    setVersion((v) => v + 1)
  }

  async function borrar(t: Tramo) {
    if (!confirm(`¿Quitar este tramo de "${nombreModulo(t.moduleId)}" del calendario?`)) return
    const { error: fallo } = await createClient().from('cohort_module_calendar').delete().eq('id', t.id)
    if (fallo) setError(fallo.message)
    setVersion((v) => v + 1)
  }

  async function agregar() {
    if (!cohorte || !nuevoModulo || !nuevoInicio) {
      setError('Elige el módulo y la fecha de inicio.')
      return
    }
    setError(null)
    const fin = finPorSabados(nuevoInicio, Number(nuevosSabados) || 1)
    const { error: fallo } = await createClient()
      .from('cohort_module_calendar')
      .insert({ cohort_id: cohorte.id, module_id: nuevoModulo, start_date: nuevoInicio, end_date: fin, modalidad: nuevoVirtual ? 'virtual' : 'presencial' } as never)
    if (fallo) { setError(fallo.message); return }
    setNuevoModulo('')
    setNuevoInicio('')
    setNuevoVirtual(false)
    setVersion((v) => v + 1)
  }

  const actual = cohorte?.moduloActual ? nombreModulo(cohorte.moduloActual) : null
  const repetidos = new Set(
    tramos.map((t) => t.moduleId).filter((id, i, a) => a.indexOf(id) !== i),
  )
  const modulosProgramados = new Set(tramos.map((t) => t.moduleId))
  const faltanModulos = modulos.length > 0 && modulos.some((m) => !modulosProgramados.has(m.id))

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-zr-text-muted">
          El módulo cambia solo según estas fechas. Puedes estirar en cascada o dividir un módulo por vacaciones.
        </p>
        {cohorte && (faltanModulos || tramos.length === 0) && (
          <div className="flex shrink-0 items-center gap-2">
            <select
              value={semanasAuto}
              onChange={(e) => setSemanasAuto(e.target.value)}
              aria-label="Semanas por módulo"
              className="min-h-10 rounded-xl border border-zr-border bg-zr-bg px-2.5 text-xs font-semibold text-zr-text"
            >
              <option value="2">2 sem / mód</option>
              <option value="3">3 sem / mód</option>
              <option value="4">4 sem / mód</option>
              <option value="5">5 sem / mód</option>
              <option value="6">6 sem / mód</option>
            </select>
            <button
              type="button"
              disabled={autoPlanificando}
              onClick={() => void autoPlanificar(false)}
              className="min-h-10 rounded-xl bg-zr-blue px-3.5 text-xs font-bold text-white shadow-sm hover:bg-zr-blue/90 disabled:opacity-50"
            >
              {autoPlanificando ? 'Generando…' : 'Auto-planificar faltantes'}
            </button>
          </div>
        )}
      </div>

      <div className={cohorteFija ? 'hidden' : ''}>
        <label className="mb-1.5 block text-xs font-semibold uppercase text-zr-text-muted">Cohorte</label>
        <select value={cohorteId} onChange={(e) => setCohorteId(e.target.value)} className={CAMPO}>
          {cohortes.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select>
        {actual && (
          <p className="mt-2 text-xs font-semibold text-zr-blue-mid">Ahora cursa: {actual}</p>
        )}
      </div>

      {error && (
        <p className="rounded-lg border border-zr-error/30 bg-zr-error/12 px-4 py-3 text-sm font-medium text-zr-error">
          {error}
        </p>
      )}

      {tramos.length === 0 ? (
        <p className="rounded-lg border border-zr-border bg-zr-surface px-4 py-3 text-sm text-zr-text-muted">
          Sin calendario todavía: usa <strong>Auto-planificar</strong> arriba para encadenar todos los módulos o agrega un tramo abajo.
        </p>
      ) : (
        <div className="space-y-2.5">
          {tramos.map((t) => {
            const hoy = aISO(new Date())
            const vigente = t.inicio <= hoy && hoy <= t.fin
            const cantSab = contarSabados(t.inicio, t.fin)
            return (
              <div key={t.id} className={`zr-card space-y-3 p-4 ${vigente ? 'border-zr-blue/60' : ''}`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-zr-text">{nombreModulo(t.moduleId)}</p>
                    <p className="text-xs text-zr-text-muted">
                      {formatear(t.inicio)} → {formatear(t.fin)} · {cantSab} sáb.
                      {repetidos.has(t.moduleId) ? ' · dividido en tramos' : ''}
                      {vigente ? ' · en curso' : ''}
                    </p>
                    {t.modalidad === 'virtual' && (
                      <p className="mt-1 text-[11px] font-bold uppercase tracking-wide text-zr-blue-mid">
                        Virtual · en paralelo, sin clase el sábado
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={guardandoId === t.id || cantSab <= 1}
                      onClick={() => void ajustarEncadenado(t, 'estirar', -1)}
                      title="Restar 1 semana y correr siguientes"
                      className="min-h-8 rounded-lg border border-zr-border bg-zr-bg px-2.5 text-xs font-bold text-zr-text hover:bg-white/5 disabled:opacity-35"
                    >
                      −1 sem
                    </button>
                    <button
                      type="button"
                      disabled={guardandoId === t.id}
                      onClick={() => void ajustarEncadenado(t, 'estirar', 1)}
                      title="Sumar 1 semana y correr siguientes"
                      className="min-h-8 rounded-lg border border-zr-blue/40 bg-zr-blue/15 px-2.5 text-xs font-bold text-white hover:bg-zr-blue/25 disabled:opacity-35"
                    >
                      +1 sem
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setTramoModal({
                          id: t.id,
                          cohort_id: cohorte?.id ?? cohorteId,
                          cohorte_nombre: cohorte?.nombre,
                          program_id: cohorte?.programId,
                          module_id: t.moduleId,
                          start_date: t.inicio,
                          end_date: t.fin,
                          modalidad: t.modalidad,
                        })
                      }
                      className="min-h-8 rounded-lg border border-zr-border bg-zr-surface px-2.5 text-xs font-bold text-zr-blue-mid hover:bg-white/5"
                    >
                      Picar / Mover
                    </button>
                    <button
                      type="button"
                      onClick={() => void cambiarModalidad(t)}
                      disabled={guardandoId === t.id}
                      className="min-h-8 px-2 text-xs font-bold text-zr-text-muted hover:text-zr-text"
                    >
                      {t.modalidad === 'virtual' ? 'Presencial' : 'Virtual'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void borrar(t)}
                      className="min-h-8 px-1.5 text-xs font-bold text-zr-error"
                    >
                      Quitar
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.08em] text-zr-text-muted">Inicio</label>
                    <input
                      type="date" defaultValue={t.inicio} key={`i-${t.id}-${t.inicio}`}
                      disabled={guardandoId === t.id}
                      onBlur={(e) => e.target.value !== t.inicio && guardar(t, { inicio: e.target.value })}
                      className={CAMPO}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.08em] text-zr-text-muted">Sábados</label>
                    <input
                      type="number" min={1} max={30} inputMode="numeric"
                      defaultValue={cantSab} key={`s-${t.id}-${t.inicio}-${t.fin}`}
                      disabled={guardandoId === t.id}
                      onBlur={(e) => {
                        const n = Number(e.target.value)
                        if (n >= 1 && n !== cantSab) guardar(t, { fin: finPorSabados(t.inicio, n) })
                      }}
                      className={`${CAMPO} text-center`}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.08em] text-zr-text-muted">Fin</label>
                    <input
                      type="date" defaultValue={t.fin} key={`f-${t.id}-${t.fin}`}
                      disabled={guardandoId === t.id}
                      onBlur={(e) => e.target.value !== t.fin && guardar(t, { fin: e.target.value })}
                      className={CAMPO}
                    />
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <div className="zr-card space-y-3 p-4">
        <p className="text-xs font-bold uppercase tracking-wide text-zr-text-muted">Agregar tramo manual</p>
        <select value={nuevoModulo} onChange={(e) => setNuevoModulo(e.target.value)} className={CAMPO}>
          <option value="">Elige el módulo…</option>
          {modulos.map((m) => <option key={m.id} value={m.id}>Módulo {m.orden} · {m.nombre}</option>)}
        </select>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.08em] text-zr-text-muted">Inicio (sábado)</label>
            <input type="date" value={nuevoInicio} onChange={(e) => setNuevoInicio(e.target.value)} className={CAMPO} />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.08em] text-zr-text-muted">Cantidad de sábados</label>
            <input
              type="number" min={1} max={30} inputMode="numeric" value={nuevosSabados}
              onChange={(e) => setNuevosSabados(e.target.value)} className={`${CAMPO} text-center`}
            />
          </div>
        </div>
        <label className="flex items-start gap-2 text-sm text-zr-text">
          <input type="checkbox" checked={nuevoVirtual} onChange={(e) => setNuevoVirtual(e.target.checked)} className="mt-1" />
          <span>
            Virtual, en paralelo
            <span className="block text-xs text-zr-text-muted">
              Por la app, junto al presencial (p. ej. Inglés). No cambia el sábado.
            </span>
          </span>
        </label>
        <button onClick={agregar} className="min-h-11 w-full rounded-lg bg-zr-blue text-sm font-bold text-white">
          Agregar al calendario
        </button>
      </div>

      <EditorTramoModal
        tramo={tramoModal}
        onClose={() => setTramoModal(null)}
        onSaved={() => setVersion((v) => v + 1)}
      />
    </div>
  )
}
