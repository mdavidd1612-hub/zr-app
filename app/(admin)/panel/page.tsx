'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Seccion, SeccionColegable, Regla, Dato } from '@/components/ui/Editorial'
import { TarjetaHero } from '@/components/ui/TarjetaHero'
import {
  IconoEstudiantes, IconoNotas, IconoPanel, IconoPersonal, IconoExamen, IconoDocumento,
  IconoCalendario, IconoCarnet, IconoCalificar, IconoBirrete, IconoLibro, IconoFinanzas,
  IconoMonitoreo, IconoSalon, IconoTaza, IconoProgreso, IconoDuda, IconoAjustes,
} from '@/components/ui/Iconos'
import { esDireccionAcademica } from '@/lib/auth-helpers'
import { leerSimulacionSabado } from '@/lib/demo-sabado'
import { activarVistaRecorrido, leerVistaRecorridoCookie, type VistaRecorrido } from '@/lib/vista-recorrido'
import { saludoCercano } from '@/lib/saludo'
import { ordenarCohortesPorPrioridad } from '@/lib/cohortes'
import type { UserRole } from '@/lib/types'
import { PantallaEsqueleto } from '@/components/ui/Esqueleto'

interface CohorteParaRecorrido {
  id: string
  name: string
  programId: string
  moduloActualId: string | null
  moduloNombre: string | null
  moduloOrden: number | null
}

interface ModuloParaRecorrido {
  id: string
  nombre: string
  orden: number
  esActual: boolean
}

interface SesionHoy {
  sessionId: string
  cohorteNombre: string
  registrados: number
  total: number
}

// Fase 0 (docs/15_FASE0_PLAN_ADMIN.md, Sprint A): Cohortes y Reportes se
// retiran de los accesos (código intacto, se retoman después).
//
// "Material" se quitó de aquí (pedido explícito del coordinador, sept.
// 2026): pasa a ACCESOS_DIRECCION, exclusivo de Dirección Académica y
// super_admin.
const ACCESOS = [
  { href: '/estudiantes',     titulo: 'Estudiantes',      sub: 'Ver y gestionar registros',  Icono: IconoEstudiantes },
  { href: '/asistencias',     titulo: 'Asistencia',       sub: 'Por programa, en vivo',        Icono: IconoCalendario },
  { href: '/qr',              titulo: 'QR de asistencia', sub: 'Mostrar en pantalla',          Icono: IconoCarnet },
  { href: '/inscribir',       titulo: 'Inscribir',        sub: 'Registrar un estudiante nuevo', Icono: IconoEstudiantes },
]

// Exclusivo de Dirección Académica y super_admin: profesores, notas y
// evaluaciones de CUALQUIER cohorte (no solo la propia), y Material.
//
// "Solicitudes de profesor" (auto-registro + aprobación) se quitó: la única
// vía real para que exista personal es /personal (dado de alta directo por
// Dirección Académica/super_admin) — ese flujo de solicitud nunca se llegó
// a construir del lado del estudiante y quedaba como un enlace muerto.
const ACCESOS_DIRECCION = [
  { href: '/unidades-docente',     titulo: 'Unidades',                sub: 'Aula Virtual: material, exámenes y tareas por unidad', Icono: IconoBirrete },
  { href: '/personal',             titulo: 'Personal',                sub: 'Profesores y administradores',      Icono: IconoPersonal },
  { href: '/material',             titulo: 'Biblioteca de módulos',   sub: 'Banco reutilizable de material por módulo', Icono: IconoLibro },
  { href: '/notas-academicas',     titulo: 'Notas',                   sub: 'Calificaciones de cualquier programa', Icono: IconoNotas },
  { href: '/examenes-academicos',  titulo: 'Exámenes',                sub: 'Supervisar evaluaciones',           Icono: IconoExamen },
  { href: '/dudas-docente',        titulo: 'Dudas',                   sub: 'Dudas de los estudiantes por módulo', Icono: IconoDuda },
]

const ACCESO_PERSONAL = { href: '/personal', titulo: 'Personal', sub: 'Crear y gestionar cuentas del personal', Icono: IconoPersonal }

const ACCESOS_FINANZAS = [
  { href: '/finanzas',              titulo: 'ZR Cash · Finanzas',         sub: 'Pagos BCV, captures, solvencia y cuotas 0%', Icono: IconoFinanzas },
  { href: '/zr-coffee/refrigerios', titulo: 'Estadísticas de refrigerios', sub: 'Entregas, consumo y reportes de ZR Coffee', Icono: IconoTaza },
]

const ACCESOS_PROGRAMAS = [
  { href: '/cohortes',          titulo: 'Academia',   sub: 'Programas, módulos, sedes y salones',    Icono: IconoBirrete },
  { href: '/calendario-general', titulo: 'Calendario general', sub: 'Todas las clases de la semana, por hora', Icono: IconoCalendario },
  { href: '/feedback-modulos',  titulo: 'Feedback',   sub: 'Abrir y revisar el feedback de módulo',   Icono: IconoDuda },
  { href: '/monitoreo',         titulo: 'Salud de la app', sub: 'Flujos, bugs y métricas contra las metas', Icono: IconoMonitoreo },
]

const ACCESOS_SUPER = [
  { href: '/configuracion', titulo: 'Configuración', sub: 'Horarios, notas mínimas, textos y reglas de la academia', Icono: IconoAjustes },
]

// A pedido explícito del coordinador: entrar a recorrer la app como la ve
// cada rol, sin crear cuentas de prueba aparte. Quién ve cuál (reafirmado en
// audio posterior): administración → estudiante y ventas; dirección
// académica → estudiante y profesor; super_admin → las tres. No hay "vista
// de admin": super_admin ya ve ese mismo menú (y más) con su propia cuenta.
//
// `vista` es la cookie que activarVistaRecorrido() prende antes de navegar
// (lib/vista-recorrido.ts) — bug reportado por el coordinador: sin ella,
// proxy.ts no podía distinguir "elegí ver como estudiante" de "abrí la PWA
// de cero" (su start_url es "/", la misma ruta), así que administración
// siempre terminaba entrando derecho a la vista de estudiante en vez de a
// su panel.
const ACCESO_VENTAS =     { href: '/carga-ventas', titulo: 'Vista de Ventas',      sub: 'Recorrer la app como la ve un vendedor',   Icono: IconoEstudiantes, vista: 'vendedor' as VistaRecorrido }
const ACCESO_ESTUDIANTE = { href: '/',             titulo: 'Vista de Estudiante',  sub: 'Recorrer la app como la ve un estudiante', Icono: IconoBirrete,     vista: 'estudiante' as VistaRecorrido }
const ACCESO_PROFESOR =   { href: '/hoy',          titulo: 'Vista de Profesor',    sub: 'Recorrer la app como la ve un profesor',   Icono: IconoNotas,       vista: 'profesor' as VistaRecorrido }
const ACCESO_ADMIN =      { href: '/panel',        titulo: 'Vista de Administración', sub: 'Recorrer el panel logístico y financiero', Icono: IconoFinanzas,  vista: 'admin' as VistaRecorrido }
const ACCESO_DIRECCION =  { href: '/panel',        titulo: 'Vista de Dirección Académica', sub: 'Recorrer el panel académico',       Icono: IconoLibro,      vista: 'direccion_academica' as VistaRecorrido }
const ACCESO_ZR_COFFEE =  { href: '/zr-coffee',    titulo: 'Vista de ZR Coffee',   sub: 'Recorrer inventario y cantina',            Icono: IconoTaza,       vista: 'zr_coffee' as VistaRecorrido }

export default function Panel() {
  const router = useRouter()
  const [rol, setRol] = useState<UserRole | null>(null)
  const [nombre, setNombre] = useState('')
  const [sesionesHoy, setSesionesHoy] = useState<SesionHoy[]>([])
  const [cargando, setCargando] = useState(true)
  // Lo que espera acción (19-nov-2026): material por aprobar y estudiantes por validar.
  const [porAprobar, setPorAprobar] = useState(0)
  const [porValidar, setPorValidar] = useState(0)
  // PRUEBA TEMPORAL: interruptor de simulación de sábado, controlado desde
  // Perfil (docs/15_FASE0_PLAN_ADMIN.md). Ojo: la fecha que se usa para
  // BUSCAR las sesiones de hoy sigue siendo la real.
  const [simulado, setSimulado] = useState(false)
  // Selector de programa/módulo antes de entrar a Vista de Estudiante o de
  // Profesor (pedido explícito del coordinador, oct. 2026): sin esto, cada
  // pantalla de esa vista improvisaba su propia cohorte de prueba y se veía
  // "general" en vez de un programa concreto elegido a propósito.
  const [eligiendo, setEligiendo] = useState<{ vista: VistaRecorrido; destino: string } | null>(null)
  const [cohortesRecorrido, setCohortesRecorrido] = useState<CohorteParaRecorrido[] | null>(null)
  // Paso 2 (pedido explícito del coordinador, oct. 2026): con el programa ya
  // elegido, también se elige el módulo -- antes caía siempre al vigente.
  const [programaElegido, setProgramaElegido] = useState<CohorteParaRecorrido | null>(null)
  const [modulosRecorrido, setModulosRecorrido] = useState<ModuloParaRecorrido[] | null>(null)

  const hoy = new Date()
  const hoyISO = hoy.toLocaleDateString('en-CA', { timeZone: 'America/Caracas' })
  const esSabado = simulado || hoy.getDay() === 6 || sesionesHoy.length > 0

  useEffect(() => {
    const supabase = createClient()

    async function cargar() {
      setSimulado(leerSimulacionSabado())

      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.replace('/login')
        return
      }

      const { data: perfil } = await supabase.from('profiles').select('role, full_name').eq('id', user.id).single()
      const rolReal = (perfil?.role as UserRole) ?? null
      const vista = leerVistaRecorridoCookie()
      const rolEfectivo =
        rolReal === 'super_admin' && (vista === 'admin' || vista === 'direccion_academica')
          ? vista
          : rolReal
      setRol(rolEfectivo)
      setNombre(perfil?.full_name ?? '')

      const rolActual = rolEfectivo ?? undefined
      const [{ count: nAprobar }, { count: nValidar }] = await Promise.all([
        supabase.from('content_items').select('id', { count: 'exact', head: true }).eq('approval_status', 'pendiente'),
        rolActual === 'admin' || rolActual === 'super_admin'
          ? supabase.from('students').select('id', { count: 'exact', head: true }).is('validated_at', null)
          : Promise.resolve({ count: 0 }),
      ])
      setPorAprobar(nAprobar ?? 0)
      setPorValidar(nValidar ?? 0)

      // Fase 0 (docs/15_FASE0_PLAN_ADMIN.md, Sprint D): el sábado, calendario
      // de las sesiones de hoy, una tarjeta por cohorte, con registrados
      // (attendance_events de esa sesión) y faltan (estudiantes de la
      // cohorte que todavía no aparecen ahí).
      const { data: sesiones } = await supabase
        .from('class_sessions')
        .select('id, cohort_id, cohorts(name)')
        .eq('session_date', hoyISO)

      const filasSesion = (sesiones ?? []) as unknown as {
        id: string; cohort_id: string; cohorts: { name: string } | null
      }[]

      const conteos = await Promise.all(
        filasSesion.map(async (s) => {
          const [{ count: registrados }, { count: total }] = await Promise.all([
            supabase.from('attendance_events').select('id', { count: 'exact', head: true }).eq('session_id', s.id),
            supabase.from('students').select('id', { count: 'exact', head: true }).eq('cohort_id', s.cohort_id),
          ])
          return {
            sessionId: s.id,
            cohorteNombre: s.cohorts?.name ?? 'Programa',
            registrados: registrados ?? 0,
            total: total ?? 0,
          }
        }),
      )

      setSesionesHoy(conteos.sort((a, b) => a.cohorteNombre.localeCompare(b.cohorteNombre)))
      setCargando(false)
    }

    cargar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router])

  if (cargando) {
    return (
      <PantallaEsqueleto />
    )
  }

  return (
    <div className="space-y-11 px-5 pt-[calc(3.5rem+env(safe-area-inset-top))]">
      <header className="animate-rise space-y-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-zr-blue-mid">
            {rol === 'direccion_academica' ? 'Dirección Académica' : rol === 'super_admin' ? 'Super admin · Desarrolladores' : 'Administración · Logística y Finanzas'}
          </p>
          <h1 className="zr-display mt-2 text-2xl text-zr-text sm:text-3xl">
            {saludoCercano(nombre)}
          </h1>
        </div>

        {rol === 'super_admin' ? (
          <TarjetaHero
            sobretitulo="Control técnico"
            titulo="Salud del sistema y flujos"
            texto="Revisa métricas por programa/módulo, reportes de problemas de usuarios y el estado general de la app."
            accion="Abrir Salud de la app"
            onAccion={() => router.push('/monitoreo')}
            icono={<IconoMonitoreo size={24} />}
          />
        ) : rol === 'direccion_academica' ? (
          <TarjetaHero
            sobretitulo="Gestión académica"
            titulo={porAprobar > 0 ? `${porAprobar} material${porAprobar === 1 ? '' : 'es'} por aprobar` : 'Aula Virtual y Biblioteca'}
            texto={
              porAprobar > 0
                ? 'Hay material pendiente de revisión para que los estudiantes puedan verlo.'
                : 'Supervisa unidades, notas, profesores y la biblioteca reutilizable por módulo.'
            }
            accion={porAprobar > 0 ? 'Revisar material' : 'Ir a Unidades'}
            onAccion={() => router.push(porAprobar > 0 ? '/material' : '/unidades-docente')}
            icono={<IconoBirrete size={24} />}
          />
        ) : (
          <TarjetaHero
            sobretitulo={esSabado ? 'Operación del sábado' : 'Gestión operativa'}
            titulo={esSabado ? 'Asistencia y QR en vivo' : porValidar > 0 ? `${porValidar} estudiante${porValidar === 1 ? '' : 's'} por validar` : 'Control de estudiantes y finanzas'}
            texto={
              esSabado
                ? 'Muestra el QR en pantalla o consulta en vivo quiénes ya llegaron a clase.'
                : 'Gestiona inscripciones, solvencia, asistencia y estadísticas de refrigerios.'
            }
            accion={esSabado ? 'Mostrar QR' : porValidar > 0 ? 'Validar estudiantes' : 'Abrir Finanzas'}
            onAccion={() => router.push(esSabado ? '/qr' : porValidar > 0 ? '/estudiantes' : '/finanzas')}
            icono={esSabado ? <IconoCarnet size={24} /> : <IconoFinanzas size={24} />}
          />
        )}
      </header>

      {(porAprobar > 0 || porValidar > 0) && (
        <section className="animate-rise space-y-3">
          <p className="zr-eyebrow">Lo que te espera</p>
          <div className="space-y-2">
            {[
              porAprobar > 0 && { n: porAprobar, t: porAprobar === 1 ? 'Material por aprobar' : 'Materiales por aprobar', d: 'Los estudiantes no lo ven hasta que lo apruebes.', href: '/material' },
              porValidar > 0 && { n: porValidar, t: porValidar === 1 ? 'Estudiante por validar' : 'Estudiantes por validar', d: 'Revisa firma y pago para activarlos.', href: '/estudiantes' },
            ].filter((x): x is { n: number; t: string; d: string; href: string } => Boolean(x)).map((p) => (
              <button
                key={p.href}
                onClick={() => router.push(p.href)}
                className="zr-card flex w-full items-center gap-4 p-4 text-left transition-colors hover:border-zr-blue/50"
              >
                <span className="cifra flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-zr-warning/15 text-lg font-bold text-zr-warning">
                  {p.n > 99 ? '99+' : p.n}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-zr-text">{p.t}</span>
                  <span className="mt-0.5 block text-xs text-zr-text-muted">{p.d}</span>
                </span>
                <span className="text-zr-text-muted">›</span>
              </button>
            ))}
          </div>
        </section>
      )}

      <Regla delay={60} />

      {/* Numeración de secciones: algunas son condicionales (sábado, dirección
          académica, super_admin), así que se cuenta en orden en vez de fijar
          números — evitaba que "Vista de recorrido" quedara con un número
          repetido o salteado según el rol. */}
      {(() => {
        let n = 0
        const nHoy = esSabado ? ++n : 0
        // Dirección ve estudiantes y asistencia (consulta) pero no inscribe
        // (pedido del coordinador, 17-nov-2026); inscribir es de Administración.
        const verOperativo = true
        const nEstudiantes = verOperativo ? ++n : 0
        const nFinanzas = (rol === 'admin' || rol === 'super_admin') ? ++n : 0
        const nDireccion = esDireccionAcademica(rol) ? ++n : 0
        const nProgramas = esDireccionAcademica(rol) ? ++n : 0
        const nSuper = rol === 'super_admin' ? ++n : 0
        // "Vista de recorrido" ya no aparece para administración normal
        // (pedido explícito del coordinador, sept. 2026) -- se queda solo
        // para dirección académica y super_admin.
        const nRecorrido = rol ? ++n : 0
        return (
          <>
            {esSabado && (
              <Seccion numero={nHoy} titulo={`Hoy, sábado ${hoy.getDate()}`} delay={120}>
                {sesionesHoy.length === 0 ? (
                  <div className="zr-card p-6">
                    <p className="text-sm text-zr-text-muted">No hay sesiones de clase programadas para hoy.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {sesionesHoy.map((s) => (
                      <div key={s.sessionId} className="zr-card p-5">
                        <p className="text-sm font-semibold text-zr-blue-mid">{s.cohorteNombre}</p>
                        <div className="mt-3 grid grid-cols-2 gap-3">
                          <Dato valor={s.registrados} etiqueta="Registrados" tono="exito" />
                          <Dato valor={Math.max(s.total - s.registrados, 0)} etiqueta="Faltan" tono="neutro" />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Seccion>
            )}

            {/* Agrupado por qué resuelve cada cosa, no una sola lista de once
                botones seguidos — a pedido explícito del coordinador ("no se
                explica para qué"). */}
            {rol === 'super_admin' ? (
              <>
                <GrupoAccesos
                  numero={1}
                  titulo="Control técnico y plataforma"
                  accesos={[
                    ...ACCESOS_SUPER,
                    { href: '/monitoreo', titulo: 'Salud de la app', sub: 'Flujos, bugs y métricas', Icono: IconoMonitoreo },
                    { href: '/personal', titulo: 'Personal y roles', sub: 'Crear y gestionar cuentas', Icono: IconoPersonal },
                    { href: '/unidades-docente', titulo: 'Unidades', sub: 'Aula Virtual y contenido', Icono: IconoBirrete },
                    { href: '/cohortes', titulo: 'Academia', sub: 'Programas, módulos y salones', Icono: IconoBirrete },
                  ]}
                  delay={180}
                />
                <GrupoAccesos
                  numero={2}
                  titulo="Operación y gestión (secundario)"
                  accesos={[
                    ...ACCESOS,
                    ...ACCESOS_FINANZAS,
                    ...ACCESOS_DIRECCION.filter((a) => a.href !== '/unidades-docente' && a.href !== '/personal'),
                    ...ACCESOS_PROGRAMAS.filter((a) => a.href !== '/cohortes' && a.href !== '/monitoreo'),
                  ]}
                  delay={220}
                  colegable
                />
              </>
            ) : esDireccionAcademica(rol) ? (
              <>
                <div id="tour-panel-accesos">
                  <GrupoAccesos numero={1} titulo="Dirección académica" accesos={ACCESOS_DIRECCION} delay={180} />
                </div>
                <GrupoAccesos
                  numero={2}
                  titulo="Programas, salones y seguimiento"
                  accesos={[
                    ...ACCESOS_PROGRAMAS,
                    ...ACCESOS.filter((a) => a.href !== '/inscribir'),
                  ]}
                  delay={220}
                  colegable
                />
              </>
            ) : (
              <>
                <div id="tour-panel-accesos">
                  <GrupoAccesos
                    numero={1}
                    titulo="Operación y finanzas"
                    accesos={[...ACCESOS, ...ACCESOS_FINANZAS]}
                    delay={180}
                  />
                </div>
                <GrupoAccesos numero={2} titulo="Personal" accesos={[ACCESO_PERSONAL]} delay={220} colegable />
              </>
            )}

            {rol && (
              <GrupoAccesos
                numero={3}
                titulo="Vista de recorrido"
                descripcion="Recorre la app como la ve cada rol, sin crear cuentas de prueba — sigues siendo tú."
                accesos={[
                  ACCESO_ESTUDIANTE,
                  ACCESO_PROFESOR,
                  ...(rol === 'super_admin' ? [ACCESO_DIRECCION, ACCESO_ADMIN] : []),
                  ...(rol === 'admin' || rol === 'super_admin' ? [ACCESO_VENTAS, ACCESO_ZR_COFFEE] : []),
                ]}
                delay={260}
                colegable={rol !== 'super_admin'}
                alElegirVista={(vista, destino) => {
                  if (vista === 'admin' || vista === 'direccion_academica' || vista === 'vendedor' || vista === 'zr_coffee') {
                    activarVistaRecorrido(vista)
                    window.location.assign(destino)
                    return
                  }
                  setEligiendo({ vista, destino })
                  setCohortesRecorrido(null)
                  setProgramaElegido(null)
                  setModulosRecorrido(null)
                  const supabase = createClient()
                  supabase
                    .from('cohorts')
                    .select('id, name, program_id, current_module_id, modules(name, order_index)')
                    .eq('status', 'activa')
                    .not('current_module_id', 'is', null)
                    .then(({ data }) => {
                      const filas = (data ?? []) as unknown as {
                        id: string; name: string; program_id: string; current_module_id: string
                        modules: { name: string; order_index: number } | null
                      }[]
                      setCohortesRecorrido(
                        ordenarCohortesPorPrioridad(filas).map((c) => ({
                          id: c.id,
                          name: c.name,
                          programId: c.program_id,
                          moduloActualId: c.current_module_id,
                          moduloNombre: c.modules?.name ?? null,
                          moduloOrden: c.modules?.order_index ?? null,
                        })),
                      )
                    })
                }}
              />
            )}
          </>
        )
      })()}

      {/* Selector de programa y módulo antes de entrar a Vista de Estudiante
          o de Profesor -- pedido explícito del coordinador, oct. 2026: ver
          nota en lib/vista-recorrido.ts. Obligatorio: no se cierra tocando
          afuera, solo eligiendo o cancelando. */}
      {eligiendo && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/45 backdrop-blur-md sm:items-center sm:p-5">
          <div
            role="dialog"
            aria-modal="true"
            className="max-h-[88dvh] w-full max-w-lg space-y-5 overflow-y-auto rounded-t-2xl border border-white/15 bg-zr-surface/95 p-6 pb-8 shadow-[0_16px_48px_rgba(0,0,0,0.55)] sm:rounded-2xl sm:pb-6"
          >
            {!programaElegido ? (
              <>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-zr-blue-mid">
                    {eligiendo.vista === 'estudiante' ? 'Vista de Estudiante' : 'Vista de Profesor'}
                  </p>
                  <h2 className="zr-display mt-2 text-xl text-zr-text">¿Qué programa quieres ver?</h2>
                  <p className="mt-1.5 text-sm text-zr-text-muted">
                    Después eliges el módulo — todas las pantallas de esta vista van a mostrar
                    justo eso.
                  </p>
                </div>

                {cohortesRecorrido === null ? (
                  <p className="py-6 text-center text-sm text-zr-text-muted">Cargando programas…</p>
                ) : cohortesRecorrido.length === 0 ? (
                  <p className="py-6 text-center text-sm text-zr-text-muted">
                    No hay ningún programa activo con módulo asignado todavía.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {cohortesRecorrido.map((c) => (
                      <button
                        key={c.id}
                        onClick={() => {
                          setProgramaElegido(c)
                          setModulosRecorrido(null)
                          createClient()
                            .from('modules')
                            .select('id, name, order_index')
                            .eq('program_id', c.programId)
                            .order('order_index')
                            .then(({ data }) => {
                              setModulosRecorrido(
                                (data ?? []).map((m) => ({
                                  id: m.id,
                                  nombre: m.name,
                                  orden: m.order_index,
                                  esActual: m.id === c.moduloActualId,
                                })),
                              )
                            })
                        }}
                        className="zr-card zr-card-interactive flex w-full items-center justify-between gap-3 p-4 text-left"
                      >
                        <div className="min-w-0">
                          <p className="text-base font-semibold text-zr-text">{c.name}</p>
                          {c.moduloNombre && (
                            <p className="mt-0.5 text-sm text-zr-text-muted">
                              Cursando ahora: módulo {c.moduloOrden} · {c.moduloNombre}
                            </p>
                          )}
                        </div>
                        <span className="shrink-0 text-zr-text-muted">›</span>
                      </button>
                    ))}
                  </div>
                )}

                <button
                  onClick={() => setEligiendo(null)}
                  className="flex min-h-12 w-full items-center justify-center rounded-lg border border-zr-border text-sm font-bold text-zr-text"
                >
                  Cancelar
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => { setProgramaElegido(null); setModulosRecorrido(null) }}
                  className="-ml-1 flex min-h-11 items-center gap-1.5 rounded-lg px-1 text-sm font-semibold text-zr-text-muted active:text-zr-text"
                >
                  ‹ Elegir otro programa
                </button>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-zr-blue-mid">
                    {eligiendo.vista === 'estudiante' ? 'Vista de Estudiante' : 'Vista de Profesor'}
                  </p>
                  <h2 className="zr-display mt-2 text-xl text-zr-text">¿Qué módulo quieres ver?</h2>
                  <p className="mt-1.5 text-sm text-zr-text-muted">{programaElegido.name}</p>
                </div>

                {modulosRecorrido === null ? (
                  <p className="py-6 text-center text-sm text-zr-text-muted">Cargando módulos…</p>
                ) : (
                  <div className="space-y-2.5">
                    {modulosRecorrido.map((m) => (
                      <button
                        key={m.id}
                        onClick={() => {
                          activarVistaRecorrido(eligiendo.vista, programaElegido.id, m.id)
                          router.push(eligiendo.destino)
                          setEligiendo(null)
                          setProgramaElegido(null)
                        }}
                        className="zr-card zr-card-interactive flex w-full items-center justify-between gap-3 p-4 text-left"
                      >
                        <div className="min-w-0">
                          <p className="text-base font-semibold text-zr-text">
                            Módulo {m.orden} · {m.nombre}
                          </p>
                          {m.esActual && (
                            <p className="mt-0.5 text-sm text-zr-blue-mid">Cursando ahora</p>
                          )}
                        </div>
                        <span className="shrink-0 text-zr-text-muted">›</span>
                      </button>
                    ))}
                  </div>
                )}

                <button
                  onClick={() => setEligiendo(null)}
                  className="flex min-h-12 w-full items-center justify-center rounded-lg border border-zr-border text-sm font-bold text-zr-text"
                >
                  Cancelar
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

interface Acceso {
  href: string
  titulo: string
  sub: string
  Icono: (p: { size?: number }) => React.ReactElement
  vista?: VistaRecorrido
}

function GrupoAccesos({
  numero, titulo, descripcion, accesos, delay, colegable = false, alElegirVista,
}: {
  numero: number; titulo: string; descripcion?: string; accesos: Acceso[]; delay: number; colegable?: boolean
  /** Solo para el grupo "Vista de recorrido": estudiante y profesor necesitan elegir
   *  programa/módulo antes de entrar (pedido del coordinador), ventas no. */
  alElegirVista?: (vista: VistaRecorrido, destino: string) => void
}) {
  const router = useRouter()
  const ContenedorSeccion = colegable ? SeccionColegable : Seccion
  return (
    <ContenedorSeccion numero={numero} titulo={titulo} delay={delay}>
      {descripcion && <p className="text-sm text-zr-text-muted">{descripcion}</p>}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {accesos.map((a) => {
          const esFinanzas = a.href === '/finanzas' && !a.vista
          return (
            <button
              key={`${a.href}-${a.vista ?? ''}`}
              onClick={() => {
                if (a.vista && a.vista !== 'vendedor' && alElegirVista) {
                  alElegirVista(a.vista, a.href)
                  return
                }
                if (a.vista) activarVistaRecorrido(a.vista)
                router.push(a.href)
              }}
              className={
                esFinanzas
                  ? 'group flex w-full items-center gap-4 rounded-[20px] border border-[#FFE600] bg-[#FFE600] p-5 text-left text-[#111111] shadow-[0_10px_28px_-10px_rgba(255,230,0,0.45)] transition-all hover:-translate-y-0.5 hover:bg-[#FFD900]'
                  : 'zr-card zr-card-interactive flex w-full items-center gap-4 p-5 text-left'
              }
            >
              {esFinanzas ? (
                <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#111111]/15 bg-[#111111]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/icon-zr-cash-192.png" alt="" width={44} height={44} className="h-full w-full object-cover" />
                </div>
              ) : (
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-zr-border text-zr-blue">
                  <a.Icono size={20} />
                </div>
              )}
              <div className="min-w-0">
                <p className={`text-base font-extrabold ${esFinanzas ? 'text-[#111111]' : 'font-semibold text-zr-text'}`}>
                  {a.titulo}
                </p>
                <p className={`mt-0.5 text-sm ${esFinanzas ? 'font-medium text-[#111111]/75' : 'text-zr-text-muted'}`}>
                  {a.sub}
                </p>
              </div>
            </button>
          )
        })}
      </div>
    </ContenedorSeccion>
  )
}
