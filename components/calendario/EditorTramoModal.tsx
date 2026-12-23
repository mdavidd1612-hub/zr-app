'use client'

import { useEffect, useMemo, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { ToggleSwitch } from '@/components/ui/ToggleSwitch'
import { IconoCalendario, IconoCerrar, IconoCheck } from '@/components/ui/Iconos'

export interface TramoEditable {
  id?: string
  cohort_id: string
  cohorte_nombre?: string
  program_id?: string
  module_id?: string
  start_date: string
  end_date?: string
  modalidad?: 'presencial' | 'virtual'
}

interface Props {
  tramo: TramoEditable | null
  onClose: () => void
  onSaved: () => void
}

const CAMPO =
  'min-h-11 w-full rounded-xl border border-zr-border bg-zr-bg px-3 py-2 text-sm text-zr-text focus:border-zr-blue focus:outline-none'

function aFecha(iso: string): Date {
  return new Date(`${iso}T12:00:00`)
}

function aISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function proximoSabado(iso: string): string {
  const d = aFecha(iso)
  while (d.getDay() !== 6) d.setDate(d.getDate() + 1)
  return aISO(d)
}

function finPorSabados(inicio: string, n: number): string {
  const d = aFecha(proximoSabado(inicio))
  d.setDate(d.getDate() + (Math.max(1, n) - 1) * 7)
  return aISO(d)
}

function listarSabados(inicio: string, fin: string): string[] {
  if (!inicio || !fin || fin < inicio) return []
  const out: string[] = []
  for (const d = aFecha(inicio); aISO(d) <= fin; d.setDate(d.getDate() + 1)) {
    if (d.getDay() === 6) out.push(aISO(d))
  }
  return out
}

function formatearCorto(iso: string): string {
  if (!iso) return '—'
  return aFecha(iso).toLocaleDateString('es-VE', { day: '2-digit', month: 'short', year: 'numeric' })
}

type PestañaEdicion = 'tiempos' | 'picar' | 'asignacion'

export function EditorTramoModal({ tramo, onClose, onSaved }: Props) {
  const esNuevo = !tramo?.id

  const [cortes, setCortes] = useState<{ id: string; name: string; program_id: string }[]>([])
  const [cohortId, setCohortId] = useState(tramo?.cohort_id ?? '')
  const [modulos, setModulos] = useState<{ id: string; name: string; order_index: number }[]>([])
  const [profesores, setProfesores] = useState<{ id: string; full_name: string }[]>([])

  const [moduleId, setModuleId] = useState(tramo?.module_id ?? '')
  const [inicio, setInicio] = useState(tramo?.start_date ? proximoSabado(tramo.start_date) : '')
  const [fin, setFin] = useState(tramo?.end_date ?? '')
  const [sabadosNuevos, setSabadosNuevos] = useState('4')
  const [modalidad, setModalidad] = useState<'presencial' | 'virtual'>(tramo?.modalidad ?? 'presencial')
  const [profesorId, setProfesorId] = useState('')
  const [profesorOriginal, setProfesorOriginal] = useState('')

  const [pestaña, setPestaña] = useState<PestañaEdicion>('tiempos')
  const [encadenar, setEncadenar] = useState(true)
  const [fechaCorte, setFechaCorte] = useState('')
  const [semanasPausa, setSemanasPausa] = useState(2)
  const [tieneOtroTramo, setTieneOtroTramo] = useState(false)

  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)

  // Sincronizar estado cuando cambia el tramo abierto
  useEffect(() => {
    if (!tramo) return
    setCohortId(tramo.cohort_id ?? '')
    setModuleId(tramo.module_id ?? '')
    const ini = tramo.start_date ? (tramo.id ? tramo.start_date : proximoSabado(tramo.start_date)) : aISO(new Date())
    setInicio(ini)
    setFin(tramo.end_date ?? finPorSabados(ini, 4))
    setSabadosNuevos('4')
    setModalidad(tramo.modalidad ?? 'presencial')
    setPestaña('tiempos')
    setEncadenar(true)
    setError(null)
    setAviso(null)
  }, [tramo])

  // Cargar lista de cortes activos y profesores (incluyendo multi-rol profesor)
  useEffect(() => {
    if (!tramo) return
    const supabase = createClient()
    void (async () => {
      const [{ data: cs }, { data: profDirectos }, { data: rolesProf }] = await Promise.all([
        supabase.from('cohorts').select('id, name, program_id').eq('status', 'activa').order('name'),
        supabase.from('profiles').select('id, full_name').eq('role', 'profesor').order('full_name'),
        supabase.from('profile_roles').select('profile_id').eq('role', 'profesor'),
      ])
      setCortes((cs ?? []) as { id: string; name: string; program_id: string }[])
      if (!tramo.cohort_id && cs && cs.length > 0) {
        setCohortId(cs[0].id)
      }

      const extraIds = ((rolesProf ?? []) as { profile_id: string }[])
        .map((r) => r.profile_id)
        .filter((id) => !(profDirectos ?? []).some((p) => p.id === id))
      let extras: { id: string; full_name: string }[] = []
      if (extraIds.length > 0) {
        const { data: ex } = await supabase.from('profiles').select('id, full_name').in('id', extraIds)
        extras = (ex ?? []) as { id: string; full_name: string }[]
      }
      const todosProfs = [...((profDirectos ?? []) as { id: string; full_name: string }[]), ...extras]
        .sort((a, b) => (a.full_name ?? '').localeCompare(b.full_name ?? ''))
      setProfesores(todosProfs)
    })()
  }, [tramo])

  // Cargar módulos del programa del corte seleccionado
  useEffect(() => {
    if (!tramo || !cohortId) return
    const supabase = createClient()
    void (async () => {
      const corteActual = cortes.find((c) => c.id === cohortId)
      let progId = tramo.program_id ?? corteActual?.program_id
      if (!progId) {
        const { data: c } = await supabase.from('cohorts').select('program_id').eq('id', cohortId).maybeSingle()
        progId = c?.program_id
      }
      if (!progId) return
      const { data: mods } = await supabase
        .from('modules')
        .select('id, name, order_index')
        .eq('program_id', progId)
        .order('order_index')
      const lista = (mods ?? []) as { id: string; name: string; order_index: number }[]
      setModulos(lista)
      if (!moduleId && lista.length > 0) {
        setModuleId(lista[0].id)
      }
    })()
  }, [tramo, cohortId, cortes]) // eslint-disable-line react-hooks/exhaustive-deps

  // Cargar profesor asignado a (cohortId, moduleId) y si existen varios tramos del mismo módulo
  useEffect(() => {
    if (!tramo || !cohortId || !moduleId) return
    const supabase = createClient()
    void (async () => {
      const [{ data: asig }, { data: tramosMod }] = await Promise.all([
        supabase
          .from('teacher_module_assignments')
          .select('teacher_id')
          .eq('cohort_id', cohortId)
          .eq('module_id', moduleId)
          .limit(1)
          .maybeSingle(),
        supabase
          .from('cohort_module_calendar')
          .select('id, start_date')
          .eq('cohort_id', cohortId)
          .eq('module_id', moduleId)
          .order('start_date'),
      ])
      const tid = asig?.teacher_id ?? ''
      setProfesorId(tid)
      setProfesorOriginal(tid)
      setTieneOtroTramo(((tramosMod ?? []) as { id: string }[]).length > 1)
    })()
  }, [tramo, cohortId, moduleId])

  const sabadosTramo = useMemo(() => listarSabados(inicio, fin), [inicio, fin])
  // Para picar un tramo hacen falta al menos 2 sábados; el corte debe ser después del primer sábado
  const sabadosParaPicar = useMemo(() => sabadosTramo.slice(1), [sabadosTramo])

  useEffect(() => {
    if (sabadosParaPicar.length > 0 && !sabadosParaPicar.includes(fechaCorte)) {
      setFechaCorte(sabadosParaPicar[Math.floor(sabadosParaPicar.length / 2)] ?? sabadosParaPicar[0])
    }
  }, [sabadosParaPicar, fechaCorte])

  if (!tramo) return null

  const corteNombre =
    tramo.cohorte_nombre || cortes.find((c) => c.id === cohortId)?.name || 'Corte seleccionado'
  const modActual = modulos.find((m) => m.id === moduleId)

  async function guardarProfesorSiCambio(cId: string, mId: string) {
    if (!cId || !mId || profesorId === profesorOriginal) return
    const supabase = createClient()
    await supabase.from('teacher_module_assignments').delete().eq('cohort_id', cId).eq('module_id', mId)
    if (profesorId) {
      const { data: { user } } = await supabase.auth.getUser()
      await supabase.from('teacher_module_assignments').insert({
        cohort_id: cId,
        module_id: mId,
        teacher_id: profesorId,
        assigned_by: user?.id ?? null,
      })
    }
    setProfesorOriginal(profesorId)
  }

  async function crearNuevoTramo() {
    if (!cohortId || !moduleId || !inicio) {
      setError('Selecciona el corte, el módulo y la fecha de inicio.')
      return
    }
    setCargando(true)
    setError(null)
    const supabase = createClient()
    const finCalculado = finPorSabados(inicio, Number(sabadosNuevos) || 4)
    const { error: err } = await supabase.from('cohort_module_calendar').insert({
      cohort_id: cohortId,
      module_id: moduleId,
      start_date: inicio,
      end_date: finCalculado,
      modalidad,
    } as never)
    if (err) {
      setCargando(false)
      setError(err.message)
      return
    }
    await guardarProfesorSiCambio(cohortId, moduleId)
    setCargando(false)
    onSaved()
    onClose()
  }

  async function ejecutarAccionTramo(
    accion: 'estirar' | 'mover' | 'picar' | 'unir',
    deltaSemanas = 0,
  ) {
    if (!tramo?.id) return
    setCargando(true)
    setError(null)
    setAviso(null)
    const supabase = createClient()
    const { data, error: err } = await supabase.rpc('fn_editar_tramo_calendario', {
      p_tramo_id: tramo.id,
      p_accion: accion,
      p_semanas_delta: deltaSemanas,
      p_fecha_corte: accion === 'picar' ? fechaCorte : null,
      p_semanas_pausa: accion === 'picar' ? semanasPausa : 1,
      p_encadenar: encadenar,
    })
    setCargando(false)
    if (err) {
      setError(err.message)
      return
    }
    const res = data as { start_date?: string; end_date?: string } | null
    if (accion === 'picar' || accion === 'unir') {
      onSaved()
      onClose()
      return
    }
    if (res?.start_date) setInicio(res.start_date)
    if (res?.end_date) setFin(res.end_date)
    setAviso(
      accion === 'estirar'
        ? `Duración actualizada (${deltaSemanas > 0 ? `+${deltaSemanas}` : deltaSemanas} sem.)${encadenar ? ' y módulos siguientes encadenados.' : '.'}`
        : `Tramo movido (${deltaSemanas > 0 ? `+${deltaSemanas}` : deltaSemanas} sem.)${encadenar ? ' con los siguientes.' : '.'}`,
    )
    onSaved()
  }

  async function guardarFechasManuales() {
    if (!tramo?.id) return
    if (!inicio || !fin || fin < inicio) {
      setError('La fecha final debe ser igual o posterior a la fecha de inicio.')
      return
    }
    setCargando(true)
    setError(null)
    const supabase = createClient()
    const { error: err } = await supabase
      .from('cohort_module_calendar')
      .update({
        module_id: moduleId,
        start_date: inicio,
        end_date: fin,
        modalidad,
      } as never)
      .eq('id', tramo.id)
    if (err) {
      setCargando(false)
      setError(err.message)
      return
    }
    await guardarProfesorSiCambio(cohortId, moduleId)
    setCargando(false)
    onSaved()
    onClose()
  }

  async function eliminarTramo() {
    if (!tramo?.id) return
    if (!confirm('¿Quitar este tramo del calendario? Las clases futuras de este bloque dejarán de mostrarse.')) return
    setCargando(true)
    setError(null)
    const { error: err } = await createClient()
      .from('cohort_module_calendar')
      .delete()
      .eq('id', tramo.id)
    setCargando(false)
    if (err) {
      setError(err.message)
      return
    }
    onSaved()
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-[85] flex items-end justify-center bg-black/70 backdrop-blur-xs sm:items-center sm:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92dvh] w-full max-w-lg space-y-4 overflow-y-auto rounded-t-3xl border border-zr-border bg-zr-surface p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl sm:p-6"
      >
        {/* Cabecera */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="zr-eyebrow flex items-center gap-1.5">
              <IconoCalendario size={14} />
              {esNuevo ? 'Programar módulo en calendario' : `Editor de tramo · ${corteNombre}`}
            </p>
            <h3 className="mt-1 truncate text-lg font-bold text-zr-text">
              {esNuevo
                ? 'Nuevo bloque de clases'
                : modActual
                  ? `${modActual.order_index}. ${modActual.name}`
                  : 'Configurar tiempos del módulo'}
            </h3>
            {!esNuevo && (
              <p className="mt-0.5 text-xs text-zr-text-muted">
                {formatearCorto(inicio)} → {formatearCorto(fin)} ·{' '}
                <span className="font-semibold text-zr-blue-mid">
                  {sabadosTramo.length} {sabadosTramo.length === 1 ? 'semana' : 'semanas'}
                </span>
                {modalidad === 'virtual' ? ' · Virtual en paralelo' : ' · Presencial'}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-zr-border text-zr-text hover:bg-white/5"
          >
            <IconoCerrar size={18} />
          </button>
        </div>

        {error && (
          <p className="rounded-xl border border-zr-error/40 bg-zr-error/12 px-3.5 py-2.5 text-xs font-semibold text-zr-error">
            {error}
          </p>
        )}
        {aviso && (
          <p className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/12 px-3.5 py-2.5 text-xs font-semibold text-emerald-300">
            <IconoCheck size={16} />
            <span>{aviso}</span>
          </p>
        )}

        {esNuevo ? (
          /* ===================== MODO CREAR NUEVO TRAMO ===================== */
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-zr-text-muted">
                  Corte / Grupo
                </label>
                <select
                  value={cohortId}
                  onChange={(e) => {
                    setCohortId(e.target.value)
                    setModuleId('')
                  }}
                  disabled={Boolean(tramo.cohort_id)}
                  className={CAMPO}
                >
                  {cortes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-zr-text-muted">
                  Modalidad
                </label>
                <ToggleSwitch
                  opciones={[
                    { id: 'presencial', label: 'Presencial' },
                    { id: 'virtual', label: 'Virtual' },
                  ]}
                  valor={modalidad}
                  onChange={setModalidad}
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-zr-text-muted">
                Módulo a programar
              </label>
              <select
                value={moduleId}
                onChange={(e) => setModuleId(e.target.value)}
                className={CAMPO}
              >
                {modulos.map((m) => (
                  <option key={m.id} value={m.id}>
                    Módulo {m.order_index} · {m.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-zr-text-muted">
                  Sábado de inicio
                </label>
                <input
                  type="date"
                  value={inicio}
                  onChange={(e) => setInicio(e.target.value)}
                  className={CAMPO}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-zr-text-muted">
                  Duración (semanas)
                </label>
                <input
                  type="number"
                  min={1}
                  max={32}
                  value={sabadosNuevos}
                  onChange={(e) => setSabadosNuevos(e.target.value)}
                  className={`${CAMPO} text-center font-bold`}
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-zr-text-muted">
                Profesor del módulo (opcional)
              </label>
              <select
                value={profesorId}
                onChange={(e) => setProfesorId(e.target.value)}
                className={CAMPO}
              >
                <option value="">Asignar más adelante…</option>
                {profesores.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.full_name}
                  </option>
                ))}
              </select>
            </div>

            {inicio && (
              <p className="rounded-xl border border-zr-border bg-zr-bg/60 px-3.5 py-2.5 text-xs text-zr-text-muted">
                Terminará el{' '}
                <strong className="text-zr-text">
                  {formatearCorto(finPorSabados(inicio, Number(sabadosNuevos) || 4))}
                </strong>{' '}
                ({modalidad === 'virtual' ? 'en paralelo sin ocupar salón' : 'generando clases presenciales según el horario del corte'}).
              </p>
            )}

            <button
              type="button"
              onClick={crearNuevoTramo}
              disabled={cargando}
              className="min-h-12 w-full rounded-xl bg-zr-blue text-sm font-bold text-white shadow-lg shadow-zr-blue/25 disabled:opacity-50"
            >
              {cargando ? 'Programando…' : 'Agregar módulo al calendario'}
            </button>
          </div>
        ) : (
          /* ===================== MODO EDITAR TRAMO EXISTENTE ===================== */
          <div className="space-y-4">
            <ToggleSwitch
              opciones={[
                { id: 'tiempos', label: 'Estirar / Mover' },
                { id: 'picar', label: 'Picar / Vacaciones' },
                { id: 'asignacion', label: 'Profesor y fechas' },
              ]}
              valor={pestaña}
              onChange={setPestaña}
            />

            {pestaña === 'tiempos' && (
              <div className="space-y-4">
                <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-zr-border bg-zr-bg/60 p-3 text-xs text-zr-text">
                  <input
                    type="checkbox"
                    checked={encadenar}
                    onChange={(e) => setEncadenar(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-zr-blue"
                  />
                  <span>
                    <strong className="block text-sm">Encadenar módulos siguientes</strong>
                    <span className="text-zr-text-muted">
                      Si estiras o mueves este módulo, todos los módulos posteriores de la misma modalidad se corren automáticamente sin pisarse.
                    </span>
                  </span>
                </label>

                <div className="rounded-2xl border border-zr-border bg-zr-bg/40 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold uppercase tracking-wide text-zr-text-muted">
                      Estirar o encoger duración
                    </p>
                    <span className="rounded-full bg-zr-blue/15 px-2.5 py-0.5 text-xs font-bold text-zr-blue-mid">
                      {sabadosTramo.length} sáb.
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      { d: -2, txt: '-2 sem' },
                      { d: -1, txt: '-1 sem' },
                      { d: 1, txt: '+1 sem' },
                      { d: 2, txt: '+2 sem' },
                    ].map((b) => (
                      <button
                        key={b.d}
                        type="button"
                        disabled={cargando || (b.d < 0 && sabadosTramo.length + b.d < 1)}
                        onClick={() => ejecutarAccionTramo('estirar', b.d)}
                        className={`min-h-11 rounded-xl border text-xs font-bold transition-all disabled:opacity-35 ${
                          b.d > 0
                            ? 'border-zr-blue/50 bg-zr-blue/15 text-white hover:bg-zr-blue/25'
                            : 'border-zr-border bg-zr-surface text-zr-text hover:bg-white/5'
                        }`}
                      >
                        {b.txt}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-zr-border bg-zr-bg/40 p-3.5 space-y-2.5">
                  <p className="text-xs font-bold uppercase tracking-wide text-zr-text-muted">
                    Mover bloque completo en el calendario
                  </p>
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      { d: -2, txt: '« 2 sem' },
                      { d: -1, txt: '‹ 1 sem' },
                      { d: 1, txt: '1 sem ›' },
                      { d: 2, txt: '2 sem »' },
                    ].map((b) => (
                      <button
                        key={b.d}
                        type="button"
                        disabled={cargando}
                        onClick={() => ejecutarAccionTramo('mover', b.d)}
                        className="min-h-11 rounded-xl border border-zr-border bg-zr-surface text-xs font-bold text-zr-text hover:border-zr-blue/50 hover:bg-white/5 disabled:opacity-40"
                      >
                        {b.txt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {pestaña === 'picar' && (
              <div className="space-y-4">
                <p className="text-xs text-zr-text-muted">
                  Divide este módulo en dos partes dejando semanas libres en el medio (ideal para vacaciones de diciembre, Semana Santa o feriados), conservando la cantidad total de clases.
                </p>

                {sabadosParaPicar.length === 0 ? (
                  <p className="rounded-xl border border-zr-warning/30 bg-zr-warning/10 p-3.5 text-xs text-zr-warning">
                    Este tramo dura solo 1 semana, por lo que no se puede dividir en dos. Si quieres correrlo por un feriado, usa la pestaña <strong>Estirar / Mover</strong>.
                  </p>
                ) : (
                  <div className="space-y-3 rounded-2xl border border-zr-border bg-zr-bg/40 p-4">
                    <div>
                      <label className="mb-1 block text-xs font-semibold uppercase text-zr-text-muted">
                        ¿A partir de qué sábado empieza la pausa?
                      </label>
                      <select
                        value={fechaCorte}
                        onChange={(e) => setFechaCorte(e.target.value)}
                        className={CAMPO}
                      >
                        {sabadosParaPicar.map((sab, idx) => (
                          <option key={sab} value={sab}>
                            Desde el sábado {formatearCorto(sab)} (deja {idx + 1}{' '}
                            {idx + 1 === 1 ? 'clase' : 'clases'} antes de la pausa)
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold uppercase text-zr-text-muted">
                        Semanas de vacaciones / pausa
                      </label>
                      <div className="grid grid-cols-5 gap-1.5">
                        {[1, 2, 3, 4, 6].map((sem) => (
                          <button
                            key={sem}
                            type="button"
                            onClick={() => setSemanasPausa(sem)}
                            className={`min-h-11 rounded-xl border text-xs font-bold ${
                              semanasPausa === sem
                                ? 'border-zr-blue bg-zr-blue text-white'
                                : 'border-zr-border bg-zr-surface text-zr-text'
                            }`}
                          >
                            {sem} sem
                          </button>
                        ))}
                      </div>
                    </div>

                    <label className="flex items-center gap-2 text-xs text-zr-text">
                      <input
                        type="checkbox"
                        checked={encadenar}
                        onChange={(e) => setEncadenar(e.target.checked)}
                        className="h-4 w-4 accent-zr-blue"
                      />
                      Empujar también los módulos posteriores ({semanasPausa} sem.)
                    </label>

                    <button
                      type="button"
                      disabled={cargando || !fechaCorte}
                      onClick={() => ejecutarAccionTramo('picar', 0)}
                      className="min-h-12 w-full rounded-xl bg-zr-blue text-sm font-bold text-white shadow-md shadow-zr-blue/20 disabled:opacity-50"
                    >
                      {cargando ? 'Dividiendo tramo…' : `Dividir módulo e insertar ${semanasPausa} sem. de pausa`}
                    </button>
                  </div>
                )}

                {tieneOtroTramo && (
                  <div className="rounded-2xl border border-zr-border bg-zr-bg/40 p-4 space-y-2.5">
                    <p className="text-xs font-bold text-zr-text">
                      Este módulo está dividido en varios tramos
                    </p>
                    <p className="text-xs text-zr-text-muted">
                      Puedes volver a unir este tramo con la segunda parte para eliminar la pausa intermedia.
                    </p>
                    <button
                      type="button"
                      disabled={cargando}
                      onClick={() => ejecutarAccionTramo('unir', 0)}
                      className="min-h-11 w-full rounded-xl border border-zr-blue/50 bg-zr-blue/15 text-xs font-bold text-white hover:bg-zr-blue/25"
                    >
                      Unir con el siguiente tramo de este módulo
                    </button>
                  </div>
                )}
              </div>
            )}

            {pestaña === 'asignacion' && (
              <div className="space-y-3.5">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-zr-text-muted">
                    Profesor asignado a este módulo
                  </label>
                  <select
                    value={profesorId}
                    onChange={(e) => setProfesorId(e.target.value)}
                    className={CAMPO}
                  >
                    <option value="">Sin profesor asignado</option>
                    {profesores.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.full_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-zr-text-muted">
                    Modalidad del tramo
                  </label>
                  <ToggleSwitch
                    opciones={[
                      { id: 'presencial', label: 'Presencial' },
                      { id: 'virtual', label: 'Virtual en paralelo' },
                    ]}
                    valor={modalidad}
                    onChange={setModalidad}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-zr-text-muted">
                    Módulo
                  </label>
                  <select
                    value={moduleId}
                    onChange={(e) => setModuleId(e.target.value)}
                    className={CAMPO}
                  >
                    {modulos.map((m) => (
                      <option key={m.id} value={m.id}>
                        Módulo {m.order_index} · {m.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold uppercase text-zr-text-muted">
                      Fecha inicio
                    </label>
                    <input
                      type="date"
                      value={inicio}
                      onChange={(e) => setInicio(e.target.value)}
                      className={CAMPO}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold uppercase text-zr-text-muted">
                      Fecha fin
                    </label>
                    <input
                      type="date"
                      value={fin}
                      onChange={(e) => setFin(e.target.value)}
                      className={CAMPO}
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-2 pt-1 sm:flex-row">
                  <button
                    type="button"
                    disabled={cargando}
                    onClick={guardarFechasManuales}
                    className="min-h-11 flex-1 rounded-xl bg-zr-blue px-4 text-sm font-bold text-white disabled:opacity-50"
                  >
                    {cargando ? 'Guardando…' : 'Guardar cambios'}
                  </button>
                  <button
                    type="button"
                    disabled={cargando}
                    onClick={eliminarTramo}
                    className="min-h-11 rounded-xl border border-zr-error/40 bg-zr-error/10 px-4 text-xs font-bold text-zr-error hover:bg-zr-error/20"
                  >
                    Quitar tramo
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
