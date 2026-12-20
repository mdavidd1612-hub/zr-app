'use client'

import { ELECTUDE_HABILITADO } from '@/lib/flags'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Seccion, Regla } from '@/components/ui/Editorial'
import { TarjetaHero } from '@/components/ui/TarjetaHero'
import { CASOS, diaSemanaISO, lunesDeLaSemana, fechaISO } from '@/lib/casos-fase0'
import { leerSimulacionSabado } from '@/lib/demo-sabado'
import { CASOS_HABILITADO } from '@/lib/flags'
import { IconoCarnet, IconoCheck, IconoCalendario, IconoDocumento, IconoBirrete, IconoDescarga, IconoFinanzas } from '@/components/ui/Iconos'
import { saludoCercano } from '@/lib/saludo'
import { esAdmin } from '@/lib/auth-helpers'
import { leerCohorteVistaRecorridoCookie, leerModuloVistaRecorridoCookie } from '@/lib/vista-recorrido'
import type { UserRole } from '@/lib/types'
import { PantallaEsqueleto } from '@/components/ui/Esqueleto'
import { useEsqueletoVisible } from '@/lib/useEsqueletoVisible'
import { esErrorDeRed, listarDescargas, mb, type UnidadGuardada } from '@/lib/offline-unidades'

interface ProximoSabado {
  sessionId: string
  fecha: string
  semana: number
  modulo: string
  competencia: string | null
  investigacion: string | null
}

interface Modulo {
  nombre: string
  descripcion: string | null
  competencias: string[] | null
}

const NOMBRE_DIA = ['', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']
const INICIAL_DIA = ['', 'L', 'M', 'X', 'J', 'V', 'S', 'D']

export default function Inicio() {
  const router = useRouter()
  const [nombre, setNombre] = useState('')
  const [proximo, setProximo] = useState<ProximoSabado | null>(null)
  const [modulo, setModulo] = useState<Modulo | null>(null)
  // Módulo virtual que cursa en paralelo (migración 223), p. ej. Inglés Técnico.
  const [virtual, setVirtual] = useState<{ id: string; nombre: string } | null>(null)
  const [cargando, setCargando] = useState(true)
  const [validado, setValidado] = useState(true)
  const [hechos, setHechos] = useState<Set<string>>(new Set())
  // PRUEBA TEMPORAL: interruptor de simulación de sábado, controlado desde
  // Perfil. Se lee de localStorage dentro de cargar(), como el resto del
  // estado — nunca directo en el cuerpo del efecto (ver Sprint 7 de
  // docs/14_FASE0_PLAN_SPRINTS.md, por qué eso rompe el lint).
  const [simulado, setSimulado] = useState(false)
  // Aviso de asistencia recién marcada (viene de /asistencia, ver ajuste
  // post-Sprint F de docs/15_FASE0_PLAN_ADMIN.md): apenas se lee, se borra
  // de sessionStorage y se autooculta solo, no hace falta que el estudiante
  // haga nada.
  const [avisoAsistencia, setAvisoAsistencia] = useState<'ok' | 'duplicado' | null>(null)
  // Pedido explícito del coordinador: después de tomar asistencia, el botón
  // seguía diciendo "Tomar asistencia" — confundía a quien no se acordaba
  // si ya había escaneado. El aviso de arriba se autooculta a los 3.5s; esto
  // deja la tarjeta en "Ya se registró tu asistencia" el resto del sábado.
  const [asistenciaHoy, setAsistenciaHoy] = useState(false)
  // Finanzas -- excepción explícita de Fase 1 (migración 115): si no está
  // solvente, el botón de asistencia se bloquea. El bloqueo real vive en el
  // servidor (checkin-session) -- esto solo evita la vuelta innecesaria por
  // la cámara cuando ya se sabe que va a fallar.
  const [noSolvente, setNoSolvente] = useState(false)
  const [avisoBloqueado, setAvisoBloqueado] = useState(false)
  // Feedback de módulo (pedido explícito del coordinador, sept. 2026): si
  // Dirección Académica abrió el formulario para la cohorte del estudiante y
  // todavía no lo respondió, se lo avisa aquí — si no, nunca se enteraría de
  // que existe.
  const [feedbackPendiente, setFeedbackPendiente] = useState<string | null>(null)
  // Insignia de calendario (pendiente de la reunión 7-nov-2026, §8.12): un
  // punto de color en "Calendario" y en "Revisar el material del módulo"
  // cuando hay algo (examen, tarea) con fecha dentro de las próximas 48h.
  const [hayPendienteCalendario, setHayPendienteCalendario] = useState(false)
  // "Lo que sigue": el próximo examen/tarea con fecha (tarjeta destacada).
  const [siguienteEvento, setSiguienteEvento] = useState<{ titulo: string; fecha: string; tipo: string } | null>(null)
  // "Lo próximo" (19-nov-2026, propuesta C): exámenes y entregas por venir de
  // todos sus módulos (presencial y virtual), en una sola lista.
  const [proximos, setProximos] = useState<{ id: string; titulo: string; fecha: string; tipo: string; modulo: string; moduloId: string }[]>([])
  const [modoSinConexion, setModoSinConexion] = useState(false)
  const [descargasLocales, setDescargasLocales] = useState<UnidadGuardada[]>([])
  const [avisosSinLeer, setAvisosSinLeer] = useState(0)

  const hoy = new Date()
  const hoyVE = hoy.toLocaleDateString('en-CA', { timeZone: 'America/Caracas' })
  const diaHoy = simulado ? 6 : diaSemanaISO(hoy)
  const lunes = lunesDeLaSemana(hoy)
  const esSabado = diaHoy === 6 || proximo?.fecha === hoyVE
  const casoHoy = CASOS[diaHoy]

  useEffect(() => {
    const supabase = createClient()

    async function cargar() {
      setSimulado(leerSimulacionSabado())

      try {
        const marca = sessionStorage.getItem('zr_asistencia_ok')
        if (marca === 'ok' || marca === 'duplicado') {
          setAvisoAsistencia(marca)
          sessionStorage.removeItem('zr_asistencia_ok')
          setTimeout(() => setAvisoAsistencia(null), 3500)
        }
      } catch {
        // sessionStorage puede fallar en modo privado; no es crítico.
      }

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setDescargasLocales(await listarDescargas().catch(() => []))
        setModoSinConexion(true)
        setCargando(false)
        return
      }

      const { data: { user }, error: errUser } = await supabase.auth.getUser()
      if (errUser && esErrorDeRed(errUser)) {
        setDescargasLocales(await listarDescargas().catch(() => []))
        setModoSinConexion(true)
        setCargando(false)
        return
      }
      if (!user) {
        router.replace('/login')
        return
      }

      const { data: perfil } = await supabase
        .from('profiles').select('full_name, role').eq('id', user.id).single()
      if (perfil) setNombre(perfil.full_name)

      const { data: estValidacion } = await supabase
        .from('students').select('validated_at, payment_status').eq('id', user.id).maybeSingle()
      setNoSolvente(estValidacion?.payment_status === 'no_solvente')
      // Vista de recorrido (a pedido explícito del coordinador: admin,
      // dirección académica y super_admin pueden recorrer esta vista) — esas
      // cuentas no tienen fila en `students`, así que sin esto se quedaban
      // atascadas viendo "Tu cuenta está siendo validada".
      const yaValidado = Boolean(estValidacion?.validated_at) || esAdmin(perfil?.role as UserRole | undefined)
      setValidado(yaValidado)

      // Sin validar todavía no tiene sentido cargar horario, módulo ni
      // casos — la cuenta apenas la creó ventas, puede que ni tenga cohorte
      // real asignada todavía.
      if (!yaValidado) {
        setCargando(false)
        return
      }

      const { data: prox } = await supabase
        .from('v_proximo_sabado')
        .select('*')
        .eq('student_id', user.id)
        .maybeSingle()

      if (prox) {
        setProximo({
          sessionId: prox.session_id!,
          fecha: prox.session_date!,
          semana: prox.week_number!,
          modulo: prox.module_name!,
          competencia: prox.sub_competency_name,
          investigacion: prox.pre_practice_description,
        })

        // Si la sesión de v_proximo_sabado es la de HOY, ya puede tener
        // asistencia marcada (el checkin no le quita status 'abierta' a la
        // sesión, así que sigue devolviéndola). RLS ya deja a cada
        // estudiante leer su propia fila (migración 012).
        if (prox.session_date === fechaISO(hoy)) {
          const { data: yaAsistio } = await supabase
            .from('attendance_events')
            .select('id')
            .eq('student_id', user.id)
            .eq('session_id', prox.session_id!)
            .maybeSingle()
          setAsistenciaHoy(Boolean(yaAsistio))
        }
      }

      // "Mi módulo" no depende de que haya guía digitalizada para el próximo
      // sábado (v_proximo_sabado puede venir vacía) — se lee directo de la
      // cohorte del estudiante, igual que hará la pantalla Mi módulo (Sprint 3).
      const { data: est } = await supabase
        .from('students')
        .select('cohort_id, cohorts(current_module_id)')
        .eq('id', user.id)
        .single()
      const filaEst = est as unknown as { cohort_id: string | null; cohorts: { current_module_id: string | null } | null } | null
      let moduloId = filaEst?.cohorts?.current_module_id

      // Feedback de módulo: solo para un estudiante real (con su propia
      // cohorte), nunca en vista de recorrido de administración.
      if (filaEst?.cohort_id && moduloId) {
        const [{ data: ventana }, { data: yaRespondio }] = await Promise.all([
          supabase.from('feedback_macro_windows').select('closed_at')
            .eq('cohort_id', filaEst.cohort_id).eq('module_id', moduloId).maybeSingle(),
          supabase.from('feedback_macro').select('id').eq('student_id', user.id).eq('module_id', moduloId).maybeSingle(),
        ])
        if (ventana && ventana.closed_at === null && !yaRespondio) {
          const { data: mod } = await supabase.from('modules').select('name').eq('id', moduloId).single()
          setFeedbackPendiente(mod?.name ?? 'tu módulo')
        }
      }

      // Vista de recorrido (admin, dirección académica y super_admin): no
      // tienen fila en `students`, así que no hay módulo propio que leer. Se
      // usa la cohorte que eligió en el panel antes de entrar (pedido
      // explícito del coordinador, oct. 2026 — ver lib/vista-recorrido.ts);
      // si entró directo sin elegir (enlace guardado, URL escrita a mano),
      // se cae al respaldo de siempre: la cohorte real más poblada que ya
      // tenga módulo asignado.
      if (!moduloId && esAdmin(perfil?.role as UserRole | undefined)) {
        // El módulo elegido explícitamente en el panel (pedido explícito del
        // coordinador, oct. 2026: "también por módulo", no solo por
        // programa) gana sobre el módulo vigente de la cohorte.
        const moduloElegido = leerModuloVistaRecorridoCookie()
        const cohorteElegida = leerCohorteVistaRecorridoCookie()
        if (moduloElegido) {
          moduloId = moduloElegido
        } else if (cohorteElegida) {
          const { data: coh } = await supabase
            .from('cohorts').select('current_module_id').eq('id', cohorteElegida).maybeSingle()
          moduloId = coh?.current_module_id ?? undefined
        }

        if (!moduloId) {
          const { data: cohortesConModulo } = await supabase
            .from('cohorts')
            .select('current_module_id, students(id)')
            .not('current_module_id', 'is', null)
            .eq('status', 'activa')

          const filas = (cohortesConModulo ?? []) as unknown as {
            current_module_id: string; students: { id: string }[] | null
          }[]
          const mejor = [...filas].sort((a, b) => (b.students?.length ?? 0) - (a.students?.length ?? 0))[0]
          if (mejor) moduloId = mejor.current_module_id
        }
      }

      let modulosVista: string[] = []
      if (moduloId) {
        const { data: mod } = await supabase
          .from('modules')
          .select('name, description, competencias')
          .eq('id', moduloId)
          .single()
        if (mod) setModulo({ nombre: mod.name, descripcion: mod.description, competencias: mod.competencias })
      }

      {
        const hoyISO = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Caracas' })
        // En vista de recorrido (staff) RLS deja ver todos los cortes: se acota
        // al corte elegido en el panel para que se vea igual que lo ve ese corte.
        const corteVista = filaEst?.cohort_id ?? leerCohorteVistaRecorridoCookie()
        let consulta = supabase
          .from('cohort_module_calendar')
          .select('module_id, modalidad, start_date, end_date, modules(name)' as 'start_date, end_date')
          .lte('start_date', hoyISO).gte('end_date', hoyISO)
        if (corteVista) consulta = consulta.eq('cohort_id', corteVista)
        const { data: cal } = await consulta
        const v = ((cal ?? []) as unknown as { module_id: string; modalidad?: string; modules: { name: string } | null }[])
          .find((k) => k.modalidad === 'virtual')
        setVirtual(v ? { id: v.module_id, nombre: v.modules?.name ?? 'Módulo virtual' } : null)
        modulosVista = [moduloId, v?.module_id].filter(Boolean) as string[]
      }

      // Qué días de esta semana ya se trabajaron. Fase 0 (Sprint 2) los
      // guardaba solo en el teléfono; ahora se lee de la base
      // (case_completions, ver Sprint D de docs/16_FASE0_PLAN_PROFESOR.md)
      // para que sea la misma verdad en cualquier dispositivo, y coincida
      // con lo que ve el profesor.
      const inicioSemana = fechaISO(lunes)
      const finSemana = fechaISO(new Date(lunes.getTime() + 5 * 86400000))
      const { data: completados } = await supabase
        .from('case_completions')
        .select('case_date')
        .eq('student_id', user.id)
        .gte('case_date', inicioSemana)
        .lte('case_date', finSemana)

      setHechos(new Set((completados ?? []).map((c) => c.case_date)))

      // Insignia de calendario: ¿hay algo (examen, tarea) con fecha en las
      // próximas 48h? RLS ya acota a su propio módulo (my_module_id()).
      const en48h = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString()
      const { data: proximoEvento } = await supabase
        .from('calendar_events')
        .select('id')
        .gte('event_at', new Date().toISOString())
        .lte('event_at', en48h)
        .limit(1)
      setHayPendienteCalendario((proximoEvento ?? []).length > 0)

      let consultaSigs = supabase
        .from('calendar_events')
        .select('source_id, module_id, title, event_at, source_type, modules(name)')
        .in('source_type', ['exam', 'assignment'])
        .gte('event_at', new Date().toISOString())
        .order('event_at', { ascending: true })
        .limit(5)
      // Staff en vista de recorrido: solo los módulos del corte que está mirando.
      if (!filaEst?.cohort_id && modulosVista.length) consultaSigs = consultaSigs.in('module_id', modulosVista)
      const { data: sigs } = await consultaSigs
      const filas = (sigs ?? []) as unknown as { source_id: string; module_id: string; title: string; event_at: string; source_type: string; modules: { name: string } | null }[]
      const sig = filas[0]
      setSiguienteEvento(sig ? { titulo: sig.title, fecha: sig.event_at, tipo: sig.source_type } : null)
      setProximos(filas.map((f) => ({
        id: f.source_id, titulo: f.title, fecha: f.event_at, tipo: f.source_type,
        modulo: f.modules?.name ?? '', moduloId: f.module_id,
      })))

      const { data: coms } = await supabase.rpc('listar_comunicados' as never)
      const listaComs = (coms ?? []) as unknown as { read_at: string | null }[]
      setAvisosSinLeer(listaComs.filter((c) => !c.read_at).length)

      setCargando(false)
    }

    cargar().catch(async () => {
      setDescargasLocales(await listarDescargas().catch(() => []))
      setModoSinConexion(true)
      setCargando(false)
    })
  }, [router])

  useEffect(() => {
    if (!avisoBloqueado) return
    const t = setTimeout(() => setAvisoBloqueado(false), 3500)
    return () => clearTimeout(t)
  }, [avisoBloqueado])

  const mostrarEsqueleto = useEsqueletoVisible(cargando)
  if (mostrarEsqueleto) {
    return <PantallaEsqueleto />
  }

  if (modoSinConexion) {
    return (
      <div className="min-h-dvh bg-zr-bg px-5 pb-28 pt-[calc(3.5rem+env(safe-area-inset-top))]">
        <div className="space-y-6">
          <TarjetaHero
            sobretitulo="Sin conexión"
            titulo="Material guardado"
            texto="No tienes internet ahora. Puedes abrir tus unidades descargadas sin conexión desde aquí."
            icono={<IconoDocumento size={24} />}
          />
          <Link
            href="/descargas"
            className="flex min-h-14 w-full items-center justify-center rounded-xl bg-zr-blue px-5 text-base font-bold text-white"
          >
            Ir a mis descargas ({descargasLocales.length})
          </Link>
          {descargasLocales.length > 0 && (
            <div className="space-y-3">
              {descargasLocales.map((u) => (
                <Link
                  key={u.unitId}
                  href={`/descargas?unidad=${encodeURIComponent(u.unitId)}`}
                  className="zr-card flex min-h-14 items-center justify-between gap-3 p-4"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-zr-text">{u.titulo}</p>
                    <p className="text-xs text-zr-text-muted">
                      {u.items.length} material{u.items.length === 1 ? '' : 'es'} · {mb(u.bytes)}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs font-bold text-zr-blue">Abrir ›</span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    )
  }

  if (!validado) {
    return (
      <div className="flex min-h-dvh flex-col justify-center bg-zr-bg px-5 pb-28">
        <div className="space-y-6 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-zr-border bg-zr-surface text-3xl">
            ⏳
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-zr-blue-mid">
              {nombre.split(' ')[0] || 'Bienvenido(a)'}
            </p>
            <h1 className="zr-display mt-2 text-3xl text-zr-text">Tu cuenta está siendo validada</h1>
          </div>
          <p className="mx-auto max-w-xs text-sm leading-relaxed text-zr-text-muted">
            Administración confirma tu inscripción cuando firmes tu planilla en persona en la
            academia. Ya puedes completar tu perfil desde abajo mientras esperas.
          </p>
          <button
            onClick={() => router.push('/perfil')}
            className="mx-auto min-h-14 rounded-lg border border-zr-border px-8 text-base font-semibold text-zr-text"
          >
            Ir a mi perfil
          </button>
        </div>
      </div>
    )
  }

  const primerNombre = nombre.split(' ')[0] || 'Estudiante'
  const fechaCorta = proximo
    ? new Date(proximo.fecha + 'T12:00:00').toLocaleDateString('es-VE', { day: 'numeric', month: 'long' })
    : ''

  const diasSemana = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(lunes)
    d.setDate(d.getDate() + i)
    const iso = fechaISO(d)
    const num = diaHoy
    let estado: 'hoy' | 'hecho' | 'pasado' | 'futuro' = 'futuro'
    if (i + 1 === num) estado = 'hoy'
    else if (hechos.has(iso)) estado = 'hecho'
    else if (i + 1 < num) estado = 'pasado'
    return { d, iso, estado }
  })

  return (
    <div className="min-h-dvh bg-zr-bg px-5 pb-28 pt-[calc(3.5rem+env(safe-area-inset-top))]">
      <div className="space-y-11">
        {/* Lo único importante: qué sigue. Una sola tarjeta destacada; el
            resto de la pantalla es apoyo (decisión del coordinador, 17-nov-2026). */}
        <header className="animate-rise" style={{ animationDelay: '0ms' }}>
          <h1 className="zr-display text-2xl text-zr-text sm:text-3xl">
            {saludoCercano(primerNombre)}
          </h1>
          <div className="mt-4">
            {esSabado ? (
              // Sábado: una sola tarjeta de asistencia, con su botón (antes había otra
              // igual en la sección 01; el coordinador la vio duplicada, 21-nov-2026).
              <TarjetaHero
                sobretitulo="Hoy toca clase"
                titulo={asistenciaHoy ? 'Ya estás registrado' : 'Marca tu asistencia'}
                texto={
                  asistenciaHoy
                    ? 'Disfruta la clase. Cuando la cantina muestre su código, escanéalo para tu refrigerio.'
                    : noSolvente
                    ? 'No estás solvente con los pagos. Habla con administración.'
                    : 'Escanea el código que administración muestra en pantalla al llegar.'
                }
                accion={asistenciaHoy ? (noSolvente ? undefined : 'Escanear refrigerio') : noSolvente ? 'Ver qué pasa' : 'Tomar asistencia'}
                onAccion={() =>
                  noSolvente ? setAvisoBloqueado(true) : router.push(asistenciaHoy ? '/refrigerio' : '/asistencia')
                }
                icono={asistenciaHoy ? <IconoCheck size={24} /> : <IconoCarnet size={24} />}
              />
            ) : siguienteEvento ? (
              <TarjetaHero
                sobretitulo={siguienteEvento.tipo === 'exam' ? 'Tu próximo examen' : 'Tu próxima entrega'}
                titulo={siguienteEvento.titulo}
                texto={new Date(siguienteEvento.fecha).toLocaleDateString('es-VE', { weekday: 'long', day: 'numeric', month: 'long' })}
                accion="Ver mi calendario"
                onAccion={() => router.push('/calendario')}
                icono={<IconoCalendario size={24} />}
              />
            ) : (
              <TarjetaHero
                sobretitulo="Sigue aprendiendo"
                titulo={modulo?.nombre ?? 'Tu módulo'}
                texto="Entra a tus unidades para ver el material, las tareas y los exámenes."
                accion="Ir a mis unidades"
                onAccion={() => router.push('/unidades')}
                icono={<IconoDocumento size={24} />}
              />
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => router.push('/unidades')}
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/15 bg-zr-surface/80 px-4 py-2 text-sm font-semibold text-zr-text transition-colors hover:border-zr-blue/50"
              >
                <IconoBirrete size={18} className="text-zr-blue-light" />
                <span>Mis Unidades</span>
              </button>
              <button
                type="button"
                onClick={() => router.push('/descargas')}
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/15 bg-zr-surface/80 px-4 py-2 text-sm font-semibold text-zr-text transition-colors hover:border-zr-blue/50"
              >
                <IconoDescarga size={18} className="text-zr-blue-light" />
                <span>
                  Sin conexión{descargasLocales.length > 0 ? ` (${descargasLocales.length})` : ''}
                </span>
              </button>
              <button
                type="button"
                onClick={() => router.push('/pagos')}
                className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 py-2 text-sm font-extrabold transition-all ${
                  noSolvente
                    ? 'border-zr-error/60 bg-zr-error text-white shadow-md'
                    : 'border-[#FFE600] bg-[#FFE600] text-[#111111] shadow-[0_6px_20px_-6px_rgba(255,230,0,0.45)] hover:bg-[#FFD900]'
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/icon-zr-cash-192.png" alt="" width={20} height={20} className="h-5 w-5 rounded-md ring-1 ring-[#111111]/15" />
                <span>ZR Cash · Pagos</span>
              </button>
            </div>
            {virtual && (
              <div className="mt-3">
                <TarjetaHero
                  sobretitulo="Curso virtual en paralelo"
                  titulo={virtual.nombre}
                  texto="Tu módulo virtual avanza a tu ritmo durante la semana."
                  accion="Entrar al curso virtual"
                  onAccion={() => router.push(`/unidades?modulo=${virtual.id}`)}
                  icono={<IconoDocumento size={24} />}
                />
              </div>
            )}
          </div>
        </header>

        {avisoAsistencia && (
          <div className="flex animate-fade-in items-center gap-3 rounded-lg border border-zr-success/30 bg-zr-success/12 px-5 py-4">
            <IconoCheck size={20} className="shrink-0 text-zr-success" />
            <p className="text-sm font-semibold text-zr-text">
              {avisoAsistencia === 'duplicado' ? 'Ya estabas registrado hoy' : 'Asistencia registrada'}
            </p>
          </div>
        )}

        {feedbackPendiente && (
          <button
            onClick={() => router.push('/feedback-modulo')}
            className="zr-card zr-card-interactive flex w-full items-center justify-between gap-3 border-zr-blue/30 bg-zr-blue/10 p-5 text-left"
          >
            <div className="min-w-0">
              <p className="text-sm font-semibold text-zr-text">Cuéntanos qué te pareció {feedbackPendiente}</p>
              <p className="mt-0.5 text-xs text-zr-text-muted">Toma un minuto, es anónimo</p>
            </div>
            <span className="shrink-0 text-zr-blue-mid">›</span>
          </button>
        )}

        {avisosSinLeer > 0 && (
          <button
            id="tour-comunicados"
            type="button"
            onClick={() => router.push('/comunicados')}
            className="zr-card zr-card-interactive flex w-full items-center justify-between gap-3 border-zr-blue/40 bg-zr-blue/10 p-4 text-left"
          >
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-sm font-bold text-zr-text">
                Avisos importantes
                <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-zr-blue px-1.5 py-0.5 text-[11px] font-bold text-white">
                  {avisosSinLeer}
                </span>
              </p>
              <p className="mt-0.5 text-xs text-zr-text-muted">
                Tienes {avisosSinLeer} comunicado{avisosSinLeer === 1 ? '' : 's'} sin leer de Dirección Académica.
              </p>
            </div>
            <span className="shrink-0 text-zr-blue-mid">›</span>
          </button>
        )}

        <Regla delay={60} />

        {/* 01 — SEMANA Y HOY */}
        <Seccion
          numero={1}
          titulo={`Hoy, ${NOMBRE_DIA[diaHoy].toLowerCase()} ${hoy.getDate()} de ${hoy.toLocaleDateString('es-VE', { month: 'long' })}`}
          delay={120}
        >
          <div id="tour-semana" className="grid grid-cols-6 gap-1.5">
            {diasSemana.map(({ d, iso, estado }, i) => (
              <div
                key={iso}
                className={`rounded-lg border py-2.5 text-center text-xs font-semibold ${
                  estado === 'hoy'
                    ? 'border-zr-blue bg-zr-blue text-white'
                    : estado === 'hecho'
                    ? 'border-zr-success/30 bg-zr-success/12 text-zr-success'
                    : estado === 'pasado'
                    ? 'border-zr-border text-zr-text-muted'
                    : 'border-zr-border/60 text-zr-text-muted/50'
                }`}
              >
                <p className="text-[13px] font-bold">{d.getDate()}</p>
                <p className="mt-0.5">{INICIAL_DIA[i + 1]}</p>
              </div>
            ))}
          </div>

          {esSabado ? null : CASOS_HABILITADO ? (
            <div className="zr-card overflow-hidden">
              <div className="border-b border-zr-border px-6 py-5">
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-zr-blue-mid">El caso de hoy</p>
                <p className="zr-display mt-2 text-xl text-zr-text">{casoHoy?.titulo ?? 'Sin caso asignado'}</p>
              </div>
              <div className="space-y-4 px-6 py-6">
                {casoHoy && <p className="text-sm leading-relaxed text-zr-text-muted">{casoHoy.escenario}</p>}
                <button
                  onClick={() => router.push('/caso')}
                  className="flex min-h-14 w-full items-center justify-center gap-2 rounded-lg bg-zr-blue text-base font-bold text-white transition-colors active:bg-zr-blue-deep"
                >
                  {hechos.has(fechaISO(hoy)) ? (
                    <>
                      <IconoCheck size={20} />
                      Ver el caso otra vez
                    </>
                  ) : (
                    'Trabajar el caso'
                  )}
                </button>
              </div>
            </div>
          ) : modulo && siguienteEvento ? (
            // Si no hay examen ni tarea próximos, la tarjeta destacada de
            // arriba ya muestra el módulo: no se repite aquí (17-nov-2026).
            // Con "Casos" apagado (lib/flags.ts), este espacio no se deja
            // vacío: a pedido explícito del coordinador, va el resumen corto
            // y las competencias del módulo que está cursando — nada que
            // dependa de que alguien lo revise o lo actualice a diario. Más
            // un acceso directo al material adjunto, también pedido.
            <div className="zr-card overflow-hidden">
              <button
                onClick={() => router.push('/clases')}
                className="w-full text-left"
              >
                <div className="border-b border-zr-border px-6 py-5">
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-zr-blue-mid">Estás cursando</p>
                  <p className="zr-display mt-2 text-xl text-zr-text">{modulo.nombre}</p>
                </div>
                <div className="space-y-3 px-6 py-6">
                  {modulo.descripcion && (
                    <p className="text-sm leading-relaxed text-zr-text-muted">{modulo.descripcion}</p>
                  )}
                  {modulo.competencias && modulo.competencias.length > 0 && (
                    <ul className="space-y-1.5">
                      {modulo.competencias.slice(0, 3).map((c, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm text-zr-text">
                          <IconoCheck size={14} className="mt-0.5 shrink-0 text-zr-blue-mid" />
                          <span>{c}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="pt-1 text-xs font-bold uppercase tracking-wide text-zr-blue-mid">
                    Ver todo lo que vas a aprender ›
                  </p>
                </div>
              </button>
              {/* "Material" se retira (reunión 31-oct-2026): ahora el material
                  se revisa desde Aula Virtual, organizado por unidad. */}
              <button
                onClick={() => router.push('/unidades')}
                className="relative flex min-h-14 w-full items-center justify-center gap-2 border-t border-zr-border text-sm font-bold text-zr-text active:bg-zr-border/30"
              >
                <IconoDocumento size={18} className="text-zr-blue-mid" />
                Revisar el material del módulo
                {hayPendienteCalendario && (
                  <span aria-hidden className="h-2 w-2 rounded-full bg-zr-warning" />
                )}
              </button>
            </div>
          ) : null}
        </Seccion>

        {/* 02 — MI MÓDULO: solo con "Casos" activo (lib/flags.ts) — si está
            apagado, la sección 01 ya muestra el módulo actual y repetirlo
            aquí sería lo mismo dos veces en la misma pantalla. */}
        {modulo && CASOS_HABILITADO && (
          <Seccion numero={2} titulo="Mi módulo" delay={200}>
            <button
              onClick={() => router.push('/clases')}
              className="zr-card zr-card-interactive w-full overflow-hidden p-0 text-left"
            >
              <div className="px-6 py-5">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-sm font-semibold text-zr-blue-mid">{modulo.nombre}</p>
                  {proximo && (
                    <p className="text-xs font-semibold uppercase tracking-wider text-zr-text-muted">
                      Semana {proximo.semana}
                    </p>
                  )}
                </div>
                <p className="mt-1 text-xs text-zr-text-muted">
                  {proximo
                    ? `Próxima clase: ${fechaCorta} · toca para ver qué vas a aprender`
                    : 'Toca para ver qué vas a aprender'}
                </p>
              </div>
            </button>
          </Seccion>
        )}

        {proximos.length > 1 && (
          <section className="animate-rise space-y-3">
            <p className="zr-eyebrow">Lo próximo</p>
            <div className="space-y-2">
              {proximos.map((p) => (
                <button
                  key={p.tipo + p.id}
                  onClick={() => router.push(p.tipo === 'exam' ? `/examenes/${p.id}` : `/unidades?modulo=${p.moduloId}`)}
                  className="zr-card flex w-full items-center gap-3 p-4 text-left"
                >
                  <span className="w-12 shrink-0 text-center">
                    <span className="block text-lg font-bold leading-none text-zr-text">{new Date(p.fecha).getDate()}</span>
                    <span className="block text-[10px] font-bold uppercase text-zr-text-muted">
                      {new Date(p.fecha).toLocaleDateString('es-VE', { month: 'short' })}
                    </span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-zr-text">{p.titulo}</span>
                    <span className="block truncate text-xs text-zr-text-muted">
                      {p.tipo === 'exam' ? 'Examen' : 'Entrega'}{p.modulo ? ` · ${p.modulo}` : ''}
                    </span>
                  </span>
                  <span className="text-zr-text-muted">›</span>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* 03 — ACCESOS */}
        <Seccion numero={modulo && CASOS_HABILITADO ? 3 : 2} titulo="Accesos" delay={280}>
          <div id="tour-accesos" className="space-y-3">
            {/* Identidad: el carnet digital, acción destacada. */}
            <button
              onClick={() => router.push('/perfil')}
              className="zr-hero flex w-full items-center justify-between gap-3 px-6 py-5 text-left"
            >
              <span>
                <span className="block text-base font-bold text-white">Mi carnet</span>
                <span className="mt-0.5 block text-xs text-white/70">Tu identidad y tu QR</span>
              </span>
              <IconoCarnet size={22} className="shrink-0 text-white/80" />
            </button>

            {/* Lo que NO está a un toque en la barra de abajo (Aula, Notas,
                Dudas ya están ahí): el calendario y el repositorio de material.
                Tiles livianos con icono, sin el borde de tarjeta. */}
            <div className="grid grid-cols-2 gap-2">
              {[
                { href: '/calendario', titulo: 'Calendario', sub: 'Fechas y entregas', Icono: IconoCalendario, insignia: hayPendienteCalendario },
                // Bug real reportado en vivo (8-nov-2026): este acceso seguía
                // apuntando a /contenido (el explorador viejo, con material
                // de antes de Aula Virtual) -- Material se retiró del menú
                // en la reunión del 31-oct-2026 (§8.2); ahora todo vive en
                // Unidades, igual que "Revisar el material del módulo" de
                // arriba.
                // "Material" repetía Unidades; en su lugar "Mi módulo" (avance,
                // malla y progreso), que sale de la barra (19-nov-2026).
                { href: '/clases',    titulo: 'Mi avance',   sub: 'Módulo, malla y progreso',    Icono: IconoDocumento, insignia: false },
              ].map(({ href, titulo, sub, Icono, insignia }) => (
                <button
                  key={href}
                  onClick={() => router.push(href)}
                  className="flex items-start gap-3 rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-zr-surface/60"
                >
                  <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-zr-blue/12 text-zr-blue-mid">
                    <Icono size={20} />
                    {insignia && (
                      <span aria-hidden className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-zr-bg bg-zr-warning" />
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-bold text-zr-text">{titulo}</span>
                    <span className="mt-0.5 block text-xs text-zr-text-muted">{sub}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </Seccion>
      </div>

      {avisoBloqueado && (
        <div className="fixed inset-x-5 bottom-[calc(7rem+env(safe-area-inset-bottom))] z-[60] animate-fade-in rounded-2xl bg-zr-error px-5 py-4 text-center shadow-lg">
          <p className="text-sm font-bold text-white">Bloqueado</p>
          <p className="mt-1 text-sm text-white/90">
            No estás solvente con los pagos de tu mensualidad, por favor conversar con la
            administradora.
          </p>
        </div>
      )}
      {ELECTUDE_HABILITADO && (
        <Link
          href="/electude"
          className="zr-card mt-6 flex items-center justify-between gap-3 p-4"
        >
          <span>
            <span className="block text-sm font-bold text-zr-text">Simulador Electude</span>
            <span className="block text-xs text-zr-text-muted">Practica diagnóstico antes de la clase, gratis.</span>
          </span>
          <span className="text-sm font-bold text-zr-blue">Abrir ›</span>
        </Link>
      )}
    </div>
  )
}
