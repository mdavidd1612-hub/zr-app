'use client'

import { Select } from '@/components/ui/Select'
import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Encabezado, Regla, Seccion, Etiqueta } from '@/components/ui/Editorial'
import { BotonVolver } from '@/components/ui/BotonVolver'
import { BotonAyudaFuncion } from '@/components/ui/BotonAyudaFuncion'
import { EtiquetaSede } from '@/components/ui/EtiquetaSede'
import { ordenarCohortesPorPrioridad } from '@/lib/cohortes'
import { PantallaEsqueleto } from '@/components/ui/Esqueleto'
import { ToggleSwitch } from '@/components/ui/ToggleSwitch'
import { NuevoCurso } from '@/components/NuevoCurso'
import { esSuperAdmin as checkSuperAdmin } from '@/lib/auth-helpers'
import { IconoCheck } from '@/components/ui/Iconos'

/**
 * Academia -> Programas y Cortes (T-211 + asistente guiado de 3 pasos v2.14).
 * - Permite crear un Programa completo o Curso corto arriba (`NuevoCurso`).
 * - "+ Nuevo corte" abre un asistente real de 3 pasos:
 *     1 · Programa, sede y turno
 *     2 · Fecha de inicio, días (botones táctiles) y horario estructurado
 *     3 · Selección de módulos del corte, profesor inicial (escribe en `teacher_module_assignments`!)
 *         y auto-planificación en `cohort_module_calendar`.
 * - "Avanzar de módulo" muestra y permite asignar/confirmar el profesor del siguiente módulo.
 */

interface Cohorte {
  id: string
  nombre: string
  ubicacion: string | null
  sede: string | null
  turno: string | null
  moduloId: string | null
  moduloNombre: string | null
  profesorId: string | null
  profesorNombre: string | null
  estudiantes: number
  estado: string
  programaId: string | null
  moduloSinProfesor: boolean
}

interface Modulo {
  id: string
  name: string
  order_index: number
  program_id: string
  duration_weeks?: number
}

interface Profesor {
  id: string
  full_name: string
}

const DIAS_SEMANA = [
  { n: 1, corto: 'Lun', largo: 'Lunes' },
  { n: 2, corto: 'Mar', largo: 'Martes' },
  { n: 3, corto: 'Mié', largo: 'Miércoles' },
  { n: 4, corto: 'Jue', largo: 'Jueves' },
  { n: 5, corto: 'Vie', largo: 'Viernes' },
  { n: 6, corto: 'Sáb', largo: 'Sábados' },
  { n: 0, corto: 'Dom', largo: 'Domingos' },
]

const CAMPO =
  'min-h-12 w-full rounded-xl border border-zr-border bg-zr-bg px-3.5 py-2.5 text-sm text-zr-text focus:border-zr-blue focus:outline-none'

function formatoHora12(hhmm: string): string {
  if (!hhmm) return ''
  const [hStr, mStr] = hhmm.split(':')
  const h = Number(hStr)
  const suf = h < 12 ? 'a.m.' : 'p.m.'
  const h12 = ((h + 11) % 12) + 1
  return `${h12}:${mStr ?? '00'} ${suf}`
}

export default function Cohortes() {
  const router = useRouter()
  const [cohortes, setCohortes] = useState<Cohorte[]>([])
  const [modulos, setModulos] = useState<Modulo[]>([])
  const [profesores, setProfesores] = useState<Profesor[]>([])
  const [programas, setProgramas] = useState<{ id: string; name: string; siglas?: string | null; tipo?: string }[]>([])
  const [asignacionesMap, setAsignacionesMap] = useState<Map<string, string>>(new Map())
  const [programaFiltro, setProgramaFiltro] = useState<string>('todos')

  const [programaId, setProgramaId] = useState<string | null>(null)
  const [cargando, setCargando] = useState(true)
  const [version, setVersion] = useState(0)

  // Asistente de 3 pasos para crear corte
  const [creando, setCreando] = useState(false)
  const [pasoNuevo, setPasoNuevo] = useState<1 | 2 | 3>(1)
  const [ubicacionNueva, setUbicacionNueva] = useState('')
  const [weekdaysNueva, setWeekdaysNueva] = useState<number[]>([6])
  const [horaIniNueva, setHoraIniNueva] = useState('08:00')
  const [horaFinNueva, setHoraFinNueva] = useState('12:00')
  const [diasNueva, setDiasNueva] = useState('Sábados')
  const [horarioNueva, setHorarioNueva] = useState('8:00 a.m. – 12:00 p.m.')
  const [fechaInicioNueva, setFechaInicioNueva] = useState('')
  const [sedeNueva, setSedeNueva] = useState('')
  const [sedeLibre, setSedeLibre] = useState('')
  const [turnoNueva, setTurnoNueva] = useState<'mañana' | 'tarde'>('mañana')
  const [sedesConocidas, setSedesConocidas] = useState<string[]>([])
  const [modulosSeleccionados, setModulosSeleccionados] = useState<string[]>([])
  const [moduloNueva, setModuloNueva] = useState('')
  const [profesorNueva, setProfesorNueva] = useState('')
  const [autoPlanificarNuevo, setAutoPlanificarNuevo] = useState(true)
  const [semanasPorModuloNuevo, setSemanasPorModuloNuevo] = useState('4')

  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [creada, setCreada] = useState<string | null>(null)

  const [confirmandoAvance, setConfirmandoAvance] = useState<string | null>(null)
  const [moduloAvanceSel, setModuloAvanceSel] = useState('')
  const [profesorAvanceSel, setProfesorAvanceSel] = useState('')
  const [confirmandoBorrar, setConfirmandoBorrar] = useState<string | null>(null)
  const [esSuperAdmin, setEsSuperAdmin] = useState(false)

  const modulosDelPrograma = useMemo(
    () => modulos.filter((m) => m.program_id === programaId),
    [modulos, programaId],
  )

  // Al cambiar de programa en el asistente, pre-seleccionar todos sus módulos y el primero como inicial
  useEffect(() => {
    const ids = modulosDelPrograma.map((m) => m.id)
    setModulosSeleccionados(ids)
    setModuloNueva(ids[0] ?? '')
  }, [programaId, modulosDelPrograma.length]) // eslint-disable-line react-hooks/exhaustive-deps

  // Sincronizar texto legible de días y horario al tocar los controles táctiles
  useEffect(() => {
    const nombres = DIAS_SEMANA.filter((d) => weekdaysNueva.includes(d.n)).map((d) => d.largo)
    if (nombres.length > 0) setDiasNueva(nombres.join(' y '))
  }, [weekdaysNueva])

  useEffect(() => {
    if (horaIniNueva && horaFinNueva) {
      setHorarioNueva(`${formatoHora12(horaIniNueva)} – ${formatoHora12(horaFinNueva)}`)
    }
  }, [horaIniNueva, horaFinNueva])

  useEffect(() => {
    let vigente = true

    async function cargar() {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.replace('/login')
        return
      }
      const [{ data: miPerfil }, { data: misRoles }] = await Promise.all([
        supabase.from('profiles').select('role').eq('id', user.id).maybeSingle(),
        supabase.from('profile_roles').select('role').eq('profile_id', user.id),
      ])
      const rolesExtra = ((misRoles ?? []) as { role: string }[]).map((r) => r.role)
      if (vigente) setEsSuperAdmin(checkSuperAdmin(miPerfil?.role, rolesExtra))

      const [
        { data: cohs },
        { data: mods },
        { data: profDirectos },
        { data: rolesProf },
        { data: programa },
        { data: sedesActivas },
        { data: asigs },
      ] = await Promise.all([
        supabase.from('cohorts').select('id, name, location, sede, turno, current_module_id, teacher_id, status, program_id, modules(name), teachers(profiles(full_name)), students(id)'),
        supabase.from('modules').select('id, name, order_index, program_id, duration_weeks').order('order_index'),
        supabase.from('profiles').select('id, full_name').eq('role', 'profesor').order('full_name'),
        supabase.from('profile_roles').select('profile_id').eq('role', 'profesor'),
        supabase.from('programs').select('id, name, siglas, tipo' as 'id, name, tipo').order('name'),
        supabase.from('sedes').select('nombre').eq('activa', true).order('nombre'),
        supabase.from('teacher_module_assignments').select('cohort_id, module_id, teacher_id'),
      ])

      if (!vigente) return

      // Unificar profesores directos + multi-rol (igual que CoberturaCorte)
      const extraProfIds = ((rolesProf ?? []) as { profile_id: string }[])
        .map((r) => r.profile_id)
        .filter((id) => !(profDirectos ?? []).some((p) => p.id === id))
      let extraProfs: Profesor[] = []
      if (extraProfIds.length > 0) {
        const { data: ex } = await supabase.from('profiles').select('id, full_name').in('id', extraProfIds)
        extraProfs = ((ex ?? []) as { id: string; full_name: string | null }[]).map((p) => ({
          id: p.id,
          full_name: p.full_name ?? 'Sin nombre',
        }))
      }
      const todosProfes = [
        ...((profDirectos ?? []) as { id: string; full_name: string | null }[]).map((p) => ({
          id: p.id,
          full_name: p.full_name ?? 'Sin nombre',
        })),
        ...extraProfs,
      ].sort((a, b) => a.full_name.localeCompare(b.full_name))
      setProfesores(todosProfes)
      const nombreProfPorId = new Map(todosProfes.map((p) => [p.id, p.full_name]))

      const mapaAsig = new Map<string, string>()
      for (const a of (asigs ?? []) as { cohort_id: string | null; module_id: string; teacher_id: string }[]) {
        if (a.cohort_id) mapaAsig.set(`${a.cohort_id}|${a.module_id}`, a.teacher_id)
      }
      setAsignacionesMap(mapaAsig)

      const filas = cohs as unknown as {
        id: string; name: string; location: string | null; sede: string | null; turno: string | null
        current_module_id: string | null; teacher_id: string | null; status: string; program_id: string | null
        modules: { name: string } | null
        teachers: { profiles: { full_name: string } | null } | null
        students: { id: string }[] | null
      }[] | null

      setCohortes(
        ordenarCohortesPorPrioridad(filas ?? []).map((c) => {
          const tidModulo = c.current_module_id ? mapaAsig.get(`${c.id}|${c.current_module_id}`) : undefined
          return {
            id: c.id,
            nombre: c.name,
            ubicacion: c.location,
            sede: c.sede,
            turno: c.turno,
            moduloId: c.current_module_id,
            moduloNombre: c.modules?.name ?? null,
            profesorId: tidModulo ?? c.teacher_id,
            profesorNombre:
              (tidModulo ? nombreProfPorId.get(tidModulo) : null) ??
              c.teachers?.profiles?.full_name ??
              null,
            estudiantes: c.students?.length ?? 0,
            estado: c.status,
            programaId: c.program_id,
            moduloSinProfesor: Boolean(c.current_module_id) && !tidModulo,
          }
        }),
      )

      setModulos((mods ?? []) as Modulo[])

      const progs = (programa ?? []) as unknown as { id: string; name: string; siglas?: string | null; tipo?: string }[]
      setProgramas(progs)
      setProgramaId((actual) => actual ?? progs[0]?.id ?? null)

      const listaSedes = (sedesActivas ?? []).map((s) => s.nombre)
      setSedesConocidas(listaSedes)
      setSedeNueva((actual) => actual || listaSedes[0] || '')

      setCargando(false)
    }

    void cargar()
    return () => { vigente = false }
  }, [router, version])

  function cambiarTurno(nuevo: 'mañana' | 'tarde') {
    setTurnoNueva(nuevo)
    if (nuevo === 'tarde') {
      setHoraIniNueva('13:30')
      setHoraFinNueva('17:30')
    } else {
      setHoraIniNueva('08:00')
      setHoraFinNueva('12:00')
    }
  }

  function alternarModuloSeleccionado(id: string) {
    setModulosSeleccionados((prev) => {
      const existe = prev.includes(id)
      const sig = existe ? prev.filter((x) => x !== id) : [...prev, id]
      if (!sig.includes(moduloNueva)) {
        setModuloNueva(sig[0] ?? '')
      }
      return sig
    })
  }

  async function crearCohorte() {
    if (!programaId || !fechaInicioNueva) {
      setError('Completa el programa y la fecha de inicio.')
      return
    }
    setGuardando(true)
    setError(null)
    setCreada(null)

    const supabase = createClient()
    const sedeFinal = (sedeNueva === '__nueva__' ? sedeLibre : sedeNueva).trim()
    const diasFinal = weekdaysNueva.length > 0 ? weekdaysNueva : [6]
    const modInicial = moduloNueva || modulosSeleccionados[0] || null

    // Validar si profesorNueva también existe en tabla `teachers` para `cohorts.teacher_id` (FK a teachers.id)
    let teacherFk: string | null = null
    if (profesorNueva) {
      const { data: tRow } = await supabase.from('teachers').select('id').eq('id', profesorNueva).maybeSingle()
      teacherFk = tRow?.id ?? null
    }

    const { data, error: fallo } = await supabase
      .from('cohorts')
      .insert({
        program_id: programaId,
        location: ubicacionNueva.trim() || null,
        sede: sedeFinal || null,
        turno: turnoNueva,
        start_date: fechaInicioNueva,
        days: diasNueva.trim() || null,
        schedule: horarioNueva.trim() || null,
        class_weekdays: diasFinal,
        class_start: `${horaIniNueva}:00`,
        class_end: `${horaFinNueva}:00`,
        current_module_id: modInicial,
        teacher_id: teacherFk,
      } as never)
      .select('id, name, code_number')
      .single()

    if (fallo || !data) {
      setError(
        fallo?.code === '23505'
          ? 'Ya existe un corte con ese nombre o número en esta sede.'
          : (fallo?.message ?? 'No se pudo crear el corte.'),
      )
      setGuardando(false)
      return
    }

    const nuevoId = (data as { id: string; name: string; code_number: number }).id

    // 1. Asignar el profesor inicial en `teacher_module_assignments` (lo que lee Cobertura y Calendario)
    if (profesorNueva && modInicial) {
      const { data: { user } } = await supabase.auth.getUser()
      await supabase.from('teacher_module_assignments').insert({
        cohort_id: nuevoId,
        module_id: modInicial,
        teacher_id: profesorNueva,
        assigned_by: user?.id ?? null,
      })
    }

    // 2. Auto-planificar los módulos seleccionados en `cohort_module_calendar`
    if (autoPlanificarNuevo && modulosSeleccionados.length > 0) {
      await supabase.rpc('fn_autoplanificar_cohorte', {
        p_cohort_id: nuevoId,
        p_fecha_inicio: fechaInicioNueva,
        p_semanas_por_modulo: Math.max(1, Number(semanasPorModuloNuevo) || 4),
        p_module_ids: modulosSeleccionados,
        p_reemplazar: true,
      })
    }

    setCreada(
      `Corte "${data.name}" creado (N.º ${String(data.code_number).padStart(2, '0')} de ${fechaInicioNueva.slice(0, 4)})${
        autoPlanificarNuevo ? ' con su calendario de módulos programado.' : '.'
      }`,
    )

    setUbicacionNueva('')
    setWeekdaysNueva([6])
    setFechaInicioNueva('')
    setSedeLibre('')
    setTurnoNueva('mañana')
    setProfesorNueva('')
    setPasoNuevo(1)
    setCreando(false)
    setGuardando(false)
    setVersion((v) => v + 1)
  }

  async function avanzarModulo(cohorteId: string, moduloId: string, profesorId: string) {
    if (!moduloId) return
    setError(null)
    const supabase = createClient()

    let teacherFk: string | undefined = undefined
    if (profesorId) {
      const { data: tRow } = await supabase.from('teachers').select('id').eq('id', profesorId).maybeSingle()
      if (tRow?.id) teacherFk = tRow.id
    }

    const updatePayload: Record<string, unknown> = { current_module_id: moduloId }
    if (teacherFk !== undefined) updatePayload.teacher_id = teacherFk

    const { error: err } = await supabase.from('cohorts').update(updatePayload as never).eq('id', cohorteId)
    if (err) {
      setError(`No se pudo avanzar de módulo: ${err.message}`)
      return
    }

    if (profesorId) {
      const { data: { user } } = await supabase.auth.getUser()
      await supabase
        .from('teacher_module_assignments')
        .delete()
        .eq('cohort_id', cohorteId)
        .eq('module_id', moduloId)
      await supabase.from('teacher_module_assignments').insert({
        cohort_id: cohorteId,
        module_id: moduloId,
        teacher_id: profesorId,
        assigned_by: user?.id ?? null,
      })
    }

    setConfirmandoAvance(null)
    setModuloAvanceSel('')
    setProfesorAvanceSel('')
    setVersion((v) => v + 1)
  }

  async function cambiarEstadoCohorte(cohorteId: string, nuevoEstado: 'activa' | 'suspendida') {
    setError(null)
    const { error: err } = await createClient().from('cohorts').update({ status: nuevoEstado }).eq('id', cohorteId)
    if (err) {
      setError(`No se pudo cambiar el estado: ${err.message}`)
      return
    }
    setVersion((v) => v + 1)
  }

  async function eliminarCohorte(cohorteId: string) {
    setError(null)
    const { error: err } = await createClient().from('cohorts').delete().eq('id', cohorteId)
    if (err) {
      setError(`No se pudo eliminar el corte (puede tener estudiantes o registros asociados): ${err.message}`)
      return
    }
    setConfirmandoBorrar(null)
    setVersion((v) => v + 1)
  }

  if (cargando) {
    return <PantallaEsqueleto />
  }

  const progSeleccionado = programas.find((p) => p.id === programaId)
  const cohortesFiltradas =
    programaFiltro === 'todos' ? cohortes : cohortes.filter((c) => c.programaId === programaFiltro)

  return (
    <div className="mx-auto w-full max-w-[1400px] space-y-8 px-5 pb-24 pt-[calc(3.5rem+env(safe-area-inset-top))] lg:px-8">
      <div className="flex flex-wrap items-center gap-3">
        <BotonVolver href="/panel" />
        <BotonAyudaFuncion
          titulo="Academia: Programas y cortes"
          pasos={[
            'Crea programas completos (varios módulos) o cursos cortos con los botones superiores.',
            'Toca "+ Nuevo corte" para abrir un grupo paso a paso con su horario, profesor y calendario automático.',
            'Toca "Abrir ficha" en cualquier corte para ajustar sus salones, profesores por módulo o tiempos.',
          ]}
        />
      </div>

      <Encabezado
        sobretitulo="Gestión académica"
        titulo="Programas y cortes"
        descripcion={`${cohortes.length} cortes registrados en ${programas.length} programas`}
        accion={
          <button
            type="button"
            onClick={() => {
              setCreando((c) => !c)
              setPasoNuevo(1)
              setError(null)
            }}
            className="min-h-11 rounded-xl bg-zr-blue px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-zr-blue/25"
          >
            {creando ? 'Cancelar' : '+ Nuevo corte'}
          </button>
        }
      />

      <ToggleSwitch
        opciones={[
          { id: 'programas', label: 'Programas' },
          { id: 'modulos', label: 'Módulos' },
          { id: 'sedes', label: 'Sedes y Salones' },
        ]}
        valor="programas"
        onChange={(v) => {
          if (v === 'modulos') router.push('/modulos')
          if (v === 'sedes') router.push('/salones')
        }}
      />

      <Regla delay={60} />

      <NuevoCurso
        onCreado={(p) => {
          setProgramas((lista) => [...lista, p])
          void createClient()
            .from('modules')
            .select('id, name, order_index, program_id, duration_weeks')
            .eq('program_id', p.id)
            .order('order_index')
            .then(({ data }) => setModulos((lista) => [...lista, ...((data ?? []) as Modulo[])]))
          setProgramaId(p.id)
          setPasoNuevo(1)
          setCreando(true)
          setCreada(
            `${p.tipo === 'curso' ? 'Curso corto' : 'Programa'} "${p.name}" creado. Ahora ábrele su primer corte en 3 pasos aquí abajo.`,
          )
        }}
      />

      {creada && (
        <p className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/12 px-4 py-3 text-sm font-semibold text-emerald-300">
          <IconoCheck size={18} />
          <span>{creada}</span>
        </p>
      )}

      {error && (
        <p className="rounded-xl border border-zr-error/40 bg-zr-error/12 px-4 py-3 text-sm font-semibold text-zr-error">
          {error}
        </p>
      )}

      {/* ===================== ASISTENTE DE 3 PASOS: NUEVO CORTE ===================== */}
      {creando && (
        <div className="zr-card space-y-6 p-5 sm:p-6">
          <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-zr-border bg-zr-bg/70 p-1.5 text-center text-[11px] font-bold sm:text-xs">
            {[
              { n: 1 as const, txt: '1 · Programa y sede' },
              { n: 2 as const, txt: '2 · Inicio y horario' },
              { n: 3 as const, txt: '3 · Módulos y profesor' },
            ].map((p) => {
              const activo = pasoNuevo === p.n
              const completado = pasoNuevo > p.n
              return (
                <button
                  key={p.n}
                  type="button"
                  onClick={() => {
                    if (p.n === 3 && !fechaInicioNueva) {
                      setError('Elige primero la fecha de inicio en el paso 2.')
                      setPasoNuevo(2)
                      return
                    }
                    setError(null)
                    setPasoNuevo(p.n)
                  }}
                  className={`min-h-10 rounded-xl px-2 py-1.5 transition-all ${
                    activo
                      ? 'bg-zr-blue text-white shadow-sm'
                      : completado
                        ? 'bg-zr-blue/15 text-zr-blue-mid'
                        : 'text-zr-text-muted hover:text-zr-text'
                  }`}
                >
                  {p.txt}
                </button>
              )
            })}
          </div>

          {pasoNuevo === 1 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-zr-text-muted">
                    Programa o curso corto
                  </label>
                  <Select
                    value={programaId ?? ''}
                    onChange={(e) => setProgramaId(e.target.value || null)}
                    className={CAMPO}
                  >
                    {programas.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.tipo === 'curso' ? `Curso corto · ${p.name}` : `${p.siglas ? `${p.siglas} · ` : ''}${p.name}`}
                      </option>
                    ))}
                  </Select>
                  <p className="mt-1 text-xs text-zr-text-muted">
                    El código del grupo y el prefijo del carnet estudiantil salen automáticamente de este programa
                    {progSeleccionado?.siglas ? ` (${progSeleccionado.siglas}-AAAA-N)` : ''}.
                  </p>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-zr-text-muted">
                    Sede
                  </label>
                  <Select
                    value={sedeNueva}
                    onChange={(e) => setSedeNueva(e.target.value)}
                    className={CAMPO}
                  >
                    <option value="">Sin asignar</option>
                    {sedesConocidas.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                    <option value="__nueva__">Otra sede…</option>
                  </Select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-zr-text-muted">
                    Turno
                  </label>
                  <ToggleSwitch
                    opciones={[
                      { id: 'mañana', label: 'Mañana' },
                      { id: 'tarde', label: 'Tarde' },
                    ]}
                    valor={turnoNueva}
                    onChange={cambiarTurno}
                  />
                </div>

                {sedeNueva === '__nueva__' && (
                  <div className="sm:col-span-2">
                    <input
                      value={sedeLibre}
                      onChange={(e) => setSedeLibre(e.target.value)}
                      placeholder="Nombre de la sede"
                      className={CAMPO}
                    />
                  </div>
                )}

                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-zr-text-muted">
                    Aula o referencia de ubicación (opcional)
                  </label>
                  <input
                    value={ubicacionNueva}
                    onChange={(e) => setUbicacionNueva(e.target.value)}
                    placeholder="Ej. Aula 1 / Taller principal"
                    className={CAMPO}
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={!programaId}
                  onClick={() => {
                    setError(null)
                    setPasoNuevo(2)
                  }}
                  className="min-h-11 rounded-xl bg-zr-blue px-6 text-sm font-bold text-white disabled:opacity-40"
                >
                  Siguiente: Inicio y horario ›
                </button>
              </div>
            </div>
          )}

          {pasoNuevo === 2 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-zr-text-muted">
                    Fecha de inicio de clases
                  </label>
                  <input
                    type="date"
                    value={fechaInicioNueva}
                    onChange={(e) => setFechaInicioNueva(e.target.value)}
                    className={CAMPO}
                  />
                  <p className="mt-1 text-xs text-zr-text-muted">
                    A partir de esta fecha el sistema numera el corte y encadena los módulos en el calendario.
                  </p>
                </div>

                <div className="sm:col-span-2 space-y-2">
                  <label className="block text-xs font-bold uppercase tracking-wide text-zr-text-muted">
                    Días de clase presencial
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {DIAS_SEMANA.map((d) => {
                      const activo = weekdaysNueva.includes(d.n)
                      return (
                        <button
                          key={d.n}
                          type="button"
                          onClick={() =>
                            setWeekdaysNueva((prev) =>
                              activo
                                ? prev.length > 1
                                  ? prev.filter((x) => x !== d.n)
                                  : prev
                                : [...prev, d.n],
                            )
                          }
                          className={`min-h-10 min-w-12 rounded-xl border px-3 text-xs font-bold transition-all ${
                            activo
                              ? 'border-zr-blue bg-zr-blue text-white'
                              : 'border-zr-border bg-zr-bg text-zr-text-muted hover:text-zr-text'
                          }`}
                        >
                          {d.corto}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-zr-text-muted">
                    Hora de entrada
                  </label>
                  <input
                    type="time"
                    value={horaIniNueva}
                    onChange={(e) => setHoraIniNueva(e.target.value)}
                    className={CAMPO}
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-zr-text-muted">
                    Hora de salida
                  </label>
                  <input
                    type="time"
                    value={horaFinNueva}
                    onChange={(e) => setHoraFinNueva(e.target.value)}
                    className={CAMPO}
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-zr-text-muted">
                    Texto de días (planilla PDF)
                  </label>
                  <input
                    value={diasNueva}
                    onChange={(e) => setDiasNueva(e.target.value)}
                    className={CAMPO}
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-zr-text-muted">
                    Texto de horario (planilla PDF)
                  </label>
                  <input
                    value={horarioNueva}
                    onChange={(e) => setHorarioNueva(e.target.value)}
                    className={CAMPO}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setPasoNuevo(1)}
                  className="min-h-11 rounded-xl border border-zr-border px-5 text-sm font-bold text-zr-text"
                >
                  ‹ Atrás
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!fechaInicioNueva) {
                      setError('Indica la fecha de inicio para continuar al paso 3.')
                      return
                    }
                    setError(null)
                    setPasoNuevo(3)
                  }}
                  className="min-h-11 rounded-xl bg-zr-blue px-6 text-sm font-bold text-white"
                >
                  Siguiente: Módulos y profesor ›
                </button>
              </div>
            </div>
          )}

          {pasoNuevo === 3 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-zr-text-muted">
                    Módulo con el que arranca
                  </label>
                  <Select
                    value={moduloNueva}
                    onChange={(e) => setModuloNueva(e.target.value)}
                    className={CAMPO}
                  >
                    <option value="">Sin módulo inicial todavía</option>
                    {modulosDelPrograma
                      .filter((m) => modulosSeleccionados.includes(m.id))
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.order_index}. {m.name}
                        </option>
                      ))}
                  </Select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-zr-text-muted">
                    Profesor del módulo inicial
                  </label>
                  <Select
                    value={profesorNueva}
                    onChange={(e) => setProfesorNueva(e.target.value)}
                    className={CAMPO}
                  >
                    <option value="">Asignar más adelante…</option>
                    {profesores.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.full_name}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              {modulosDelPrograma.length > 0 && (
                <div className="rounded-2xl border border-zr-border bg-zr-bg/50 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wide text-zr-text-muted">
                        Módulos incluidos en este corte ({modulosSeleccionados.length} de {modulosDelPrograma.length})
                      </p>
                      <p className="text-xs text-zr-text-muted">
                        Desmarca los módulos que este grupo no cursará o ajusta su planificación automática.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setModulosSeleccionados(
                          modulosSeleccionados.length === modulosDelPrograma.length
                            ? modulosDelPrograma.slice(0, 1).map((m) => m.id)
                            : modulosDelPrograma.map((m) => m.id),
                        )
                      }
                      className="text-xs font-bold text-zr-blue-mid hover:underline"
                    >
                      {modulosSeleccionados.length === modulosDelPrograma.length ? 'Dejar solo el 1.º' : 'Marcar todos'}
                    </button>
                  </div>

                  <div className="grid max-h-52 grid-cols-1 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2">
                    {modulosDelPrograma.map((m) => {
                      const marcado = modulosSeleccionados.includes(m.id)
                      return (
                        <label
                          key={m.id}
                          className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-xs transition-colors ${
                            marcado
                              ? 'border-zr-blue/50 bg-zr-blue/12 text-zr-text'
                              : 'border-zr-border/60 bg-zr-surface/30 text-zr-text-muted'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={marcado}
                            onChange={() => alternarModuloSeleccionado(m.id)}
                            className="h-4 w-4 shrink-0 accent-zr-blue"
                          />
                          <span className="truncate font-semibold">
                            {m.order_index}. {m.name}
                          </span>
                        </label>
                      )
                    })}
                  </div>

                  <div className="flex flex-col gap-2 border-t border-zr-border/60 pt-3 sm:flex-row sm:items-center sm:justify-between">
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-zr-text">
                      <input
                        type="checkbox"
                        checked={autoPlanificarNuevo}
                        onChange={(e) => setAutoPlanificarNuevo(e.target.checked)}
                        className="h-4 w-4 accent-zr-blue"
                      />
                      Programar fechas automáticamente en el Calendario General
                    </label>
                    {autoPlanificarNuevo && (
                      <select
                        value={semanasPorModuloNuevo}
                        onChange={(e) => setSemanasPorModuloNuevo(e.target.value)}
                        className="min-h-9 rounded-lg border border-zr-border bg-zr-bg px-2.5 text-xs font-semibold text-zr-text"
                      >
                        <option value="2">2 semanas base / mód.</option>
                        <option value="3">3 semanas base / mód.</option>
                        <option value="4">Duración de cada módulo (4 sem.)</option>
                        <option value="5">5 semanas base / mód.</option>
                      </select>
                    )}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setPasoNuevo(2)}
                  className="min-h-12 rounded-xl border border-zr-border px-5 text-sm font-bold text-zr-text"
                >
                  ‹ Atrás
                </button>
                <button
                  type="button"
                  onClick={() => void crearCohorte()}
                  disabled={!programaId || !fechaInicioNueva || guardando}
                  className="min-h-12 flex-1 rounded-xl bg-zr-blue px-6 text-sm font-bold text-white shadow-lg shadow-zr-blue/25 disabled:opacity-40 sm:flex-none"
                >
                  {guardando ? 'Creando corte…' : 'Crear corte y guardar'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Filtro rápido por programa */}
      {programas.length > 1 && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setProgramaFiltro('todos')}
            className={`min-h-9 rounded-full border px-3.5 text-xs font-bold transition-colors ${
              programaFiltro === 'todos'
                ? 'border-zr-blue bg-zr-blue text-white'
                : 'border-zr-border bg-zr-surface/50 text-zr-text-muted hover:text-zr-text'
            }`}
          >
            Todos ({cohortes.length})
          </button>
          {programas.map((p) => {
            const cant = cohortes.filter((c) => c.programaId === p.id).length
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setProgramaFiltro(p.id)}
                className={`min-h-9 rounded-full border px-3.5 text-xs font-bold transition-colors ${
                  programaFiltro === p.id
                    ? 'border-zr-blue bg-zr-blue text-white'
                    : 'border-zr-border bg-zr-surface/50 text-zr-text-muted hover:text-zr-text'
                }`}
              >
                {p.siglas ?? p.name} ({cant})
              </button>
            )
          })}
        </div>
      )}

      {cohortesFiltradas.length === 0 ? (
        <div className="zr-card p-8 text-center">
          <p className="text-base font-semibold text-zr-text">No hay cortes en este filtro</p>
          <p className="mt-1 text-xs text-zr-text-muted">
            Usa &quot;+ Nuevo corte&quot; arriba para abrir el primer grupo de este programa.
          </p>
        </div>
      ) : (
        <Seccion numero={1} titulo="Cortes registrados" delay={120}>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {cohortesFiltradas.map((c) => (
              <div key={c.id} className="zr-card flex flex-col justify-between overflow-hidden">
                <div className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => router.push(`/cohortes/${c.id}`)}
                        className="text-left text-base font-bold text-zr-text hover:text-zr-blue-mid"
                      >
                        {c.nombre} <span className="text-xs font-bold text-zr-blue-mid">· Abrir ficha ›</span>
                      </button>
                      <div className="mt-1.5">
                        <EtiquetaSede sede={c.sede} turno={c.turno} />
                      </div>
                      {c.ubicacion && (
                        <p className="mt-1 text-xs text-zr-text-muted">{c.ubicacion}</p>
                      )}
                    </div>
                    <Etiqueta tono={c.estado === 'activa' ? 'exito' : 'neutro'}>{c.estado}</Etiqueta>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-3 border-t border-zr-border/60 pt-3.5">
                    <div className="col-span-2 min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-zr-text-muted">
                        Módulo actual y profesor
                      </p>
                      <p className="mt-0.5 truncate text-sm font-semibold text-zr-text">
                        {c.moduloNombre ?? 'Sin módulo activo'}
                      </p>
                      <p className="truncate text-xs text-zr-text-muted">
                        {c.profesorNombre ? `Prof. ${c.profesorNombre}` : 'Sin profesor asignado'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-zr-text-muted">
                        Estudiantes
                      </p>
                      <p className="cifra mt-0.5 text-lg font-bold text-zr-text">{c.estudiantes}</p>
                    </div>
                  </div>

                  {c.estado === 'activa' && c.moduloSinProfesor && (
                    <button
                      type="button"
                      onClick={() => router.push(`/cohortes/${c.id}`)}
                      className="mt-3 w-full rounded-xl border border-zr-warning/40 bg-zr-warning/10 px-3 py-2 text-left text-xs font-semibold text-zr-warning hover:bg-zr-warning/15"
                    >
                      Cursa {c.moduloNombre} sin profesor asignado · Toca para asignarlo en la ficha ›
                    </button>
                  )}
                  {c.estado === 'activa' && !c.moduloId && (
                    <p className="mt-3 rounded-xl border border-zr-warning/40 bg-zr-warning/10 px-3 py-2 text-xs font-semibold text-zr-text">
                      Sin módulo activo: inicia un módulo abajo para habilitar asistencia QR y aula virtual.
                    </p>
                  )}
                </div>

                <div className="space-y-3 border-t border-zr-border bg-zr-bg/40 p-4">
                  {confirmandoAvance === c.id ? (
                    <div className="space-y-2.5 rounded-xl border border-zr-warning/30 bg-zr-warning/10 p-3.5">
                      <p className="text-xs font-semibold text-zr-text">
                        Cambiar módulo activo y confirmar su profesor:
                      </p>
                      <select
                        value={moduloAvanceSel}
                        onChange={(e) => {
                          const nextMod = e.target.value
                          setModuloAvanceSel(nextMod)
                          setProfesorAvanceSel(asignacionesMap.get(`${c.id}|${nextMod}`) ?? '')
                        }}
                        className="min-h-10 w-full rounded-lg border border-zr-border bg-zr-surface px-3 text-sm text-zr-text"
                      >
                        <option value="" disabled>
                          Elige el módulo…
                        </option>
                        {modulos
                          .filter((m) => m.program_id === c.programaId)
                          .map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.order_index}. {m.name}
                            </option>
                          ))}
                      </select>

                      <select
                        value={profesorAvanceSel}
                        onChange={(e) => setProfesorAvanceSel(e.target.value)}
                        className="min-h-10 w-full rounded-lg border border-zr-border bg-zr-surface px-3 text-sm text-zr-text"
                      >
                        <option value="">Profesor del módulo (opcional)…</option>
                        {profesores.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.full_name}
                          </option>
                        ))}
                      </select>

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmandoAvance(null)
                            setModuloAvanceSel('')
                            setProfesorAvanceSel('')
                          }}
                          className="min-h-10 flex-1 rounded-lg border border-zr-border text-xs font-bold text-zr-text"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (moduloAvanceSel) void avanzarModulo(c.id, moduloAvanceSel, profesorAvanceSel)
                          }}
                          disabled={!moduloAvanceSel}
                          className="min-h-10 flex-1 rounded-lg bg-zr-warning text-xs font-bold text-zr-bg disabled:opacity-40"
                        >
                          Confirmar cambio
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => router.push(`/cohortes/${c.id}`)}
                        className="min-h-10 rounded-xl bg-zr-blue/15 px-3.5 text-xs font-bold text-zr-blue-mid hover:bg-zr-blue/25"
                      >
                        Calendario y profesores
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const lista = modulos.filter((m) => m.program_id === c.programaId)
                          const idxActual = lista.findIndex((m) => m.id === c.moduloId)
                          const siguiente =
                            idxActual >= 0 && idxActual + 1 < lista.length
                              ? lista[idxActual + 1].id
                              : (lista[0]?.id ?? '')
                          setModuloAvanceSel(siguiente)
                          setProfesorAvanceSel(
                            siguiente ? (asignacionesMap.get(`${c.id}|${siguiente}`) ?? '') : '',
                          )
                          setConfirmandoAvance(c.id)
                        }}
                        className="min-h-10 flex-1 rounded-xl border border-zr-border px-3 text-xs font-bold text-zr-text hover:bg-white/5"
                      >
                        Avanzar módulo
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void cambiarEstadoCohorte(c.id, c.estado === 'activa' ? 'suspendida' : 'activa')
                        }
                        className="min-h-10 rounded-xl border border-zr-border px-3 text-xs font-semibold text-zr-text-muted hover:text-zr-text"
                      >
                        {c.estado === 'activa' ? 'Suspender' : 'Reactivar'}
                      </button>
                      {esSuperAdmin &&
                        (confirmandoBorrar === c.id ? (
                          <button
                            type="button"
                            onClick={() => void eliminarCohorte(c.id)}
                            className="min-h-10 rounded-xl bg-zr-error px-3 text-xs font-bold text-white"
                          >
                            Confirmar borrar
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmandoBorrar(c.id)}
                            className="min-h-10 rounded-xl border border-zr-error/40 px-3 text-xs font-semibold text-zr-error"
                          >
                            Eliminar
                          </button>
                        ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Seccion>
      )}
    </div>
  )
}
