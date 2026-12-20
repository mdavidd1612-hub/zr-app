'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Encabezado, Regla, Dato } from '@/components/ui/Editorial'
import { BotonVolver } from '@/components/ui/BotonVolver'
import { EstadoVacio } from '@/components/ui/EstadoVacio'
import { IconoCheck } from '@/components/ui/Iconos'
import { ordenarCohortesPorPrioridad } from '@/lib/cohortes'
import { esDiaDeClase, hoyLocalISO } from '@/lib/dias-clase'
import { PantallaEsqueleto } from '@/components/ui/Esqueleto'

/**
 * Asistencia — cuadro completo (sept. 2026, pedido explícito del
 * coordinador, con foto de la planilla física de referencia): antes esta
 * pantalla solo mostraba el día de hoy, y para ver cualquier fecha pasada
 * había que entrar a una pantalla aparte ("Ver asistencia general e
 * histórico") con filtros de sede/módulo/rango de fechas. Esa pantalla
 * aparte se elimina — "lo principal no se puede ocultar lo que ya pasó".
 *
 * Ahora es UN SOLO cuadro, igual que la hoja de firmas en papel: cada fila
 * un estudiante (con cédula y teléfono, como en la planilla), cada columna
 * una fecha de sábado ya dada de la cohorte elegida, la celda dice si vino,
 * a qué hora, o si está justificado — y se puede justificar una ausencia
 * directo desde ahí, sin ir a otra pantalla.
 *
 * En computadora se ve como tabla completa (columna de nombre fija, fechas
 * deslizables si son muchas). En teléfono una tabla así no cabe, así que
 * cada estudiante es una tarjeta con una tira horizontal de chips, uno por
 * fecha — mismos datos, otra forma de leerlos.
 */

interface Cohorte { id: string; nombre: string; dias: string | null }
interface Sesion { id: string; fecha: string; status: string; moduloId: string | null; moduloNombre: string | null }
interface Estudiante { id: string; nombre: string; cedula: string; telefono: string | null }

type Estado = 'presente' | 'tarde' | 'ausente' | 'justificado'

interface Celda {
  sessionId: string
  fecha: string
  estado: Estado
  hora: string | null
  justificacion: string | null
  esHoy: boolean
  eventoId: string | null
  refrigerio: boolean
}

interface Confirmacion { tipo: 'marcar' | 'quitar'; estudianteId: string; nombre: string; eventoId: string | null }

const RAZON_MANUAL = 'Registrado a mano desde el panel de administración'

function fechaCorta(iso: string) {
  const [, m, d] = iso.split('-')
  return `${d}/${m}`
}

const ETIQUETA_ESTADO: Record<Estado, string> = {
  presente: 'Presente', tarde: 'Tarde', ausente: 'Ausente', justificado: 'Justificado',
}

export default function Asistencias() {
  const router = useRouter()
  const [cohortes, setCohortes] = useState<Cohorte[]>([])
  const [cohorteId, setCohorteId] = useState('')
  const [sesiones, setSesiones] = useState<Sesion[]>([])
  const [moduloFiltro, setModuloFiltro] = useState('')
  const [estudiantes, setEstudiantes] = useState<Estudiante[]>([])
  const [eventos, setEventos] = useState<Map<string, { id: string; hora: string; estado: Estado; refrigerio: boolean }>>(new Map())
  const [justificaciones, setJustificaciones] = useState<Map<string, string>>(new Map())
  const [busqueda, setBusqueda] = useState('')
  const [cargando, setCargando] = useState(true)
  const [cargandoCuadro, setCargandoCuadro] = useState(false)
  const [cambiandoEstado, setCambiandoEstado] = useState(false)
  const [marcando, setMarcando] = useState<string | null>(null)
  // Barrera antes de marcar o quitar a mano (pedido del coordinador, 21-nov-2026:
  // se marcó por error a un estudiante que no vino).
  const [confirmar, setConfirmar] = useState<Confirmacion | null>(null)
  const [errorAccion, setErrorAccion] = useState<string | null>(null)

  const hoyISO = hoyLocalISO()
  const sesionHoy = sesiones.find((s) => s.fecha === hoyISO) ?? null
  const diasCohorte = cohortes.find((c) => c.id === cohorteId)?.dias ?? null
  // Si hoy hay clase lo decide la base (`fn_clase_del_dia`, migración 235), que
  // ya conoce el calendario de módulos y las clases movidas o repuestas. El
  // texto "Sábados" queda solo como respaldo mientras responde.
  const [moduloDeHoy, setModuloDeHoy] = useState<string | null | undefined>(undefined)
  const hoyEsDiaDeClase = moduloDeHoy === undefined ? esDiaDeClase(diasCohorte, hoyISO) : moduloDeHoy !== null

  useEffect(() => {
    if (!cohorteId) return
    setModuloDeHoy(undefined)
    void createClient()
      .rpc('fn_clase_del_dia' as never, { p_cohort: cohorteId, p_fecha: hoyISO } as never)
      .then(({ data, error }: { data: unknown; error: unknown }) => {
        if (!error) setModuloDeHoy((data as string | null) ?? null)
      })
  }, [cohorteId, hoyISO])

  useEffect(() => {
    async function cargar() {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.replace('/login')
        return
      }

      const { data: cohs } = await supabase.from('cohorts').select('id, name, days').eq('status', 'activa')
      const lista = ordenarCohortesPorPrioridad(cohs ?? []).map((c) => ({ id: c.id, nombre: c.name, dias: c.days }))
      setCohortes(lista)
      if (lista.length) setCohorteId(lista[0].id)

      setCargando(false)
    }
    cargar()
  }, [router])

  // Crea la sesión de hoy para esta cohorte si todavía no existe — mismo
  // criterio que ya usaba esta pantalla y que el cron de la migración 077,
  // para que "marcar a mano" y "abrir/cerrar" funcionen aunque el cron aún
  // no haya corrido o la cohorte no tenga profesor asignado.
  async function asegurarSesionDeHoy(supabase: ReturnType<typeof createClient>): Promise<{ id: string; status: string } | null> {
    // Nunca se crea una sesión en un día que no es de clase de la cohorte:
    // quedaba como una fecha más en la hoja, con todos ausentes.
    if (!hoyEsDiaDeClase) return null

    const { data: cohorte } = await supabase
      .from('cohorts').select('current_module_id').eq('id', cohorteId).single()
    const moduloSesion = moduloDeHoy ?? cohorte?.current_module_id
    if (!moduloSesion) return null

    const { data: ultima } = await supabase
      .from('class_sessions').select('week_number').eq('cohort_id', cohorteId)
      .order('week_number', { ascending: false }).limit(1).maybeSingle()

    const { data: nueva } = await supabase
      .from('class_sessions')
      .insert({
        cohort_id: cohorteId,
        module_id: moduloSesion,
        session_date: hoyISO,
        week_number: (ultima?.week_number ?? 0) + 1,
        status: 'programada',
      })
      .select('id, status')
      .single()

    return nueva as { id: string; status: string } | null
  }

  const cargarCuadro = useCallback(async () => {
    if (!cohorteId) return
    setCargandoCuadro(true)
    const supabase = createClient()

    const [{ data: sesionesRaw }, { data: alumnosRaw }] = await Promise.all([
      supabase
        .from('class_sessions')
        .select('id, session_date, status, module_id, modules(name)')
        .eq('cohort_id', cohorteId)
        .order('session_date', { ascending: true }),
      supabase
        .from('students')
        .select('id, profiles!students_id_fkey(full_name, cedula, phone)')
        .eq('cohort_id', cohorteId),
    ])

    const listaSesiones = ((sesionesRaw ?? []) as unknown as { id: string; session_date: string; status: string; module_id: string | null; modules: { name: string } | null }[])
      .map((s) => ({ id: s.id, fecha: s.session_date, status: s.status, moduloId: s.module_id, moduloNombre: s.modules?.name ?? null }))
    setSesiones(listaSesiones)

    setEstudiantes(
      ((alumnosRaw ?? []) as unknown as {
        id: string; profiles: { full_name: string; cedula: string; phone: string | null } | null
      }[])
        .map((a) => ({
          id: a.id, nombre: a.profiles?.full_name ?? '', cedula: a.profiles?.cedula ?? '',
          telefono: a.profiles?.phone ?? null,
        }))
        .sort((x, y) => x.nombre.localeCompare(y.nombre)),
    )

    if (listaSesiones.length === 0) {
      setEventos(new Map())
      setJustificaciones(new Map())
      setCargandoCuadro(false)
      return
    }

    const sessionIds = listaSesiones.map((s) => s.id)
    const [{ data: eventosRaw }, { data: justifsRaw }] = await Promise.all([
      supabase
        .from('attendance_events')
        .select('id, session_id, student_id, scanned_at, status, snack_claimed_at')
        .in('session_id', sessionIds),
      supabase
        .from('attendance_justifications')
        .select('session_id, student_id, reason')
        .in('session_id', sessionIds),
    ])

    setEventos(new Map(
      ((eventosRaw ?? []) as { id: string; session_id: string; student_id: string; scanned_at: string; status: string | null; snack_claimed_at: string | null }[])
        .map((e) => [`${e.session_id}|${e.student_id}`, {
          id: e.id,
          refrigerio: e.snack_claimed_at !== null,
          hora: new Date(e.scanned_at).toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' }),
          estado: (e.status === 'tarde' ? 'tarde' : 'presente') as Estado,
        }]),
    ))
    setJustificaciones(new Map(
      ((justifsRaw ?? []) as { session_id: string; student_id: string; reason: string }[])
        .map((j) => [`${j.session_id}|${j.student_id}`, j.reason]),
    ))

    setCargandoCuadro(false)
  }, [cohorteId])

  useEffect(() => {
    void cargarCuadro()
  }, [cargarCuadro])

  async function marcarAMano(estudianteId: string) {
    setMarcando(estudianteId)
    const supabase = createClient()

    let idSesion = sesionHoy?.id ?? null
    if (!idSesion) {
      const nueva = await asegurarSesionDeHoy(supabase)
      idSesion = nueva?.id ?? null
    }
    if (!idSesion) {
      setMarcando(null)
      return
    }

    const { data: { user } } = await supabase.auth.getUser()
    await supabase.from('attendance_events').insert({
      session_id: idSesion,
      student_id: estudianteId,
      scanned_by: user?.id,
      method: 'manual',
      manual_reason: RAZON_MANUAL,
    })

    await cargarCuadro()
    setMarcando(null)
  }

  async function quitarAsistencia(estudianteId: string, eventoId: string) {
    setMarcando(estudianteId)
    const { error } = await createClient().rpc('fn_quitar_asistencia' as never, { p_event_id: eventoId } as never)
    if (error) setErrorAccion(error.message)
    await cargarCuadro()
    setMarcando(null)
  }

  async function confirmarAccion() {
    const c = confirmar
    if (!c) return
    setConfirmar(null)
    setErrorAccion(null)
    if (c.tipo === 'marcar') await marcarAMano(c.estudianteId)
    else if (c.eventoId) await quitarAsistencia(c.estudianteId, c.eventoId)
  }

  async function justificar(sessionId: string, estudianteId: string) {
    const motivo = window.prompt('Motivo de la justificación (ej. reposo médico, fallecimiento familiar):')
    if (!motivo || !motivo.trim()) return

    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    const { error } = await supabase.from('attendance_justifications').insert({
      session_id: sessionId,
      student_id: estudianteId,
      reason: motivo.trim(),
      justified_by: user?.id ?? null,
    })

    if (!error) {
      setJustificaciones((prev) => new Map(prev).set(`${sessionId}|${estudianteId}`, motivo.trim()))
    }
  }

  // Solo importa para la entrega de refrigerio (claim-snack exige la sesión
  // "abierta"); la asistencia por QR ya funciona con la sesión "programada".
  // Respaldo por si el profesor todavía no tiene cuenta creada un sábado.
  async function abrirOCerrar() {
    setCambiandoEstado(true)
    const supabase = createClient()

    let idSesion = sesionHoy?.id ?? null
    if (!idSesion) {
      const nueva = await asegurarSesionDeHoy(supabase)
      idSesion = nueva?.id ?? null
    }
    if (!idSesion) {
      setCambiandoEstado(false)
      return
    }

    const nuevoEstado = sesionHoy?.status === 'abierta' ? 'cerrada' : 'abierta'
    await supabase.from('class_sessions').update({ status: nuevoEstado }).eq('id', idSesion)
    await cargarCuadro()
    setCambiandoEstado(false)
  }

  const modulosDisponibles = useMemo(() => {
    const m = new Map<string, string>()
    for (const x of sesiones) if (x.moduloId && x.moduloNombre) m.set(x.moduloId, x.moduloNombre)
    return [...m.entries()].map(([id, nombre]) => ({ id, nombre }))
  }, [sesiones])
  const sesionesVista = useMemo(
    () => (moduloFiltro ? sesiones.filter((x) => x.moduloId === moduloFiltro) : sesiones),
    [sesiones, moduloFiltro],
  )

  // El cruce estudiante × sesión: la ausencia no es una fila en la base, es
  // la falta de un evento. Si esa ausencia tiene justificación, se muestra
  // "justificado" en vez de "ausente".
  const filas = useMemo(() => estudiantes.map((e) => ({
    ...e,
    celdas: sesionesVista.map((s): Celda => {
      const clave = `${s.id}|${e.id}`
      const evento = eventos.get(clave)
      const justificacion = justificaciones.get(clave) ?? null
      return {
        sessionId: s.id,
        fecha: s.fecha,
        estado: evento ? evento.estado : (justificacion ? 'justificado' : 'ausente'),
        hora: evento?.hora ?? null,
        justificacion,
        esHoy: s.fecha === hoyISO,
        eventoId: evento?.id ?? null,
        refrigerio: evento?.refrigerio ?? false,
      }
    }),
  })), [estudiantes, sesionesVista, eventos, justificaciones, hoyISO])

  const texto = busqueda.trim().toLowerCase()
  const filasFiltradas = filas.filter(
    (f) => !texto || f.nombre.toLowerCase().includes(texto) || f.cedula.toLowerCase().includes(texto),
  )

  const registradosHoy = sesionHoy
    ? filas.filter((f) => f.celdas.some((c) => c.esHoy && (c.estado === 'presente' || c.estado === 'tarde'))).length
    : 0

  // Tabla de Excel sin depender de ninguna librería externa (npm audit marcó
  // la única disponible, `xlsx`/SheetJS, con vulnerabilidades altas sin
  // parche). Excel abre nativamente una tabla HTML con este tipo MIME y
  // extensión .xls — mismo resultado, sin ese riesgo.
  function descargarExcel() {
    const cohorte = cohortes.find((c) => c.id === cohorteId)
    const escapar = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

    const encabezados = `<th>Nombre y apellido</th><th>Cédula</th><th>Teléfono</th>`
      + sesionesVista.map((s) => `<th>${s.fecha}</th>`).join('')

    const filasHTML = filasFiltradas
      .map((f) => `<tr>
        <td>${escapar(f.nombre)}</td>
        <td>${escapar(f.cedula)}</td>
        <td>${escapar(f.telefono ?? '')}</td>
        ${f.celdas.map((c) => `<td>${
          c.estado === 'presente' || c.estado === 'tarde' ? `Sí (${c.hora})`
          : c.estado === 'justificado' ? 'Justificado'
          : 'No'
        }</td>`).join('')}
      </tr>`)
      .join('')

    const html = `<html xmlns:x="urn:schemas-microsoft-com:office:excel">
      <head><meta charset="utf-8">
        <!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet>
        <x:Name>${escapar(cohorte?.nombre ?? 'Asistencia')}</x:Name>
        <x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions>
        </x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]-->
      </head>
      <body>
        <table border="1">
          <thead><tr>${encabezados}</tr></thead>
          <tbody>${filasHTML}</tbody>
        </table>
      </body>
    </html>`

    const blob = new Blob(['﻿' + html], { type: 'application/vnd.ms-excel;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `asistencia_${(cohorte?.nombre ?? 'programa').replace(/[^a-zA-Z0-9]/g, '_')}.xls`
    a.click()
    URL.revokeObjectURL(url)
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
        titulo="Asistencia"
        descripcion="Todas las fechas, de un vistazo — igual que la hoja de firmas."
      />

      <Regla delay={60} />

      {sesionHoy && (
        <Dato
          valor={registradosHoy}
          etiqueta={`Registrados hoy · ${cohortes.find((c) => c.id === cohorteId)?.nombre ?? 'este programa'}`}
          tono="exito"
        />
      )}

      {cohortes.length > 0 && !sesionHoy && !hoyEsDiaDeClase && (
        <div className="rounded-lg border border-zr-border bg-zr-surface px-5 py-4">
          <p className="text-sm font-semibold text-zr-text">Hoy no es día de clases de esta cohorte</p>
          <p className="mt-0.5 text-xs text-zr-text-muted">
            Sus clases son: {diasCohorte ?? 'sábados'}. No se abre ninguna sesión hoy.
          </p>
        </div>
      )}

      {cohortes.length > 0 && (sesionHoy || hoyEsDiaDeClase) && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-zr-border bg-zr-surface px-5 py-4">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-zr-text">
              Sesión de hoy {sesionHoy?.status === 'abierta' ? 'abierta' : sesionHoy?.status === 'cerrada' ? 'cerrada' : 'sin abrir'}
            </p>
            <p className="mt-0.5 text-xs text-zr-text-muted">
              Solo hace falta abrirla para entregar refrigerio. El QR de asistencia funciona igual sin esto.
            </p>
          </div>
          <button
            onClick={abrirOCerrar}
            disabled={cambiandoEstado}
            className={`shrink-0 rounded-lg px-4 py-2.5 text-sm font-bold disabled:opacity-50 ${
              sesionHoy?.status === 'abierta'
                ? 'border border-zr-border text-zr-text'
                : 'bg-zr-blue text-white'
            }`}
          >
            {cambiandoEstado ? '…' : sesionHoy?.status === 'abierta' ? 'Cerrar' : 'Abrir'}
          </button>
        </div>
      )}

      {cohortes.length === 0 ? (
        <EstadoVacio titulo="Sin programas" explicacion="Todavía no hay programas creados." />
      ) : (
        <>
          <div className="flex gap-2 overflow-x-auto pb-1 zr-scroll-x">
            {cohortes.map((c) => (
              <button
                key={c.id}
                onClick={() => { setCohorteId(c.id); setModuloFiltro('') }}
                className={`shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
                  cohorteId === c.id
                    ? 'border-zr-blue bg-zr-blue/15 text-zr-blue'
                    : 'border-zr-border text-zr-text-muted'
                }`}
              >
                {c.nombre}
              </button>
            ))}
          </div>

          {modulosDisponibles.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1 zr-scroll-x">
              {[{ id: '', nombre: 'Todos los módulos' }, ...modulosDisponibles].map((m) => (
                <button
                  key={m.id}
                  onClick={() => setModuloFiltro(m.id)}
                  className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    moduloFiltro === m.id ? 'border-zr-blue bg-zr-blue/15 text-zr-blue' : 'border-zr-border text-zr-text-muted'
                  }`}
                >
                  {m.nombre}
                </button>
              ))}
            </div>
          )}

          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por nombre o cédula…"
            className="w-full rounded-lg border border-zr-border bg-zr-surface px-5 py-3.5 text-base text-zr-text placeholder-zr-text-muted focus:border-zr-blue focus:outline-none"
          />

          {filasFiltradas.length > 0 && (
            <button
              onClick={descargarExcel}
              className="w-full rounded-lg border border-zr-border py-3 text-sm font-semibold text-zr-text"
            >
              Descargar este programa (Excel)
            </button>
          )}

          {cargandoCuadro ? (
            <p className="text-sm text-zr-text-muted">Cargando…</p>
          ) : filasFiltradas.length === 0 ? (
            <EstadoVacio
              titulo="Sin resultados"
              explicacion={filas.length === 0 ? 'Este programa todavía no tiene estudiantes.' : 'Nadie coincide con la búsqueda.'}
            />
          ) : sesionesVista.length === 0 ? (
            <EstadoVacio
              titulo="Todavía no hay sesiones"
              explicacion="En cuanto exista la primera sesión de este programa, aquí aparece la primera columna."
            />
          ) : (
            <>
              {/* Computadora (≥1024px): tabla completa, columna de nombre
                  fija, fechas deslizables. */}
              <TiraDeFechas className="hidden max-h-[65dvh] overflow-auto rounded-lg border border-zr-border lg:block" cantidad={sesionesVista.length}>
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="bg-zr-surface">
                      <th className="sticky left-0 top-0 z-20 w-[210px] min-w-[200px] max-w-[220px] border-b border-r border-zr-border bg-zr-surface px-4 py-3 text-left font-bold text-zr-text shadow-[2px_0_8px_rgba(0,0,0,0.25)]">
                        Estudiante
                      </th>
                      {sesionesVista.map((s) => (
                        <th
                          key={s.id}
                          className={`sticky top-0 z-10 min-w-[92px] border-b border-zr-border bg-zr-surface px-3 py-3 text-center font-bold text-zr-text-muted ${
                            s.fecha === hoyISO ? 'bg-zr-blue/10 text-zr-blue' : ''
                          }`}
                        >
                          {fechaCorta(s.fecha)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filasFiltradas.map((f) => (
                      <tr key={f.id} className="border-b border-zr-border last:border-b-0">
                        <td className="sticky left-0 z-10 w-[210px] min-w-[200px] max-w-[220px] border-r border-zr-border bg-zr-surface px-4 py-3 shadow-[2px_0_8px_rgba(0,0,0,0.25)]">
                          <p className="line-clamp-2 break-words font-semibold leading-snug text-zr-text" title={f.nombre}>{f.nombre}</p>
                          <p className="mt-0.5 truncate text-xs tabular-nums text-zr-text-muted">{f.cedula} · {f.telefono ?? 'sin teléfono'}</p>
                        </td>
                        {f.celdas.map((c) => (
                          <CeldaAsistencia
                            key={c.sessionId}
                            celda={c}
                            marcando={marcando === f.id}
                            onMarcar={() => setConfirmar({ tipo: 'marcar', estudianteId: f.id, nombre: f.nombre, eventoId: null })}
                            onQuitar={() => setConfirmar({ tipo: 'quitar', estudianteId: f.id, nombre: f.nombre, eventoId: c.eventoId })}
                            onJustificar={() => justificar(c.sessionId, f.id)}
                          />
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TiraDeFechas>

              {/* Teléfono: una tarjeta por estudiante, con una tira
                  horizontal de chips (uno por fecha) en vez de una tabla
                  que no cabría en la pantalla. */}
              <div className="space-y-3 lg:hidden">
                {filasFiltradas.map((f) => (
                  <div key={f.id} className="zr-card p-4">
                    <p className="line-clamp-2 break-words text-sm font-semibold text-zr-text">{f.nombre}</p>
                    <p className="text-xs tabular-nums text-zr-text-muted">{f.cedula} · {f.telefono ?? 'sin teléfono'}</p>
                    <TiraDeFechas className="mt-3 flex gap-2 overflow-x-auto pb-1 zr-scroll-x" cantidad={f.celdas.length}>
                      {f.celdas.map((c) => (
                        <ChipAsistencia
                          key={c.sessionId}
                          celda={c}
                          marcando={marcando === f.id}
                          onMarcar={() => setConfirmar({ tipo: 'marcar', estudianteId: f.id, nombre: f.nombre, eventoId: null })}
                          onQuitar={() => setConfirmar({ tipo: 'quitar', estudianteId: f.id, nombre: f.nombre, eventoId: c.eventoId })}
                          onJustificar={() => justificar(c.sessionId, f.id)}
                        />
                      ))}
                    </TiraDeFechas>
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}

      {errorAccion && (
        <p role="alert" className="fixed inset-x-4 bottom-[calc(7rem+env(safe-area-inset-bottom))] z-[60] mx-auto max-w-md rounded-lg border border-zr-error/40 bg-zr-surface px-4 py-3 text-sm text-zr-error shadow-lg" onClick={() => setErrorAccion(null)}>
          {errorAccion}
        </p>
      )}

      {confirmar && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/60 p-4 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="titulo-confirmar-asistencia">
          <div className="zr-card w-full max-w-sm p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-5">
            <p id="titulo-confirmar-asistencia" className="text-base font-bold text-zr-text">
              {confirmar.tipo === 'marcar' ? '¿Marcar asistencia a mano?' : '¿Quitar esta asistencia?'}
            </p>
            <p className="mt-2 text-sm text-zr-text-muted">
              {confirmar.tipo === 'marcar'
                ? <>Confirma que <strong className="text-zr-text">{confirmar.nombre}</strong> está hoy en el salón. Si no vino, no lo marques: para eso está Justificar.</>
                : <>Se quitará la asistencia de hoy de <strong className="text-zr-text">{confirmar.nombre}</strong>. Úsalo solo si se marcó por error. Queda registrado quién la quitó.</>}
            </p>
            <div className="mt-5 flex gap-3">
              <button onClick={() => setConfirmar(null)} className="min-h-[44px] flex-1 rounded-lg border border-zr-border px-4 text-sm font-bold text-zr-text">
                Cancelar
              </button>
              <button
                onClick={() => void confirmarAccion()}
                className={`min-h-[44px] flex-1 rounded-lg px-4 text-sm font-bold text-white ${confirmar.tipo === 'marcar' ? 'bg-zr-blue' : 'bg-zr-error'}`}
              >
                {confirmar.tipo === 'marcar' ? 'Sí, está presente' : 'Sí, quitarla'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/**
 * Contenedor con scroll horizontal que arranca mostrando las fechas MÁS
 * RECIENTES (la derecha), no las del principio del programa: con muchos
 * sábados ya cursados, lo que importa es la fecha de hoy (pedido de
 * administración, oct. 2026). La persona puede deslizar hacia atrás.
 */
function TiraDeFechas({ className, cantidad, children }: { className: string; cantidad: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (el) el.scrollLeft = el.scrollWidth
  }, [cantidad])
  return <div ref={ref} className={className}>{children}</div>
}

/** Solo se quita la asistencia de hoy y si todavía no se entregó el refrigerio
 * (lo mismo que exige `fn_quitar_asistencia`, migración 244). */
function puedeQuitar(celda: Celda) {
  return celda.esHoy && celda.eventoId !== null && !celda.refrigerio
}

function CeldaAsistencia({
  celda, marcando, onMarcar, onQuitar, onJustificar,
}: { celda: Celda; marcando: boolean; onMarcar: () => void; onQuitar: () => void; onJustificar: () => void }) {
  if (celda.estado === 'presente' || celda.estado === 'tarde') {
    return (
      <td className="border-l border-zr-border px-2 py-3 text-center" title={ETIQUETA_ESTADO[celda.estado]}>
        <div className="flex flex-col items-center gap-0.5">
          <IconoCheck size={16} className={celda.estado === 'tarde' ? 'text-zr-warning' : 'text-zr-success'} />
          <span className="text-[10px] text-zr-text-muted">{celda.hora}</span>
          {puedeQuitar(celda) && (
            <button
              onClick={onQuitar}
              disabled={marcando}
              className="mt-0.5 text-[10px] font-bold text-zr-error/80 underline decoration-dotted disabled:opacity-50"
            >
              {marcando ? '…' : 'Quitar'}
            </button>
          )}
        </div>
      </td>
    )
  }

  if (celda.estado === 'justificado') {
    return (
      <td className="border-l border-zr-border px-2 py-3 text-center" title={celda.justificacion ?? ''}>
        <span className="text-xs font-bold text-zr-text-muted">J</span>
      </td>
    )
  }

  // Ausente: hoy se puede marcar a mano (llegó y se le olvidó el QR); una
  // fecha pasada solo se puede justificar, no inventar que sí vino.
  return (
    <td className="border-l border-zr-border px-2 py-3 text-center">
      {celda.esHoy ? (
        <button
          onClick={onMarcar}
          disabled={marcando}
          className="text-xs font-bold text-zr-blue-mid underline decoration-dotted disabled:opacity-50"
        >
          {marcando ? '…' : 'Marcar'}
        </button>
      ) : (
        <button
          onClick={onJustificar}
          className="text-xs font-bold text-zr-error/70 underline decoration-dotted"
        >
          Justificar
        </button>
      )}
    </td>
  )
}

function ChipAsistencia({
  celda, marcando, onMarcar, onQuitar, onJustificar,
}: { celda: Celda; marcando: boolean; onMarcar: () => void; onQuitar: () => void; onJustificar: () => void }) {
  const base = 'flex shrink-0 flex-col items-center justify-center gap-0.5 rounded-lg px-2.5 py-2 text-center min-w-[52px]'

  if (celda.estado === 'presente' || celda.estado === 'tarde') {
    return (
      <div className={`${base} bg-zr-success/12`}>
        <IconoCheck size={14} className={celda.estado === 'tarde' ? 'text-zr-warning' : 'text-zr-success'} />
        <span className="text-[10px] font-semibold text-zr-text-muted">{fechaCorta(celda.fecha)}</span>
        {puedeQuitar(celda) && (
          <button
            onClick={onQuitar}
            disabled={marcando}
            className="text-[10px] font-bold text-zr-error/80 underline decoration-dotted disabled:opacity-50"
          >
            {marcando ? '…' : 'Quitar'}
          </button>
        )}
      </div>
    )
  }

  if (celda.estado === 'justificado') {
    return (
      <div className={`${base} bg-zr-border/40`}>
        <span className="text-xs font-bold text-zr-text-muted">J</span>
        <span className="text-[10px] font-semibold text-zr-text-muted">{fechaCorta(celda.fecha)}</span>
      </div>
    )
  }

  return (
    <button
      onClick={celda.esHoy ? onMarcar : onJustificar}
      disabled={marcando}
      className={`${base} border border-dashed border-zr-error/40 bg-zr-error/8 disabled:opacity-50`}
    >
      <span className="text-[10px] font-bold text-zr-error/80">{celda.esHoy ? (marcando ? '…' : 'Marcar') : 'Justif.'}</span>
      <span className="text-[10px] font-semibold text-zr-text-muted">{fechaCorta(celda.fecha)}</span>
    </button>
  )
}
