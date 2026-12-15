'use client'

import { Select } from '@/components/ui/Select'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Encabezado, Regla, Seccion, Etiqueta } from '@/components/ui/Editorial'
import { BotonVolver } from '@/components/ui/BotonVolver'
import { EtiquetaSede } from '@/components/ui/EtiquetaSede'
import { ordenarCohortesPorPrioridad } from '@/lib/cohortes'
import { PantallaEsqueleto } from '@/components/ui/Esqueleto'
import { NuevoCurso } from '@/components/NuevoCurso'

/**
 * T-211 · Gestión de cohortes.
 *
 * Avanzar de módulo pide confirmación explícita: cambia de golpe el
 * contenido y los exámenes que ve toda la cohorte. No es un ajuste que se
 * deshaga con un clic accidental.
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

interface Modulo { id: string; name: string; order_index: number; program_id: string }
interface Profesor { id: string; full_name: string }

export default function Cohortes() {
  const router = useRouter()
  const [cohortes, setCohortes] = useState<Cohorte[]>([])
  const [modulos, setModulos] = useState<Modulo[]>([])
  const [profesores, setProfesores] = useState<Profesor[]>([])
  const [programas, setProgramas] = useState<{ id: string; name: string; tipo?: string }[]>([])
  const [programaId, setProgramaId] = useState<string | null>(null)
  const [cargando, setCargando] = useState(true)
  const [version, setVersion] = useState(0)

  const [creando, setCreando] = useState(false)
  const [ubicacionNueva, setUbicacionNueva] = useState('')
  // Días y horario de la cohorte: es lo que sale impreso en la planilla del
  // estudiante (migración 052). No se le pide al vendedor.
  const [diasNueva, setDiasNueva] = useState('Sábados')
  const [horarioNueva, setHorarioNueva] = useState('')
  // La fecha de inicio define el año del código de carnet, y la sede y el turno
  // eran campos que esta pantalla nunca pidió aunque la cohorte los tiene
  // (migración 043). Sin ellos la cohorte nacía a medias.
  const [fechaInicioNueva, setFechaInicioNueva] = useState('')
  const [sedeNueva, setSedeNueva] = useState('')
  const [sedeLibre, setSedeLibre] = useState('')
  const [turnoNueva, setTurnoNueva] = useState<'mañana' | 'tarde'>('mañana')
  const [sedesConocidas, setSedesConocidas] = useState<string[]>([])
  const [moduloNueva, setModuloNueva] = useState('')
  const [profesorNueva, setProfesorNueva] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [creada, setCreada] = useState<string | null>(null)
  // Un curso corto tiene un solo módulo: se elige solo como inicial.
  useEffect(() => {
    if (programas.find((x) => x.id === programaId)?.tipo !== 'curso') return
    const unico = modulos.find((m) => m.program_id === programaId)
    if (unico) setModuloNueva(unico.id)
  }, [programaId, programas, modulos])

  const [confirmandoAvance, setConfirmandoAvance] = useState<string | null>(null)

  useEffect(() => {
    let vigente = true

    async function cargar() {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.replace('/login')
        return
      }

      const [{ data: cohs }, { data: mods }, { data: profs }, { data: programa }, { data: sedesActivas }, { data: asigs }] = await Promise.all([
        supabase.from('cohorts').select('id, name, location, sede, turno, current_module_id, teacher_id, status, program_id, modules(name), teachers(profiles(full_name)), students(id)'),
        // Bug real (multi-programa, nov 2026): sin filtrar por programa, esta
        // lista mezclaba los módulos de TODOS los programas en un solo
        // selector -- con 2 programas activos (PTMA/PFTA, 13 módulos cada
        // uno) ya era fácil asignarle a una cohorte el módulo del programa
        // equivocado por error. Se trae program_id y se filtra client-side
        // por la cohorte/programa elegido en cada selector de abajo.
        supabase.from('modules').select('id, name, order_index, program_id').order('order_index'),
        supabase.from('teachers').select('id, profiles(full_name)').eq('is_active', true),
        // Antes se tomaba `limit(1).single()`: la cohorte nueva caía siempre en
        // el primer programa que devolviera la base, así que una cohorte de PFTA
        // podía quedar colgada de PTMA — y el prefijo del carnet sale del
        // programa. Ahora se eligen todos y el usuario dice cuál.
        supabase.from('programs').select('id, name, tipo').order('name'),
        // R-20: catálogo de sedes, no las que ya usaron cohortes existentes.
        supabase.from('sedes').select('nombre').eq('activa', true).order('nombre'),
        // Para avisar si el módulo que cursa un corte no tiene profesor (20-nov-2026).
        supabase.from('teacher_module_assignments').select('cohort_id, module_id'),
      ])

      if (!vigente) return

      const filas = cohs as unknown as {
        id: string; name: string; location: string | null; sede: string | null; turno: string | null
        current_module_id: string | null; teacher_id: string | null; status: string; program_id: string | null
        modules: { name: string } | null
        teachers: { profiles: { full_name: string } | null } | null
        students: { id: string }[] | null
      }[] | null

      setCohortes(
        ordenarCohortesPorPrioridad(filas ?? []).map((c) => ({
          id: c.id,
          nombre: c.name,
          ubicacion: c.location,
          sede: c.sede,
          turno: c.turno,
          moduloId: c.current_module_id,
          moduloNombre: c.modules?.name ?? null,
          profesorId: c.teacher_id,
          profesorNombre: c.teachers?.profiles?.full_name ?? null,
          estudiantes: c.students?.length ?? 0,
          estado: c.status,
          programaId: c.program_id,
          moduloSinProfesor: Boolean(c.current_module_id) && !(asigs ?? []).some((a) => a.cohort_id === c.id && a.module_id === c.current_module_id),
        })),
      )

      setModulos(mods ?? [])
      const listaProfes = (profs as unknown as { id: string; profiles: { full_name: string } | null }[] | null) ?? []
      setProfesores(listaProfes.map((p) => ({ id: p.id, full_name: p.profiles?.full_name ?? 'Sin nombre' })))

      const progs = (programa ?? []) as unknown as { id: string; name: string; tipo?: string }[]
      setProgramas(progs)
      setProgramaId((actual) => actual ?? progs[0]?.id ?? null)

      setSedesConocidas((sedesActivas ?? []).map((s) => s.nombre))

      setCargando(false)
    }

    cargar()
    return () => { vigente = false }
  }, [router, version])

  async function crearCohorte() {
    if (!programaId || !fechaInicioNueva) return
    setGuardando(true)
    setError(null)
    setCreada(null)

    const sedeFinal = (sedeNueva === '__nueva__' ? sedeLibre : sedeNueva).trim()

    const diasTxt = diasNueva.trim()
    const weekdays: number[] = []
    if (/dom/i.test(diasTxt)) weekdays.push(0)
    if (/lun/i.test(diasTxt)) weekdays.push(1)
    if (/mar/i.test(diasTxt)) weekdays.push(2)
    if (/mi[eé]/i.test(diasTxt)) weekdays.push(3)
    if (/jue/i.test(diasTxt)) weekdays.push(4)
    if (/vie/i.test(diasTxt)) weekdays.push(5)
    if (/s[aá]b/i.test(diasTxt)) weekdays.push(6)
    if (weekdays.length === 0) weekdays.push(6)

    // code_number lo asigna el servidor (migración 057). Se lee de vuelta para
    // confirmarle a administración qué número de corte quedó.
    const { data, error: fallo } = await createClient().from('cohorts').insert({
      program_id: programaId,
      location: ubicacionNueva.trim() || null,
      sede: sedeFinal || null,
      turno: turnoNueva,
      start_date: fechaInicioNueva,
      days: diasTxt || null,
      schedule: horarioNueva.trim() || null,
      class_weekdays: weekdays,
      class_start: turnoNueva === 'tarde' ? '14:00:00' : '08:00:00',
      class_end: turnoNueva === 'tarde' ? '18:00:00' : '12:00:00',
      current_module_id: moduloNueva || null,
      teacher_id: profesorNueva || null,
    } as never).select('name, code_number').single()

    if (fallo) {
      setError(
        fallo.code === '23505'
          ? 'Ya existe un programa con ese nombre o ese número en esta sede.'
          : fallo.message,
      )
      setGuardando(false)
      return
    }

    setCreada(
      `Programa "${data.name}" creado: número ${String(data.code_number).padStart(2, '0')} de ${fechaInicioNueva.slice(0, 4)}.`,
    )

    setUbicacionNueva('')
    setDiasNueva('Sábados')
    setHorarioNueva('')
    setFechaInicioNueva('')
    setSedeNueva('')
    setSedeLibre('')
    setTurnoNueva('mañana')
    setModuloNueva('')
    setProfesorNueva('')
    setCreando(false)
    setGuardando(false)
    setVersion((v) => v + 1)
  }

  async function asignarProfesor(cohorteId: string, profesorId: string) {
    setError(null)
    const supabase = createClient()
    const { error: err } = await supabase.from('cohorts').update({ teacher_id: profesorId || null }).eq('id', cohorteId)
    if (err) {
      setError(`No se pudo asignar el profesor: ${err.message}`)
      return
    }
    const c = cohortes.find((x) => x.id === cohorteId)
    if (c?.moduloId && profesorId) {
      await supabase.from('cohort_module_teachers' as never).upsert(
        { cohort_id: cohorteId, module_id: c.moduloId, teacher_id: profesorId } as never,
        { onConflict: 'cohort_id,module_id,teacher_id' } as never,
      )
    }
    setVersion((v) => v + 1)
  }

  async function avanzarModulo(cohorteId: string, moduloId: string) {
    setError(null)
    const { error: err } = await createClient().from('cohorts').update({ current_module_id: moduloId }).eq('id', cohorteId)
    if (err) {
      setError(`No se pudo avanzar de módulo: ${err.message}`)
      return
    }
    setConfirmandoAvance(null)
    setVersion((v) => v + 1)
  }

  if (cargando) {
    return (
      <PantallaEsqueleto />
    )
  }

  return (
    <div className="space-y-11 px-5 pt-[calc(3.5rem+env(safe-area-inset-top))]">
      <BotonVolver href="/panel" />

      <Encabezado
        sobretitulo="Gestión académica"
        titulo="Programas"
        descripcion={`${cohortes.length} en total`}
        accion={
          <button
            onClick={() => setCreando((c) => !c)}
            className="rounded-lg bg-zr-blue px-5 py-3.5 text-sm font-bold text-white"
          >
            {creando ? 'Cancelar' : '+ Nueva'}
          </button>
        }
      />

      <Regla delay={60} />

      <NuevoCurso onCreado={(p) => {
        setProgramas((lista) => [...lista, p])
        // El módulo del curso se creó recién: se agrega a la lista para poder elegirlo como inicial.
        void createClient().from('modules').select('id, name, order_index, program_id').eq('program_id', p.id)
          .then(({ data }) => setModulos((lista) => [...lista, ...((data ?? []) as Modulo[])]))
        setProgramaId(p.id)
        setCreando(true)
        setCreada(`Curso "${p.name}" creado. Ahora ábrele su primer corte aquí abajo.`)
      }} />

      {creada && (
        <p className="rounded-lg border border-zr-success/30 bg-zr-success/12 px-4 py-3 text-sm font-medium text-zr-success">
          {creada}
        </p>
      )}

      {creando && (
        <div className="zr-card space-y-4 p-6">
          <div>
            <label className="mb-2 block text-sm font-semibold text-zr-text">Programa</label>
            <Select
              value={programaId ?? ''}
              onChange={(e) => setProgramaId(e.target.value || null)}
              className="w-full rounded-lg border border-zr-border bg-zr-bg px-4 py-3.5 text-base text-zr-text focus:border-zr-blue focus:outline-none"
            >
              {programas.map((p) => (
                <option key={p.id} value={p.id}>{p.tipo === 'curso' ? `Curso corto · ${p.name}` : p.name}</option>
              ))}
            </Select>
            <p className="mt-1.5 text-xs text-zr-text-muted">
              Define el prefijo del carnet de sus estudiantes (PTMA, PFTA o las siglas del curso).
            </p>
          </div>
          <div>
            <label className="mb-2 block text-sm font-semibold text-zr-text">Fecha de inicio</label>
            <input
              type="date"
              value={fechaInicioNueva}
              onChange={(e) => setFechaInicioNueva(e.target.value)}
              className="w-full rounded-lg border border-zr-border bg-zr-bg px-4 py-3.5 text-base text-zr-text focus:border-zr-blue focus:outline-none"
            />
            <p className="mt-1.5 text-xs text-zr-text-muted">
              El nombre (ej. PTMA-2026-III) y el número los pone el sistema a partir de la
              sede y esta fecha. Se puede renombrar después.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-2 block text-sm font-semibold text-zr-text">Sede</label>
              <Select
                value={sedeNueva}
                onChange={(e) => setSedeNueva(e.target.value)}
                className="w-full rounded-lg border border-zr-border bg-zr-bg px-4 py-3.5 text-base text-zr-text focus:border-zr-blue focus:outline-none"
              >
                <option value="">Sin asignar</option>
                {sedesConocidas.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
                <option value="__nueva__">Otra sede…</option>
              </Select>
            </div>
            <div>
              <label className="mb-2 block text-sm font-semibold text-zr-text">Turno</label>
              <Select
                value={turnoNueva}
                onChange={(e) => setTurnoNueva(e.target.value as 'mañana' | 'tarde')}
                className="w-full rounded-lg border border-zr-border bg-zr-bg px-4 py-3.5 text-base text-zr-text focus:border-zr-blue focus:outline-none"
              >
                <option value="mañana">Mañana</option>
                <option value="tarde">Tarde</option>
              </Select>
            </div>
          </div>
          {sedeNueva === '__nueva__' && (
            <input
              value={sedeLibre}
              onChange={(e) => setSedeLibre(e.target.value)}
              placeholder="Nombre de la sede nueva"
              className="w-full rounded-lg border border-zr-border bg-zr-bg px-4 py-3.5 text-base text-zr-text placeholder-zr-text-muted focus:border-zr-blue focus:outline-none"
            />
          )}
          <div>
            <label className="mb-2 block text-sm font-semibold text-zr-text">Ubicación</label>
            <input
              value={ubicacionNueva}
              onChange={(e) => setUbicacionNueva(e.target.value)}
              placeholder="Ej: Taller 2"
              className="w-full rounded-lg border border-zr-border bg-zr-bg px-4 py-3.5 text-base text-zr-text placeholder-zr-text-muted focus:border-zr-blue focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-2 block text-sm font-semibold text-zr-text">Días</label>
              <input
                value={diasNueva}
                onChange={(e) => setDiasNueva(e.target.value)}
                placeholder="Sábados"
                className="w-full rounded-lg border border-zr-border bg-zr-bg px-4 py-3.5 text-base text-zr-text placeholder-zr-text-muted focus:border-zr-blue focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-2 block text-sm font-semibold text-zr-text">Horario</label>
              <input
                value={horarioNueva}
                onChange={(e) => setHorarioNueva(e.target.value)}
                placeholder="9:00 a.m. – 12:00 p.m."
                className="w-full rounded-lg border border-zr-border bg-zr-bg px-4 py-3.5 text-base text-zr-text placeholder-zr-text-muted focus:border-zr-blue focus:outline-none"
              />
            </div>
          </div>
          <p className="-mt-1 text-xs text-zr-text-muted">
            Es lo que se imprime como &quot;Días y horario&quot; en la planilla del estudiante.
          </p>

          <div>
            <label className="mb-2 block text-sm font-semibold text-zr-text">Módulo inicial</label>
            <Select
              value={moduloNueva}
              onChange={(e) => setModuloNueva(e.target.value)}
              className="w-full rounded-lg border border-zr-border bg-zr-bg px-4 py-3.5 text-base text-zr-text focus:border-zr-blue focus:outline-none"
            >
              <option value="">Sin asignar</option>
              {modulos.filter((m) => m.program_id === programaId).map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </Select>
          </div>
          {error && <p className="text-sm font-medium text-zr-error">{error}</p>}

          <button
            onClick={crearCohorte}
            disabled={!programaId || !fechaInicioNueva || guardando}
            className="min-h-14 w-full rounded-lg bg-zr-blue text-base font-bold text-white disabled:opacity-40"
          >
            {guardando ? 'Creando…' : 'Crear programa'}
          </button>
        </div>
      )}

      {cohortes.length === 0 ? (
        <div className="zr-card p-8 text-center">
          <p className="text-base font-semibold text-zr-text">No hay programas todavía</p>
        </div>
      ) : (
        <Seccion numero={1} titulo="Todas" delay={120}>
          <div className="space-y-4">
            {cohortes.map((c) => (
              <div key={c.id} className="zr-card overflow-hidden">
                <div className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <button onClick={() => router.push(`/cohortes/${c.id}`)} className="text-left text-base font-semibold text-zr-text hover:text-zr-blue-mid">
                        {c.nombre} <span className="text-xs font-bold text-zr-blue-mid">· Abrir ficha ›</span>
                      </button>
                      <div className="mt-1.5"><EtiquetaSede sede={c.sede} turno={c.turno} /></div>
                      <p className="mt-1.5 text-sm text-zr-text-muted">{c.ubicacion ?? 'Sin ubicación'}</p>
                    </div>
                    <Etiqueta tono={c.estado === 'activa' ? 'exito' : 'neutro'}>{c.estado}</Etiqueta>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-4 border-t border-zr-border/60 pt-4">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-zr-text-muted">Módulo actual</p>
                      <p className="mt-1 text-sm font-medium text-zr-text">{c.moduloNombre ?? 'Sin asignar'}</p>
                    </div>
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-zr-text-muted">Estudiantes</p>
                      <p className="mt-1 text-sm font-medium text-zr-text">{c.estudiantes}</p>
                    </div>
                  </div>
                  {c.estado === 'activa' && c.moduloSinProfesor && (
                    <p className="mt-4 rounded-lg border border-zr-warning/40 bg-zr-warning/10 px-3 py-2 text-xs font-semibold text-zr-text">
                      Está cursando {c.moduloNombre} sin profesor asignado. Asígnalo en la ficha del corte.
                    </p>
                  )}
                  {c.estado === 'activa' && !c.moduloId && (
                    <p className="mt-4 rounded-lg border border-zr-warning/40 bg-zr-warning/10 px-3 py-2 text-xs font-semibold text-zr-text">
                      Esta cohorte está activa pero no tiene módulo actual: no habrá clase de hoy ni aparecerá en el QR hasta que le inicies un módulo.
                    </p>
                  )}
                </div>

                <div className="space-y-3 border-t border-zr-border bg-zr-bg/40 p-4">
                  <p className="text-xs text-zr-text-muted">
                    Los profesores se asignan por módulo dentro de la ficha del corte (Abrir ficha ›).
                  </p>

                  {confirmandoAvance === c.id ? (
                    <div className="space-y-2 rounded-lg border border-zr-warning/30 bg-zr-warning/10 p-3">
                      <p className="text-xs text-zr-text">
                        Esto cambia de golpe el contenido y los exámenes que ve todo el
                        programa. ¿Seguro?
                      </p>
                      <select
                        id={`avance-${c.id}`}
                        defaultValue=""
                        className="w-full rounded-lg border border-zr-border bg-zr-surface px-3 py-2.5 text-sm text-zr-text"
                      >
                        <option value="" disabled>Elige el módulo siguiente</option>
                        {modulos.filter((m) => m.program_id === c.programaId).map((m) => (
                          <option key={m.id} value={m.id}>{m.name}</option>
                        ))}
                      </select>
                      <div className="flex gap-2">
                        <button
                          onClick={() => setConfirmandoAvance(null)}
                          className="flex-1 rounded-lg border border-zr-border py-2.5 text-sm font-semibold text-zr-text"
                        >
                          Cancelar
                        </button>
                        <button
                          onClick={() => {
                            const sel = document.getElementById(`avance-${c.id}`) as HTMLSelectElement
                            if (sel.value) avanzarModulo(c.id, sel.value)
                          }}
                          className="flex-1 rounded-lg bg-zr-warning py-2.5 text-sm font-bold text-zr-bg"
                        >
                          Confirmar
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      onClick={() => setConfirmandoAvance(c.id)}
                      className="min-h-12 w-full rounded-lg border border-zr-border text-sm font-semibold text-zr-text"
                    >
                      Avanzar de módulo
                    </button>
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
