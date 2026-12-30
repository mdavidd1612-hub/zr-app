'use client'

import { ELECTUDE_HABILITADO, PROTOTIPO_PRACTICAS_HABILITADO, CASOS_HABILITADO } from '@/lib/flags'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { TarjetaHero } from '@/components/ui/TarjetaHero'
import { diaSemanaISO, lunesDeLaSemana, fechaISO } from '@/lib/casos-fase0'
import { leerSimulacionSabado } from '@/lib/demo-sabado'
import {
  IconoCarnet,
  IconoCheck,
  IconoCalendario,
  IconoDocumento,
  IconoDescarga,
  IconoFinanzas,
  IconoComunicado,
} from '@/components/ui/Iconos'
import { saludoCercano } from '@/lib/saludo'
import { esAdmin } from '@/lib/auth-helpers'
import { leerCohorteVistaRecorridoCookie, leerModuloVistaRecorridoCookie } from '@/lib/vista-recorrido'
import type { UserRole } from '@/lib/types'
import { PantallaEsqueleto } from '@/components/ui/Esqueleto'
import { useEsqueletoVisible } from '@/lib/useEsqueletoVisible'
import { esErrorDeRed, listarDescargas, mb, type UnidadGuardada } from '@/lib/offline-unidades'
import { IlustracionCasoSVG } from '@/components/casos/IlustracionCasoSVG'
import { calcularRangoTecnico, codigoOrdenTrabajo } from '@/lib/casos-storytelling'

interface ProximoSabado {
  sessionId: string
  fecha: string
  semana: number
  modulo: string
  competencia: string | null
  investigacion: string | null
}

interface Modulo {
  id: string
  orden?: number | null
  nombre: string
  descripcion: string | null
  competencias: string[] | null
}

interface ResumenBitacora {
  totalOrdenes: number
  resueltasModulo: number
  proximaId: string
  proximaTitulo: string
  proximaContexto: string | null
  proximaIndice: number
  xpTotal: number
  racha: number
}

const NOMBRE_DIA = ['', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']
const INICIAL_DIA = ['', 'L', 'M', 'X', 'J', 'V', 'S', 'D']

export default function Inicio() {
  const router = useRouter()
  const [nombre, setNombre] = useState('')
  const [proximo, setProximo] = useState<ProximoSabado | null>(null)
  const [modulo, setModulo] = useState<Modulo | null>(null)
  const [virtual, setVirtual] = useState<{ id: string; nombre: string } | null>(null)
  const [cargando, setCargando] = useState(true)
  const [validado, setValidado] = useState(true)
  const [hechos, setHechos] = useState<Set<string>>(new Set())
  const [simulado, setSimulado] = useState(false)
  const [avisoAsistencia, setAvisoAsistencia] = useState<'ok' | 'duplicado' | null>(null)
  const [asistenciaHoy, setAsistenciaHoy] = useState(false)
  const [noSolvente, setNoSolvente] = useState(false)
  const [avisoBloqueado, setAvisoBloqueado] = useState(false)
  const [feedbackPendiente, setFeedbackPendiente] = useState<string | null>(null)
  const [hayPendienteCalendario, setHayPendienteCalendario] = useState(false)
  const [siguienteEvento, setSiguienteEvento] = useState<{ titulo: string; fecha: string; tipo: string } | null>(null)
  const [proximos, setProximos] = useState<
    { id: string; titulo: string; fecha: string; tipo: string; modulo: string; moduloId: string }[]
  >([])
  const [modoSinConexion, setModoSinConexion] = useState(false)
  const [descargasLocales, setDescargasLocales] = useState<UnidadGuardada[]>([])
  const [avisosSinLeer, setAvisosSinLeer] = useState(0)
  const [bitacora, setBitacora] = useState<ResumenBitacora | null>(null)

  const hoy = new Date()
  const hoyVE = hoy.toLocaleDateString('en-CA', { timeZone: 'America/Caracas' })
  const diaHoy = simulado ? 6 : diaSemanaISO(hoy)
  const lunes = lunesDeLaSemana(hoy)
  const esSabado = diaHoy === 6 || proximo?.fecha === hoyVE

  useEffect(() => {
    const supabase = createClient()

    async function cargar() {
      setSimulado(leerSimulacionSabado())
      const descGuardadas = await listarDescargas().catch(() => [])
      setDescargasLocales(descGuardadas)

      try {
        const marca = sessionStorage.getItem('zr_asistencia_ok')
        if (marca === 'ok' || marca === 'duplicado') {
          setAvisoAsistencia(marca)
          sessionStorage.removeItem('zr_asistencia_ok')
          setTimeout(() => setAvisoAsistencia(null), 3500)
        }
      } catch {
        // modo privado
      }

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setModoSinConexion(true)
        setCargando(false)
        return
      }

      const { data: { user }, error: errUser } = await supabase.auth.getUser()
      if (errUser && esErrorDeRed(errUser)) {
        setModoSinConexion(true)
        setCargando(false)
        return
      }
      if (!user) {
        router.replace('/login')
        return
      }

      const { data: perfil } = await supabase.from('profiles').select('full_name, role').eq('id', user.id).single()
      if (perfil) setNombre(perfil.full_name)

      const { data: estValidacion } = await supabase
        .from('students')
        .select('validated_at, payment_status')
        .eq('id', user.id)
        .maybeSingle()
      setNoSolvente(estValidacion?.payment_status === 'no_solvente')
      const yaValidado = Boolean(estValidacion?.validated_at) || esAdmin(perfil?.role as UserRole | undefined)
      setValidado(yaValidado)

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

      const { data: est } = await supabase
        .from('students')
        .select('cohort_id, cohorts(current_module_id)')
        .eq('id', user.id)
        .maybeSingle()
      const filaEst = est as unknown as {
        cohort_id: string | null
        cohorts: { current_module_id: string | null } | null
      } | null
      let moduloId = filaEst?.cohorts?.current_module_id ?? undefined

      if (filaEst?.cohort_id && moduloId) {
        const [{ data: ventana }, { data: yaRespondio }] = await Promise.all([
          supabase
            .from('feedback_macro_windows')
            .select('closed_at')
            .eq('cohort_id', filaEst.cohort_id)
            .eq('module_id', moduloId)
            .maybeSingle(),
          supabase
            .from('feedback_macro')
            .select('id')
            .eq('student_id', user.id)
            .eq('module_id', moduloId)
            .maybeSingle(),
        ])
        if (ventana && ventana.closed_at === null && !yaRespondio) {
          const { data: mod } = await supabase.from('modules').select('name').eq('id', moduloId).single()
          setFeedbackPendiente(mod?.name ?? 'tu módulo')
        }
      }

      if (!moduloId && esAdmin(perfil?.role as UserRole | undefined)) {
        const moduloElegido = leerModuloVistaRecorridoCookie()
        const cohorteElegida = leerCohorteVistaRecorridoCookie()
        if (moduloElegido) {
          moduloId = moduloElegido
        } else if (cohorteElegida) {
          const { data: coh } = await supabase
            .from('cohorts')
            .select('current_module_id')
            .eq('id', cohorteElegida)
            .maybeSingle()
          moduloId = coh?.current_module_id ?? undefined
        }

        if (!moduloId) {
          const { data: cohortesConModulo } = await supabase
            .from('cohorts')
            .select('current_module_id, students(id)')
            .not('current_module_id', 'is', null)
            .eq('status', 'activa')

          const filas = (cohortesConModulo ?? []) as unknown as {
            current_module_id: string
            students: { id: string }[] | null
          }[]
          const mejor = [...filas].sort((a, b) => (b.students?.length ?? 0) - (a.students?.length ?? 0))[0]
          if (mejor) moduloId = mejor.current_module_id
        }
      }

      if (moduloId) {
        const { data: mod } = await supabase
          .from('modules')
          .select('id, order_index, name, description, competencias')
          .eq('id', moduloId)
          .single()
        if (mod) {
          setModulo({
            id: mod.id,
            orden: mod.order_index,
            nombre: mod.name,
            descripcion: mod.description,
            competencias: mod.competencias,
          })
        }
      }

      let modulosVista: string[] = []
      {
        const hoyISO = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Caracas' })
        const corteVista = filaEst?.cohort_id ?? leerCohorteVistaRecorridoCookie()
        let consulta = supabase
          .from('cohort_module_calendar')
          .select('module_id, modalidad, start_date, end_date, modules(name)' as 'start_date, end_date')
          .lte('start_date', hoyISO)
          .gte('end_date', hoyISO)
        if (corteVista) consulta = consulta.eq('cohort_id', corteVista)
        const { data: cal } = await consulta
        const v = (
          (cal ?? []) as unknown as { module_id: string; modalidad?: string; modules: { name: string } | null }[]
        ).find((k) => k.modalidad === 'virtual')
        setVirtual(v ? { id: v.module_id, nombre: v.modules?.name ?? 'Módulo virtual' } : null)
        modulosVista = [moduloId, v?.module_id].filter(Boolean) as string[]
      }

      // Cargar resumen de Bitácora de Taller (casos sintéticos gamificados)
      if ((PROTOTIPO_PRACTICAS_HABILITADO || CASOS_HABILITADO) && moduloId) {
        const [{ data: listaCasos }, { data: gamRow }] = await Promise.all([
          supabase.rpc('fn_listar_casos_estudiante' as never, { p_module_id: moduloId } as never),
          supabase
            .from('student_case_gamification' as never)
            .select('total_xp, current_streak')
            .eq('student_id', user.id)
            .maybeSingle(),
        ])
        const arr = (listaCasos ?? []) as unknown as {
          id: string
          title: string
          vehicle_context: string | null
          difficulty?: string | null
          already_done: boolean
        }[]
        if (arr.length > 0) {
          const pesoDif: Record<string, number> = { basica: 1, media: 2, avanzada: 3 }
          const ordenados = [...arr].sort(
            (a, b) => (pesoDif[a.difficulty ?? 'media'] ?? 2) - (pesoDif[b.difficulty ?? 'media'] ?? 2),
          )
          const idxPend = ordenados.findIndex((c) => !c.already_done)
          const idxElegido = idxPend >= 0 ? idxPend : 0
          const elegido = ordenados[idxElegido]
          const g = gamRow as unknown as { total_xp?: number; current_streak?: number } | null
          setBitacora({
            totalOrdenes: ordenados.length,
            resueltasModulo: ordenados.filter((c) => c.already_done).length,
            proximaId: elegido.id,
            proximaTitulo: elegido.title,
            proximaContexto: elegido.vehicle_context,
            proximaIndice: idxElegido,
            xpTotal: Number(g?.total_xp ?? 0),
            racha: Number(g?.current_streak ?? 0),
          })
        }
      }

      const inicioSemana = fechaISO(lunes)
      const finSemana = fechaISO(new Date(lunes.getTime() + 5 * 86400000))
      const { data: completados } = await supabase
        .from('case_completions')
        .select('case_date')
        .eq('student_id', user.id)
        .gte('case_date', inicioSemana)
        .lte('case_date', finSemana)

      setHechos(new Set((completados ?? []).map((c) => c.case_date)))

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
      if (!filaEst?.cohort_id && modulosVista.length) consultaSigs = consultaSigs.in('module_id', modulosVista)
      const { data: sigs } = await consultaSigs
      const filas = (sigs ?? []) as unknown as {
        source_id: string
        module_id: string
        title: string
        event_at: string
        source_type: string
        modules: { name: string } | null
      }[]
      const sig = filas[0]
      setSiguienteEvento(sig ? { titulo: sig.title, fecha: sig.event_at, tipo: sig.source_type } : null)
      setProximos(
        filas.map((f) => ({
          id: f.source_id,
          titulo: f.title,
          fecha: f.event_at,
          tipo: f.source_type,
          modulo: f.modules?.name ?? '',
          moduloId: f.module_id,
        })),
      )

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router])

  useEffect(() => {
    if (!avisoBloqueado) return
    const t = setTimeout(() => setAvisoBloqueado(false), 3500)
    return () => clearTimeout(t)
  }, [avisoBloqueado])

  const mostrarEsqueleto = useEsqueletoVisible(cargando)
  if (mostrarEsqueleto) return <PantallaEsqueleto />

  if (modoSinConexion) {
    return (
      <div className="min-h-dvh bg-zr-bg px-5 pb-28 pt-[calc(3.5rem+env(safe-area-inset-top))]">
        <div className="mx-auto max-w-2xl space-y-6">
          <TarjetaHero
            sobretitulo="Sin conexión"
            titulo="Material descargado"
            texto="No tienes internet ahora. Puedes estudiar tus unidades guardadas en el dispositivo."
            icono={<IconoDocumento size={24} />}
          />
          <Link
            href="/descargas"
            className="flex min-h-13 w-full items-center justify-center rounded-xl bg-zr-blue px-5 text-base font-semibold text-white"
          >
            Abrir mis descargas ({descargasLocales.length})
          </Link>
          {descargasLocales.length > 0 && (
            <div className="divide-y divide-zr-border border-y border-zr-border">
              {descargasLocales.map((u) => (
                <Link
                  key={u.unitId}
                  href={`/descargas?unidad=${encodeURIComponent(u.unitId)}`}
                  className="flex min-h-14 items-center justify-between gap-3 py-3.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-zr-text">{u.titulo}</p>
                    <p className="text-xs text-zr-text-muted">
                      {u.items.length} material{u.items.length === 1 ? '' : 'es'} · {mb(u.bytes)}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs font-semibold text-zr-blue-light">Abrir ›</span>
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
        <div className="mx-auto max-w-sm space-y-6 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-zr-border bg-zr-surface text-zr-blue-light">
            <IconoCarnet size={26} />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-zr-blue-mid">
              {nombre.split(' ')[0] || 'Bienvenido(a)'}
            </p>
            <h1 className="zr-display mt-2 text-2xl text-zr-text">Tu cuenta está en validación</h1>
          </div>
          <p className="text-sm leading-relaxed text-zr-text-muted">
            Administración activa tu acceso cuando firmes tu planilla en la academia. Mientras tanto puedes revisar tus datos en Perfil.
          </p>
          <button
            type="button"
            onClick={() => router.push('/perfil')}
            className="mx-auto min-h-13 rounded-xl border border-zr-border bg-zr-surface px-8 text-base font-semibold text-zr-text"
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
    let estado: 'hoy' | 'hecho' | 'pasado' | 'futuro' = 'futuro'
    if (hechos.has(iso) && i + 1 === diaHoy) estado = 'hecho'
    else if (i + 1 === diaHoy) estado = 'hoy'
    else if (hechos.has(iso)) estado = 'hecho'
    else if (i + 1 < diaHoy) estado = 'pasado'
    return { d, iso, estado }
  })

  const rangoActual = bitacora ? calcularRangoTecnico(bitacora.xpTotal) : null

  return (
    <div className="min-h-dvh bg-zr-bg px-5 pb-28 pt-[calc(3.25rem+env(safe-area-inset-top))]">
      <div className="mx-auto max-w-2xl space-y-8">
        {/* 1. ENCABEZADO LIMPIO: Saludo + contexto en una sola línea */}
        <header className="animate-rise space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-zr-text-muted">
                {NOMBRE_DIA[diaHoy]} {hoy.getDate()} de {hoy.toLocaleDateString('es-VE', { month: 'long' })}
                {modulo ? ` · ${modulo.nombre}` : ''}
              </p>
              <h1 className="zr-display mt-1 text-2xl text-zr-text sm:text-3xl">
                {saludoCercano(primerNombre)}
              </h1>
            </div>
            {avisosSinLeer > 0 && (
              <button
                id="tour-comunicados"
                type="button"
                onClick={() => router.push('/comunicados')}
                className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-zr-blue/45 bg-zr-blue/15 px-3.5 text-xs font-semibold text-zr-blue-light transition-colors hover:bg-zr-blue/25"
              >
                <IconoComunicado size={16} />
                <span>{avisosSinLeer} aviso{avisosSinLeer === 1 ? '' : 's'}</span>
              </button>
            )}
          </div>

          {avisoAsistencia && (
            <div className="flex animate-fade-in items-center gap-3 rounded-xl border border-zr-success/35 bg-zr-success/12 px-4 py-3.5">
              <IconoCheck size={18} className="shrink-0 text-[#4ADE80]" />
              <p className="text-sm font-semibold text-zr-text">
                {avisoAsistencia === 'duplicado' ? 'Ya tenías asistencia registrada hoy' : 'Asistencia registrada'}
              </p>
            </div>
          )}

          {feedbackPendiente && (
            <button
              type="button"
              onClick={() => router.push('/feedback-modulo')}
              className="flex min-h-13 w-full items-center justify-between gap-3 rounded-2xl border border-zr-blue/35 bg-zr-blue/10 px-4 py-3 text-left transition-colors hover:border-zr-blue-mid"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-zr-text">Evalúa tu experiencia en {feedbackPendiente}</p>
                <p className="text-xs text-zr-text-muted">Anónimo · toma 1 minuto</p>
              </div>
              <span className="shrink-0 text-zr-blue-light">›</span>
            </button>
          )}

          {/* UNA sola Tarjeta Hero en toda la pantalla: la prioridad número 1 */}
          {esSabado ? (
            <TarjetaHero
              sobretitulo="Sábado de taller"
              titulo={asistenciaHoy ? 'Ya estás registrado hoy' : 'Marca tu asistencia'}
              texto={
                asistenciaHoy
                  ? 'Cuando la cantina muestre su código QR, escanéalo para retirar tu refrigerio.'
                  : noSolvente
                  ? 'Presentas un pago pendiente. Acércate a administración.'
                  : 'Escanea el código QR que muestra administración al llegar.'
              }
              accion={
                asistenciaHoy
                  ? noSolvente
                    ? undefined
                    : 'Escanear refrigerio'
                  : noSolvente
                  ? 'Ver detalle'
                  : 'Tomar asistencia'
              }
              onAccion={() =>
                noSolvente ? setAvisoBloqueado(true) : router.push(asistenciaHoy ? '/refrigerio' : '/asistencia')
              }
              icono={asistenciaHoy ? <IconoCheck size={22} /> : <IconoCarnet size={22} />}
            />
          ) : siguienteEvento ? (
            <TarjetaHero
              sobretitulo={siguienteEvento.tipo === 'exam' ? 'Próximo examen' : 'Próxima entrega'}
              titulo={siguienteEvento.titulo}
              texto={new Date(siguienteEvento.fecha).toLocaleDateString('es-VE', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
              })}
              accion="Abrir calendario"
              onAccion={() => router.push('/calendario')}
              icono={<IconoCalendario size={22} />}
            />
          ) : (
            <TarjetaHero
              sobretitulo={proximo ? `Próxima clase · ${fechaCorta}` : 'Formación activa'}
              titulo={modulo?.nombre ?? 'Tu módulo actual'}
              texto={
                modulo?.descripcion ??
                'Revisa tus guías, presentaciones y actividades antes del sábado.'
              }
              accion="Continuar en Unidades"
              onAccion={() => router.push('/unidades')}
              icono={<IconoDocumento size={22} />}
            />
          )}
        </header>

        {/* 2. BITÁCORA DE TALLER (Casos sintéticos visuales + Ritmo semanal integrados) */}
        {bitacora && rangoActual ? (
          <section id="tour-semana" className="animate-rise space-y-4 border-t border-zr-border pt-7">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-zr-blue-mid">
                  Bitácora de taller · {rangoActual.titulo}
                </p>
                <h2 className="zr-display mt-0.5 text-lg text-zr-text sm:text-xl">
                  Entrena tu criterio técnico en 2 minutos
                </h2>
              </div>
              <div className="flex items-center gap-2 text-xs font-semibold">
                <span className="rounded-full border border-zr-border bg-zr-surface px-2.5 py-1 text-zr-text">
                  Racha <strong className="font-mono text-zr-blue-light">{bitacora.racha}d</strong>
                </span>
                <span className="rounded-full border border-zr-blue/35 bg-zr-blue/12 px-2.5 py-1 font-mono text-zr-blue-light">
                  {bitacora.resueltasModulo}/{bitacora.totalOrdenes} OT
                </span>
              </div>
            </div>

            {/* Cinta semanal integrada con propósito claro */}
            <div className="grid grid-cols-6 gap-1.5">
              {diasSemana.map(({ d, iso, estado }, i) => (
                <div
                  key={iso}
                  className={`flex flex-col items-center justify-center rounded-xl border py-2 font-mono text-xs transition-colors ${
                    estado === 'hecho'
                      ? 'border-zr-success/40 bg-zr-success/12 text-[#4ADE80]'
                      : estado === 'hoy'
                      ? 'border-zr-blue bg-zr-blue/20 font-bold text-white'
                      : estado === 'pasado'
                      ? 'border-zr-border bg-zr-surface/40 text-zr-text-muted'
                      : 'border-zr-border/50 text-zr-text-muted/50'
                  }`}
                >
                  <span className="text-[10px] font-semibold">{INICIAL_DIA[i + 1]}</span>
                  <span className="mt-0.5 text-xs font-bold">{d.getDate()}</span>
                </div>
              ))}
            </div>

            {/* Tarjeta interactiva con Ilustración SVG cohesiva */}
            <button
              type="button"
              onClick={() => router.push(`/caso?id=${encodeURIComponent(bitacora.proximaId)}`)}
              className="group block w-full overflow-hidden rounded-2xl border border-zr-border bg-zr-surface/80 p-3.5 text-left transition-all hover:border-zr-blue-mid/60 active:scale-[0.99]"
            >
              <IlustracionCasoSVG
                moduloNombre={modulo?.nombre}
                tituloCaso={bitacora.proximaTitulo}
                codigoOT={codigoOrdenTrabajo(bitacora.proximaIndice, modulo?.orden)}
                compacta
              />
              <div className="mt-3.5 flex items-end justify-between gap-3 px-1">
                <div className="min-w-0">
                  {bitacora.proximaContexto && (
                    <p className="truncate text-xs font-medium text-zr-text-muted">
                      {bitacora.proximaContexto}
                    </p>
                  )}
                  <p className="mt-0.5 line-clamp-2 text-base font-semibold leading-snug text-zr-text">
                    {bitacora.proximaTitulo}
                  </p>
                </div>
                <span className="inline-flex min-h-10 shrink-0 items-center rounded-xl bg-zr-blue px-3.5 text-xs font-semibold text-white transition-colors group-hover:bg-zr-blue-deep">
                  {bitacora.resueltasModulo >= bitacora.totalOrdenes ? 'Repasar' : 'Resolver ›'}
                </span>
              </div>
            </button>
          </section>
        ) : (
          /* Si no hay bitácora activa (ej. Producción actual), ritmo semanal limpio + resumen del módulo */
          <section id="tour-semana" className="animate-rise space-y-4 border-t border-zr-border pt-7">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-zr-blue-mid">
              Tu semana
            </p>
            <div className="grid grid-cols-6 gap-1.5">
              {diasSemana.map(({ d, iso, estado }, i) => (
                <div
                  key={iso}
                  className={`flex flex-col items-center justify-center rounded-xl border py-2 font-mono text-xs ${
                    estado === 'hoy'
                      ? 'border-zr-blue bg-zr-blue text-white'
                      : estado === 'hecho'
                      ? 'border-zr-success/35 bg-zr-success/12 text-[#4ADE80]'
                      : 'border-zr-border/70 text-zr-text-muted'
                  }`}
                >
                  <span className="text-[10px]">{INICIAL_DIA[i + 1]}</span>
                  <span className="mt-0.5 font-bold">{d.getDate()}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 3. CURSO VIRTUAL EN PARALELO (solo si existe, sin repetir otro Hero) */}
        {virtual && (
          <section className="animate-rise border-t border-zr-border pt-7">
            <button
              type="button"
              onClick={() => router.push(`/unidades?modulo=${virtual.id}`)}
              className="flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl border border-zr-border bg-zr-surface/75 px-5 py-4 text-left transition-colors hover:border-zr-blue-mid/50"
            >
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-zr-blue-mid">
                  Módulo virtual en paralelo
                </p>
                <p className="mt-1 truncate text-base font-semibold text-zr-text">{virtual.nombre}</p>
                <p className="mt-0.5 text-xs text-zr-text-muted">Avanza a tu ritmo durante la semana</p>
              </div>
              <span className="shrink-0 text-sm font-semibold text-zr-blue-light">Entrar ›</span>
            </button>
          </section>
        )}

        {/* 4. LO PRÓXIMO: Lista editorial limpia con divisores 1px (cero cajas apiladas) */}
        {proximos.length > 1 && (
          <section className="animate-rise space-y-2 border-t border-zr-border pt-7">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-zr-blue-mid">
              Próximas fechas
            </p>
            <div className="divide-y divide-zr-border">
              {proximos.map((p) => (
                <button
                  key={p.tipo + p.id}
                  type="button"
                  onClick={() =>
                    router.push(p.tipo === 'exam' ? `/examenes/${p.id}` : `/unidades?modulo=${p.moduloId}`)
                  }
                  className="flex min-h-14 w-full items-center gap-4 py-3 text-left transition-colors hover:text-zr-blue-light"
                >
                  <span className="w-11 shrink-0 text-center font-mono">
                    <span className="block text-base font-bold leading-none text-zr-text">
                      {new Date(p.fecha).getDate()}
                    </span>
                    <span className="mt-0.5 block text-[10px] font-semibold uppercase text-zr-text-muted">
                      {new Date(p.fecha).toLocaleDateString('es-VE', { month: 'short' })}
                    </span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-zr-text">{p.titulo}</span>
                    <span className="block truncate text-xs text-zr-text-muted">
                      {p.tipo === 'exam' ? 'Examen' : 'Entrega'}
                      {p.modulo ? ` · ${p.modulo}` : ''}
                    </span>
                  </span>
                  <span className="text-zr-text-muted">›</span>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* 5. HERRAMIENTAS QUE NO ESTÁN EN LA BARRA INFERIOR
            (Unidades, Notas, Dudas y Perfil YA viven abajo a 1 toque; aquí
             solo van los 4 destinos complementarios, sin duplicar nada). */}
        <section id="tour-accesos" className="animate-rise space-y-3 border-t border-zr-border pt-7">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-zr-blue-mid">
            Herramientas
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => router.push('/calendario')}
              className="flex min-h-16 items-center gap-3 rounded-2xl border border-zr-border bg-zr-surface/70 px-3.5 py-3 text-left transition-colors hover:border-zr-blue-mid/50"
            >
              <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-zr-blue/15 text-zr-blue-light">
                <IconoCalendario size={19} />
                {hayPendienteCalendario && (
                  <span
                    aria-hidden
                    className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-zr-bg bg-zr-warning"
                  />
                )}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-zr-text">Calendario</span>
                <span className="block truncate text-xs text-zr-text-muted">Fechas y entregas</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => router.push('/clases')}
              className="flex min-h-16 items-center gap-3 rounded-2xl border border-zr-border bg-zr-surface/70 px-3.5 py-3 text-left transition-colors hover:border-zr-blue-mid/50"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-zr-blue/15 text-zr-blue-light">
                <IconoDocumento size={19} />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-zr-text">Mi avance</span>
                <span className="block truncate text-xs text-zr-text-muted">Malla y temario</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => router.push('/pagos')}
              className={`flex min-h-16 items-center gap-3 rounded-2xl border px-3.5 py-3 text-left transition-colors ${
                noSolvente
                  ? 'border-zr-error/50 bg-zr-error/12 hover:border-zr-error'
                  : 'border-zr-border bg-zr-surface/70 hover:border-zr-blue-mid/50'
              }`}
            >
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  noSolvente ? 'bg-zr-error/20 text-[#F87171]' : 'bg-zr-blue/15 text-zr-blue-light'
                }`}
              >
                <IconoFinanzas size={19} />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-zr-text">Mis pagos</span>
                <span className="block truncate text-xs text-zr-text-muted">
                  {noSolvente ? 'Pago pendiente' : 'ZR Cash · BCV'}
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => router.push('/descargas')}
              className="flex min-h-16 items-center gap-3 rounded-2xl border border-zr-border bg-zr-surface/70 px-3.5 py-3 text-left transition-colors hover:border-zr-blue-mid/50"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-zr-blue/15 text-zr-blue-light">
                <IconoDescarga size={19} />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-zr-text">Sin conexión</span>
                <span className="block truncate text-xs text-zr-text-muted">
                  {descargasLocales.length > 0
                    ? `${descargasLocales.length} guardada${descargasLocales.length === 1 ? '' : 's'}`
                    : 'Guardar guías'}
                </span>
              </span>
            </button>
          </div>
        </section>

        {ELECTUDE_HABILITADO && (
          <Link
            href="/electude"
            className="flex min-h-14 items-center justify-between gap-3 rounded-2xl border border-zr-border bg-zr-surface/70 px-5 py-3.5"
          >
            <span>
              <span className="block text-sm font-semibold text-zr-text">Simulador Electude</span>
              <span className="block text-xs text-zr-text-muted">Práctica interactiva complementaria</span>
            </span>
            <span className="text-sm font-semibold text-zr-blue-light">Abrir ›</span>
          </Link>
        )}
      </div>

      {avisoBloqueado && (
        <div className="fixed inset-x-5 bottom-[calc(7rem+env(safe-area-inset-bottom))] z-[60] animate-fade-in rounded-2xl bg-zr-error px-5 py-4 text-center shadow-lg">
          <p className="text-sm font-bold text-white">Acceso restringido por solvencia</p>
          <p className="mt-1 text-sm text-white/90">
            Tienes un saldo vencido pendiente. Repórtalo en Mis pagos o conversa con administración.
          </p>
        </div>
      )}
    </div>
  )
}
