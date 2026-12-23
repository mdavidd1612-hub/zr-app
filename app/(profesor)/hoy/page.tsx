'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { PantallaEsqueleto } from '@/components/ui/Esqueleto'
import { useEsqueletoVisible } from '@/lib/useEsqueletoVisible'
import { Encabezado, Seccion, Regla } from '@/components/ui/Editorial'
import {
  IconoBirrete,
  IconoCalendario,
  IconoCalificar,
  IconoCheck,
  IconoComunicado,
  IconoDuda,
  IconoEstudiantes,
  IconoExamen,
  IconoLapiz,
  IconoNotas,
  IconoTaza,
} from '@/components/ui/Iconos'
import { BotonAyudaFuncion } from '@/components/ui/BotonAyudaFuncion'
import { fijarContextoDocente, type EstadoModulo } from '@/components/ui/ContextoDocente'
import { saludoCercano } from '@/lib/saludo'
import { esAdmin } from '@/lib/auth-helpers'
import { leerCohorteVistaRecorridoCookie } from '@/lib/vista-recorrido'
import type { UserRole } from '@/lib/types'

interface SesionClase {
  id: string
  fecha: string
  cohortId: string
  cohorteNombre: string
  moduleId: string | null
  modulo: string
  taller: string | null
  sede: string | null
  horario: string
  esHoy: boolean
}

interface EstudianteAsistencia {
  id: string
  nombre: string
  cedula: string
  presente: boolean
  horaLlegada: string | null
  tarde: boolean
}

interface ModuloAsignado {
  cohortId: string
  cohorteNombre: string
  sede: string | null
  moduleId: string
  moduloNombre: string
  moduloOrden: number
  estado: EstadoModulo
}

interface Pendiente {
  clave: string
  cantidad: number
  titulo: string
  detalle: string
  href: string
  tono: 'aviso' | 'azul'
}

const ETIQUETA_ESTADO_MOD: Record<EstadoModulo, { texto: string; clase: string } | null> = {
  en_curso: { texto: 'En curso', clase: 'bg-zr-success/15 text-zr-success' },
  terminado: { texto: 'Cursado', clase: 'bg-zr-blue/15 text-zr-blue-light' },
  no_empezo: { texto: 'Próximo', clase: 'bg-zr-warning/15 text-zr-warning' },
  sin_calendario: null,
}

export default function Hoy() {
  const router = useRouter()
  const [cargando, setCargando] = useState(true)
  const [nombre, setNombre] = useState('')
  const [sesion, setSesion] = useState<SesionClase | null>(null)
  const [listaAsistencia, setListaAsistencia] = useState<EstudianteAsistencia[]>([])
  const [verListaAsistencia, setVerListaAsistencia] = useState(false)
  const [modulosAsignados, setModulosAsignados] = useState<ModuloAsignado[]>([])
  const [moduloFocoIdx, setModuloFocoIdx] = useState(0)
  const [pendientes, setPendientes] = useState<Pendiente[]>([])

  useEffect(() => {
    let vigente = true

    async function cargar() {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user || !vigente) return

      const { data: perfil } = await supabase
        .from('profiles')
        .select('full_name, role')
        .eq('id', user.id)
        .single()
      if (!vigente) return
      if (perfil) setNombre(perfil.full_name)

      const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Caracas' })
      const esRecorridoStaff = esAdmin(perfil?.role as UserRole | undefined)
      const cohorteElegida = esRecorridoStaff ? leerCohorteVistaRecorridoCookie() : null

      // 1) Próxima sesión o sesión de hoy
      const consultaSesiones = supabase
        .from('class_sessions')
        .select('id, session_date, cohort_id, module_id, cohorts(name, location, sede), modules(id, name)')
        .gte('session_date', hoy)
        .order('session_date', { ascending: true })
        .limit(1)

      const { data: sesiones } = cohorteElegida
        ? await consultaSesiones.eq('cohort_id', cohorteElegida)
        : await consultaSesiones

      const s = sesiones?.[0] as unknown as {
        id: string
        session_date: string
        cohort_id: string
        module_id: string | null
        cohorts: { name: string; location: string | null; sede: string | null } | null
        modules: { id: string; name: string } | null
      } | undefined

      if (s && vigente) {
        const partes = (s.cohorts?.name ?? '').split('·')
        const nombreCohorteBase = partes[0]?.trim() || (s.cohorts?.name ?? 'Cohorte')
        const horario = partes.length > 1 ? partes.slice(1).join('·').trim() : ''

        setSesion({
          id: s.id,
          fecha: s.session_date,
          cohortId: s.cohort_id,
          cohorteNombre: nombreCohorteBase,
          moduleId: s.modules?.id ?? s.module_id ?? null,
          modulo: s.modules?.name ?? 'Módulo',
          taller: s.cohorts?.location ?? null,
          sede: s.cohorts?.sede ?? null,
          horario,
          esHoy: s.session_date === hoy,
        })

        // Estudiantes inscritos + eventos de asistencia de esta sesión
        const [{ data: alumnos }, { data: eventos }] = await Promise.all([
          supabase
            .from('students')
            .select('id, profiles!students_id_fkey(full_name, cedula)')
            .eq('cohort_id', s.cohort_id),
          supabase
            .from('attendance_events')
            .select('student_id, checked_in_at, is_late')
            .eq('session_id', s.id),
        ])

        if (vigente) {
          const mapaEventos = new Map(
            ((eventos ?? []) as unknown as { student_id: string; checked_in_at: string | null; is_late: boolean | null }[])
              .map((ev) => [ev.student_id, ev]),
          )

          const lista: EstudianteAsistencia[] = (
            (alumnos ?? []) as unknown as { id: string; profiles: { full_name: string; cedula: string } | null }[]
          )
            .map((al) => {
              const ev = mapaEventos.get(al.id)
              const hora = ev?.checked_in_at
                ? new Date(ev.checked_in_at).toLocaleTimeString('es-VE', {
                    hour: '2-digit',
                    minute: '2-digit',
                    timeZone: 'America/Caracas',
                  })
                : null
              return {
                id: al.id,
                nombre: al.profiles?.full_name ?? 'Estudiante',
                cedula: al.profiles?.cedula ?? '',
                presente: Boolean(ev),
                horaLlegada: hora,
                tarde: Boolean(ev?.is_late),
              }
            })
            .sort((a, b) => Number(b.presente) - Number(a.presente) || a.nombre.localeCompare(b.nombre, 'es'))

          setListaAsistencia(lista)
        }
      }

      // 2) Todos los módulos asignados al profesor (o los de la cohorte en recorrido)
      const { data: paresRpc } = await supabase.rpc('mis_asignaciones_docente')
      let asignados = (paresRpc ?? []) as unknown as { cohort_id: string; module_id: string }[]

      if (esRecorridoStaff && cohorteElegida) {
        const filtrados = asignados.filter((p) => p.cohort_id === cohorteElegida)
        if (filtrados.length > 0) {
          asignados = filtrados
        } else if (s?.module_id) {
          asignados = [{ cohort_id: s.cohort_id, module_id: s.module_id }]
        }
      }

      if (asignados.length > 0 && vigente) {
        const recorte = asignados.slice(0, 20)
        const idsMod = [...new Set(recorte.map((p) => p.module_id))]
        const idsCoh = [...new Set(recorte.map((p) => p.cohort_id))]

        // En vez de 12 llamadas RPC separadas (waterfall), leemos en 1 solo batch
        // modules, cohorts y cohort_module_calendar para calcular el estado al instante.
        const [{ data: mods }, { data: cohs }, { data: cals }] = await Promise.all([
          idsMod.length
            ? supabase.from('modules').select('id, name, order_index').in('id', idsMod)
            : Promise.resolve({ data: [] }),
          idsCoh.length
            ? supabase.from('cohorts').select('id, name, sede, current_module_id').in('id', idsCoh)
            : Promise.resolve({ data: [] }),
          idsCoh.length
            ? supabase
                .from('cohort_module_calendar')
                .select('cohort_id, module_id, start_date, end_date')
                .in('cohort_id', idsCoh)
            : Promise.resolve({ data: [] }),
        ])

        if (vigente) {
          const modPor = new Map(
            ((mods ?? []) as unknown as { id: string; name: string; order_index: number }[]).map((m) => [m.id, m]),
          )
          const cohPor = new Map(
            ((cohs ?? []) as unknown as { id: string; name: string; sede: string | null; current_module_id: string | null }[]).map((c) => [c.id, c]),
          )
          const tramosPorPar = new Map<string, { minIni: string; maxFin: string }>()
          for (const t of (cals ?? []) as { cohort_id: string; module_id: string; start_date: string; end_date: string }[]) {
            const k = `${t.cohort_id}|${t.module_id}`
            const ya = tramosPorPar.get(k)
            tramosPorPar.set(k, {
              minIni: !ya || t.start_date < ya.minIni ? t.start_date : ya.minIni,
              maxFin: !ya || t.end_date > ya.maxFin ? t.end_date : ya.maxFin,
            })
          }

          const mapeados: ModuloAsignado[] = recorte
            .map((p) => {
              const m = modPor.get(p.module_id)
              const c = cohPor.get(p.cohort_id)
              if (!m || !c) return null
              const rango = tramosPorPar.get(`${p.cohort_id}|${p.module_id}`)
              let est: EstadoModulo = 'sin_calendario'
              if (c.current_module_id === p.module_id || (rango && rango.minIni <= hoy && hoy <= rango.maxFin)) {
                est = 'en_curso'
              } else if (rango && rango.maxFin < hoy) {
                est = 'terminado'
              } else if (rango && rango.minIni > hoy) {
                est = 'no_empezo'
              }
              return {
                cohortId: p.cohort_id,
                cohorteNombre: c.name,
                sede: c.sede,
                moduleId: p.module_id,
                moduloNombre: m.name,
                moduloOrden: m.order_index,
                estado: est,
              }
            })
            .filter((x): x is ModuloAsignado => x !== null)
            .sort(
              (a, b) =>
                Number(b.estado === 'en_curso') - Number(a.estado === 'en_curso') ||
                a.cohorteNombre.localeCompare(b.cohorteNombre, 'es') ||
                a.moduloOrden - b.moduloOrden,
            )

          setModulosAsignados(mapeados)
        }
      }

      // 3) Bandeja de pendientes accionables del profesor
      const [{ data: intentos }, { data: entregas }, { count: dudas }, { count: apelaciones }] = await Promise.all([
        supabase
          .from('exam_attempts')
          .select('exam_id, exams!inner(id)')
          .eq('status', 'entregado')
          .order('submitted_at', { ascending: false })
          .limit(200),
        supabase
          .from('submissions')
          .select('assignment_id')
          .is('grade', null)
          .order('submitted_at', { ascending: false })
          .limit(200),
        supabase.from('doubts').select('id', { count: 'exact', head: true }).eq('status', 'abierta'),
        supabase
          .from('exam_rehabilitation_requests' as never)
          .select('id', { count: 'exact', head: true })
          .eq('status', 'pendiente'),
      ])

      if (vigente) {
        const lista: Pendiente[] = []
        const nIntentos = intentos?.length ?? 0
        if (nIntentos > 0) {
          lista.push({
            clave: 'examenes',
            cantidad: nIntentos,
            titulo: nIntentos === 1 ? 'Examen por corregir' : 'Exámenes por corregir',
            detalle: 'Respuestas abiertas esperando tu calificación.',
            href: `/calificar/${intentos![0].exam_id}`,
            tono: 'aviso',
          })
        }
        const nEntregas = entregas?.length ?? 0
        if (nEntregas > 0) {
          lista.push({
            clave: 'tareas',
            cantidad: nEntregas,
            titulo: nEntregas === 1 ? 'Tarea sin calificar' : 'Tareas sin calificar',
            detalle: 'Entregas enviadas por estudiantes pendientes de nota.',
            href: `/unidades-docente/tarea/${entregas![0].assignment_id}`,
            tono: 'aviso',
          })
        }
        if ((dudas ?? 0) > 0) {
          lista.push({
            clave: 'dudas',
            cantidad: dudas ?? 0,
            titulo: dudas === 1 ? 'Duda abierta' : 'Dudas abiertas',
            detalle: 'Preguntas de tus estudiantes listas para responder.',
            href: '/dudas-docente',
            tono: 'azul',
          })
        }
        if ((apelaciones ?? 0) > 0) {
          lista.push({
            clave: 'apelaciones',
            cantidad: apelaciones ?? 0,
            titulo: apelaciones === 1 ? 'Apelación de examen' : 'Apelaciones de examen',
            detalle: 'Solicitudes para habilitar un nuevo intento.',
            href: '/rehabilitaciones',
            tono: 'aviso',
          })
        }
        setPendientes(lista)
        setCargando(false)
      }
    }

    void cargar()
    return () => {
      vigente = false
    }
  }, [])

  const mostrarEsqueleto = useEsqueletoVisible(cargando)
  if (mostrarEsqueleto) return <PantallaEsqueleto />

  function irConContexto(ruta: string, cohortId?: string | null, moduleId?: string | null) {
    if (cohortId) {
      fijarContextoDocente(cohortId, moduleId ?? undefined)
    }
    router.push(ruta)
  }

  const inscritos = listaAsistencia.length
  const presentes = listaAsistencia.filter((e) => e.presente).length
  const faltan = Math.max(inscritos - presentes, 0)
  const pctAsistencia = inscritos > 0 ? Math.round((presentes / inscritos) * 100) : 0

  const fechaLarga = sesion
    ? new Date(sesion.fecha + 'T12:00:00').toLocaleDateString('es-VE', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        timeZone: 'America/Caracas',
      })
    : ''

  const HERRAMIENTAS: {
    clave: string
    titulo: string
    subtitulo: string
    href: string
    Icono: typeof IconoBirrete
    destacado?: boolean
  }[] = [
    {
      clave: 'unidades',
      titulo: 'Unidades (Aula)',
      subtitulo: 'Materiales, PDFs y tareas',
      href: '/unidades-docente',
      Icono: IconoBirrete,
      destacado: true,
    },
    {
      clave: 'notas',
      titulo: 'Cargar notas',
      subtitulo: 'Calificar y publicar al grupo',
      href: sesion ? `/notas/${sesion.cohortId}${sesion.moduleId ? `?modulo=${sesion.moduleId}` : ''}` : '/notas-docente',
      Icono: IconoNotas,
      destacado: true,
    },
    {
      clave: 'evaluaciones',
      titulo: 'Evaluaciones (%)',
      subtitulo: 'Crear columnas y pesos',
      href: '/evaluaciones',
      Icono: IconoLapiz,
    },
    {
      clave: 'examenes',
      titulo: 'Exámenes virtuales',
      subtitulo: 'Publicar y corregir intentos',
      href: '/crear-examen',
      Icono: IconoExamen,
    },
    {
      clave: 'dudas',
      titulo: 'Dudas del grupo',
      subtitulo: 'Consultas y resumen semanal',
      href: '/dudas-docente',
      Icono: IconoDuda,
    },
    {
      clave: 'agenda',
      titulo: 'Agenda de clases',
      subtitulo: 'Calendario y salones',
      href: '/calendario-docente',
      Icono: IconoCalendario,
    },
    {
      clave: 'feedback',
      titulo: 'Feedback docente',
      subtitulo: 'Valoración del módulo',
      href: '/feedback-modulo-docente',
      Icono: IconoCalificar,
    },
    {
      clave: 'comunicados',
      titulo: 'Comunicados',
      subtitulo: 'Avisos oficiales ZR',
      href: '/comunicados',
      Icono: IconoComunicado,
    },
  ]

  return (
    <div className="space-y-8 px-5 pb-28 pt-[calc(3.5rem+env(safe-area-inset-top))]">
      <Encabezado
        sobretitulo="Panel del profesor"
        titulo={saludoCercano(nombre)}
        descripcion="Entra en un toque a tu clase de hoy, unidades del módulo, carga de notas y exámenes."
        accion={
          <BotonAyudaFuncion
            titulo="Panel del profesor"
            tourPasos={[
              {
                id: 'ayuda-prof-clase',
                ruta: '/hoy',
                targetId: 'tour-hoy-clase',
                titulo: 'Tu clase y acciones directas',
                texto: 'Desde esta tarjeta puedes abrir las unidades, cargar notas o desplegar la asistencia en vivo de tu clase.',
              },
            ]}
          />
        }
      />

      <Regla delay={60} />

      {/* =====================================================================
          1. TARJETA PRINCIPAL ACCIONABLE: CLASE DE HOY / PRÓXIMA CLASE + ASISTENCIA
         ===================================================================== */}
      <Seccion numero={1} titulo={sesion?.esHoy ? 'Tu clase de hoy' : 'Próxima sesión programada'} delay={100}>
        <div id="tour-hoy-clase">
          {!sesion ? (
            <div className="zr-card flex flex-col items-center gap-3 p-7 text-center">
              <p className="text-base font-bold text-zr-text">No tienes sesiones próximas en calendario</p>
              <p className="mx-auto max-w-md text-xs leading-relaxed text-zr-text-muted sm:text-sm">
                Igual puedes preparar tus unidades, revisar dudas o cargar notas de tus módulos asignados usando los accesos de abajo.
              </p>
              <div className="mt-1 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => router.push('/unidades-docente')}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-zr-blue px-4 text-xs font-bold text-white sm:text-sm"
                >
                  <IconoBirrete size={18} />
                  <span>Abrir Unidades</span>
                </button>
                <button
                  type="button"
                  onClick={() => router.push('/notas-docente')}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-zr-border bg-zr-bg px-4 text-xs font-bold text-zr-text sm:text-sm"
                >
                  <IconoNotas size={18} />
                  <span>Ir a Notas</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="zr-card overflow-hidden">
              {/* Cabecera del módulo y salón */}
              <div className="border-b border-white/10 bg-gradient-to-br from-zr-blue-deep via-zr-blue-deep to-zr-blue p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/75">
                    {fechaLarga}
                  </p>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      sesion.esHoy ? 'bg-emerald-400/20 text-emerald-200 ring-1 ring-emerald-300/30' : 'bg-white/15 text-white'
                    }`}
                  >
                    {sesion.esHoy ? '● Hoy en sede' : 'Programada'}
                  </span>
                </div>

                <h2 className="zr-display mt-2 break-words text-2xl text-white sm:text-3xl">
                  {sesion.modulo}
                </h2>
                <p className="mt-1 text-xs font-medium text-white/85 sm:text-sm">
                  {[
                    sesion.cohorteNombre,
                    sesion.sede,
                    sesion.taller ? `Salón / Taller: ${sesion.taller}` : null,
                    sesion.horario,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>

                {/* Botones directos contextualizados a ESTA clase (1 solo clic, sin volver a elegir módulo) */}
                <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <button
                    type="button"
                    onClick={() => irConContexto('/unidades-docente', sesion.cohortId, sesion.moduleId)}
                    className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-extrabold text-zr-blue-deep shadow-sm transition-transform active:scale-[0.99] sm:text-sm"
                  >
                    <IconoBirrete size={17} />
                    <span className="truncate">Unidades</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      irConContexto(
                        `/notas/${sesion.cohortId}${sesion.moduleId ? `?modulo=${sesion.moduleId}` : ''}`,
                        sesion.cohortId,
                        sesion.moduleId,
                      )
                    }
                    className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/12 px-3 py-2 text-xs font-bold text-white backdrop-blur-sm transition-colors hover:bg-white/20 sm:text-sm"
                  >
                    <IconoNotas size={17} />
                    <span className="truncate">Cargar notas</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => irConContexto('/crear-examen', sesion.cohortId, sesion.moduleId)}
                    className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/12 px-3 py-2 text-xs font-bold text-white backdrop-blur-sm transition-colors hover:bg-white/20 sm:text-sm"
                  >
                    <IconoExamen size={17} />
                    <span className="truncate">Exámenes</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => irConContexto('/dudas-docente', sesion.cohortId, sesion.moduleId)}
                    className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/12 px-3 py-2 text-xs font-bold text-white backdrop-blur-sm transition-colors hover:bg-white/20 sm:text-sm"
                  >
                    <IconoDuda size={17} />
                    <span className="truncate">Dudas</span>
                  </button>
                </div>
              </div>

              {/* Barra integrada de Asistencia en Vivo + Lista desplegable */}
              <div className="space-y-3 bg-zr-surface/70 p-4 sm:px-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-4">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-zr-text-muted">
                        Asistencia en vivo
                      </p>
                      <p className="mt-0.5 text-sm font-bold text-zr-text">
                        <span className="cifra text-base text-zr-success">{presentes}</span> llegaron ·{' '}
                        <span className="cifra text-base text-zr-text-muted">{faltan}</span> faltan{' '}
                        <span className="text-xs font-normal text-zr-text-muted">({inscritos} inscritos)</span>
                      </p>
                    </div>
                  </div>

                  {inscritos > 0 && (
                    <button
                      type="button"
                      onClick={() => setVerListaAsistencia((v) => !v)}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-zr-border bg-zr-bg px-3.5 py-2 text-xs font-bold text-zr-blue-light transition-colors hover:border-zr-blue"
                    >
                      <IconoEstudiantes size={15} />
                      <span>{verListaAsistencia ? 'Ocultar lista' : 'Ver lista del grupo'}</span>
                    </button>
                  )}
                </div>

                {inscritos > 0 && (
                  <div className="h-2 w-full overflow-hidden rounded-full bg-zr-bg">
                    <div
                      className="h-full rounded-full bg-zr-success transition-all duration-500"
                      style={{ width: `${pctAsistencia}%` }}
                    />
                  </div>
                )}

                <p className="text-xs text-zr-text-muted">
                  Se marca automáticamente cuando el estudiante escanea el QR en recepción.
                </p>

                {verListaAsistencia && inscritos > 0 && (
                  <div className="mt-2 max-h-64 divide-y divide-zr-border/60 overflow-y-auto rounded-xl border border-zr-border bg-zr-bg/75">
                    {listaAsistencia.map((est) => (
                      <div key={est.id} className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-zr-text">{est.nombre}</p>
                          {est.cedula && <p className="tabular-nums text-[11px] text-zr-text-muted">{est.cedula}</p>}
                        </div>
                        {est.presente ? (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-zr-success/15 px-2.5 py-1 font-bold text-zr-success">
                            <IconoCheck size={13} />
                            <span>{est.horaLlegada ?? 'Presente'}{est.tarde ? ' · Tarde' : ''}</span>
                          </span>
                        ) : (
                          <span className="shrink-0 rounded-full bg-zr-surface px-2.5 py-1 font-medium text-zr-text-muted">
                            Pendiente
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </Seccion>

      {/* =====================================================================
          2. PENDIENTES POR ATENDER + TICKET DE REFRIGERIO DEL DÍA
         ===================================================================== */}
      {(sesion?.esHoy || pendientes.length > 0) && (
        <Seccion numero={2} titulo="Por atender ahora" delay={150}>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {sesion?.esHoy && (
              <button
                type="button"
                onClick={() => router.push('/refrigerio')}
                className="zr-card flex items-center justify-between gap-3 border-zr-blue/45 bg-zr-blue/15 p-4 text-left transition-colors hover:border-zr-blue"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-zr-blue text-white">
                    <IconoTaza size={20} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-zr-blue-light">
                      ZR Coffee · Clase hoy
                    </p>
                    <p className="truncate text-sm font-bold text-zr-text">Reclamar mi refrigerio</p>
                    <p className="truncate text-xs text-zr-text-muted">Escanea el QR en cantina</p>
                  </div>
                </div>
                <span className="shrink-0 rounded-lg bg-zr-blue/25 px-2.5 py-1 text-xs font-bold text-zr-blue-light">
                  Escanear →
                </span>
              </button>
            )}

            {pendientes.map((p) => (
              <button
                key={p.clave}
                type="button"
                onClick={() => router.push(p.href)}
                className="zr-card flex items-center gap-3.5 p-4 text-left transition-colors hover:border-zr-blue/50"
              >
                <span
                  className={`cifra flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-base font-extrabold ${
                    p.tono === 'aviso'
                      ? 'bg-zr-warning/15 text-zr-warning'
                      : 'bg-zr-blue/15 text-zr-blue-light'
                  }`}
                >
                  {p.cantidad > 99 ? '99+' : p.cantidad}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold text-zr-text">{p.titulo}</span>
                  <span className="mt-0.5 line-clamp-1 text-xs text-zr-text-muted">{p.detalle}</span>
                </span>
                <span className="shrink-0 text-lg text-zr-text-muted">›</span>
              </button>
            ))}
          </div>
        </Seccion>
      )}

      {/* =====================================================================
          3. HERRAMIENTAS DOCENTES BIEN DISTRIBUIDAS (MÓVIL Y ESCRITORIO)
         ===================================================================== */}
      <Seccion
        numero={sesion?.esHoy || pendientes.length > 0 ? 3 : 2}
        titulo="Herramientas del profesor"
        delay={200}
      >
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
          {HERRAMIENTAS.map((h) => (
            <button
              key={h.clave}
              type="button"
              onClick={() => {
                const modActivo = modulosAsignados[moduloFocoIdx] ?? modulosAsignados[0]
                irConContexto(
                  h.href,
                  sesion?.cohortId ?? modActivo?.cohortId ?? null,
                  sesion?.moduleId ?? modActivo?.moduleId ?? null,
                )
              }}
              className={`zr-card flex min-h-[88px] flex-col justify-between gap-2.5 p-3.5 text-left transition-all hover:border-zr-blue/55 active:scale-[0.99] ${
                h.destacado ? 'border-zr-blue/35 bg-zr-blue/[0.07]' : ''
              }`}
            >
              <span
                className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                  h.destacado ? 'bg-zr-blue text-white' : 'bg-zr-blue/12 text-zr-blue-light'
                }`}
              >
                <h.Icono size={18} />
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-zr-text sm:text-sm">{h.titulo}</p>
                <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-zr-text-muted">
                  {h.subtitulo}
                </p>
              </div>
            </button>
          ))}
        </div>
      </Seccion>

      {/* =====================================================================
          4. SELECTOR COMPACTO DE MÓDULO ACTIVO (SIN MURO DE TARJETAS ABAJO)
         ===================================================================== */}
      {modulosAsignados.length > 0 && (() => {
        const idxSeguro = Math.min(moduloFocoIdx, modulosAsignados.length - 1)
        const foco = modulosAsignados[idxSeguro]
        const badge = foco ? ETIQUETA_ESTADO_MOD[foco.estado] : null
        const enCurso = modulosAsignados.filter((m) => m.estado === 'en_curso')
        const otros = modulosAsignados.filter((m) => m.estado !== 'en_curso')

        return (
          <Seccion
            numero={sesion?.esHoy || pendientes.length > 0 ? 4 : 3}
            titulo="Módulo de trabajo rápido"
            delay={250}
          >
            <div className="zr-card space-y-3.5 p-4 sm:p-5">
              {/* Píldoras horizontales solo para los módulos EN CURSO (si hay más de 1) */}
              {enCurso.length > 1 && (
                <div className="flex flex-wrap gap-1.5">
                  {enCurso.map((m) => {
                    const realIdx = modulosAsignados.findIndex(
                      (x) => x.cohortId === m.cohortId && x.moduleId === m.moduleId,
                    )
                    const activo = realIdx === idxSeguro
                    return (
                      <button
                        key={`${m.cohortId}-${m.moduleId}`}
                        type="button"
                        onClick={() => setModuloFocoIdx(realIdx)}
                        className={`min-h-9 rounded-full border px-3 text-xs font-bold transition-colors ${
                          activo
                            ? 'border-zr-blue bg-zr-blue text-white'
                            : 'border-zr-border bg-zr-bg/60 text-zr-text-muted hover:text-zr-text'
                        }`}
                      >
                        {m.cohorteNombre} · Mód. {m.moduloOrden}
                      </button>
                    )
                  })}
                </div>
              )}

              {foco && (
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-zr-text-muted">
                        {foco.cohorteNombre}
                        {foco.sede ? ` · ${foco.sede}` : ''}
                      </span>
                      {badge && (
                        <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${badge.clase}`}>
                          {badge.texto}
                        </span>
                      )}
                    </div>
                    <p className="text-base font-bold text-zr-text">
                      Módulo {foco.moduloOrden} · {foco.moduloNombre}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => irConContexto('/unidades-docente', foco.cohortId, foco.moduleId)}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-zr-blue px-4 text-xs font-bold text-white"
                    >
                      <IconoBirrete size={15} />
                      <span>Abrir unidades</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        irConContexto(`/notas/${foco.cohortId}?modulo=${foco.moduleId}`, foco.cohortId, foco.moduleId)
                      }
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-zr-border bg-zr-bg px-4 text-xs font-bold text-zr-text hover:border-zr-blue"
                    >
                      <IconoNotas size={15} />
                      <span>Planilla de notas</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Selector desplegable discreto para módulos próximos o ya cursados */}
              {otros.length > 0 && (
                <details className="border-t border-zr-border/60 pt-3">
                  <summary className="cursor-pointer list-none text-xs font-bold text-zr-blue-mid hover:underline">
                    Cambiar a otro módulo próximo o cursado ({otros.length} más) ▾
                  </summary>
                  <div className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {otros.map((m) => {
                      const realIdx = modulosAsignados.findIndex(
                        (x) => x.cohortId === m.cohortId && x.moduleId === m.moduleId,
                      )
                      const b = ETIQUETA_ESTADO_MOD[m.estado]
                      return (
                        <button
                          key={`${m.cohortId}-${m.moduleId}`}
                          type="button"
                          onClick={() => setModuloFocoIdx(realIdx)}
                          className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition-colors ${
                            realIdx === idxSeguro
                              ? 'border-zr-blue bg-zr-blue/15 text-zr-text'
                              : 'border-zr-border/60 bg-zr-bg/50 text-zr-text-muted hover:text-zr-text'
                          }`}
                        >
                          <span className="truncate font-semibold">
                            {m.cohorteNombre} · Mód. {m.moduloOrden} ({m.moduloNombre})
                          </span>
                          {b && (
                            <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${b.clase}`}>
                              {b.texto}
                            </span>
                          )}
                        </button>
                      )
                    })}
                  </div>
                </details>
              )}
            </div>
          </Seccion>
        )
      })()}
    </div>
  )
}
