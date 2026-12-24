'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Encabezado, Etiqueta, Regla } from '@/components/ui/Editorial'
import { EstadoVacio } from '@/components/ui/EstadoVacio'
import type { UserRole } from '@/lib/types'

type TipoSolicitud = 'coordinacion' | 'mejora_app'
type PrioridadSolicitud = 'baja' | 'media' | 'alta' | 'urgente'
type EstadoSolicitud = 'pendiente' | 'en_revision' | 'aprobada' | 'rechazada' | 'hecha'

interface SolicitudInterna {
  id: string
  folio: number
  tipo: TipoSolicitud
  area_origen: string
  area_destino: string
  titulo: string
  descripcion: string
  prioridad: PrioridadSolicitud
  estado: EstadoSolicitud
  created_by: string
  resolved_by: string | null
  resolved_at: string | null
  created_at: string
  updated_at: string
  autor?: { full_name: string | null; role: string | null } | null
}

interface ComentarioSolicitud {
  id: string
  request_id: string
  author_id: string
  body: string
  created_at: string
  autor?: { full_name: string | null; role: string | null } | null
}

const AREAS: { valor: string; etiqueta: string }[] = [
  { valor: 'direccion_general',   etiqueta: 'Dirección General' },
  { valor: 'direccion_academica', etiqueta: 'Dirección Académica' },
  { valor: 'administracion',      etiqueta: 'Administración / Finanzas' },
  { valor: 'docencia',            etiqueta: 'Docencia / Profesores' },
  { valor: 'ventas',              etiqueta: 'Ventas / Inscripciones' },
  { valor: 'zr_coffee',           etiqueta: 'ZR Coffee / Cantina' },
  { valor: 'desarrollo_app',      etiqueta: 'Desarrollo / ZR App' },
]

const AREA_POR_ROL: Record<string, string> = {
  super_admin: 'direccion_general',
  direccion_academica: 'direccion_academica',
  admin: 'administracion',
  profesor: 'docencia',
  vendedor: 'ventas',
  zr_coffee: 'zr_coffee',
}

type TonoEtiquetaLocal = 'exito' | 'aviso' | 'error' | 'info' | 'neutro'

const ETIQUETA_ESTADO: Record<EstadoSolicitud, { texto: string; tono: TonoEtiquetaLocal }> = {
  pendiente:   { texto: 'Pendiente',   tono: 'aviso' },
  en_revision: { texto: 'En revisión', tono: 'info' },
  aprobada:    { texto: 'Aprobada',    tono: 'exito' },
  rechazada:   { texto: 'Rechazada',   tono: 'error' },
  hecha:       { texto: 'Hecha',       tono: 'exito' },
}

const ETIQUETA_PRIORIDAD: Record<PrioridadSolicitud, { texto: string; tono: TonoEtiquetaLocal }> = {
  baja:    { texto: 'Baja',    tono: 'neutro' },
  media:   { texto: 'Media',   tono: 'info' },
  alta:    { texto: 'Alta',    tono: 'aviso' },
  urgente: { texto: 'Urgente', tono: 'error' },
}

function nombreArea(valor: string): string {
  return AREAS.find((a) => a.valor === valor)?.etiqueta ?? valor
}

function formatearFecha(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('es-VE', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return iso
  }
}

export default function SolicitudesInternasPage() {
  const [userId, setUserId] = useState<string | null>(null)
  const [rol, setRol] = useState<UserRole | null>(null)
  const [solicitudes, setSolicitudes] = useState<SolicitudInterna[]>([])
  const [cargando, setCargando] = useState(true)
  const [tablaFaltante, setTablaFaltante] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  // Filtros
  const [filtroTipo, setFiltroTipo] = useState<'todas' | TipoSolicitud>('todas')
  const [filtroEstado, setFiltroEstado] = useState<'todas' | EstadoSolicitud>('todas')

  // Modal nueva solicitud
  const [creandoAbierto, setCreandoAbierto] = useState(false)
  const [tipo, setTipo] = useState<TipoSolicitud>('coordinacion')
  const [areaOrigen, setAreaOrigen] = useState('administracion')
  const [areaDestino, setAreaDestino] = useState('direccion_academica')
  const [prioridad, setPrioridad] = useState<PrioridadSolicitud>('media')
  const [titulo, setTitulo] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [guardando, setGuardando] = useState(false)

  // Detalle + comentarios
  const [seleccionada, setSeleccionada] = useState<SolicitudInterna | null>(null)
  const [comentarios, setComentarios] = useState<ComentarioSolicitud[]>([])
  const [cargandoComentarios, setCargandoComentarios] = useState(false)
  const [nuevoComentario, setNuevoComentario] = useState('')
  const [enviandoComentario, setEnviandoComentario] = useState(false)
  const [actualizandoEstado, setActualizandoEstado] = useState(false)

  const puedeGestionarEstado = useCallback((s: SolicitudInterna) => {
    if (!rol || !userId) return false
    return ['super_admin', 'direccion_academica', 'admin'].includes(rol) || s.created_by === userId
  }, [rol, userId])

  const cargarSolicitudes = useCallback(async () => {
    setCargando(true)
    setErrorMsg(null)
    const supabase = createClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      setCargando(false)
      return
    }
    setUserId(user.id)

    const { data: perfil } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle()

    const rolActual = (perfil?.role as UserRole | undefined) ?? null
    setRol(rolActual)
    if (rolActual && AREA_POR_ROL[rolActual]) {
      setAreaOrigen(AREA_POR_ROL[rolActual])
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase as any)
      .from('internal_requests')
      .select('*, autor:profiles!internal_requests_created_by_fkey(full_name, role)')
      .order('created_at', { ascending: false })
      .limit(100)

    if (error) {
      const msg = String(error.message || '')
      if (msg.includes('internal_requests') || error.code === '42P01' || error.code === 'PGRST205') {
        setTablaFaltante(true)
      } else {
        setErrorMsg('No se pudieron cargar las solicitudes internas.')
      }
      setCargando(false)
      return
    }

    setTablaFaltante(false)
    setSolicitudes((data ?? []) as SolicitudInterna[])
    setCargando(false)
  }, [])

  useEffect(() => {
    void cargarSolicitudes()
  }, [cargarSolicitudes])

  const abrirDetalle = useCallback(async (s: SolicitudInterna) => {
    setSeleccionada(s)
    setCargandoComentarios(true)
    setComentarios([])
    const supabase = createClient()
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data } = await (supabase as any)
      .from('internal_request_comments')
      .select('*, autor:profiles!internal_request_comments_author_id_fkey(full_name, role)')
      .eq('request_id', s.id)
      .order('created_at', { ascending: true })

    setComentarios((data ?? []) as ComentarioSolicitud[])
    setCargandoComentarios(false)
  }, [])

  const crearSolicitud = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!userId || titulo.trim().length < 3 || descripcion.trim().length < 5) return
    setGuardando(true)
    setErrorMsg(null)
    const supabase = createClient()

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabase as any)
      .from('internal_requests')
      .insert({
        tipo,
        area_origen: areaOrigen,
        area_destino: areaDestino,
        prioridad,
        titulo: titulo.trim(),
        descripcion: descripcion.trim(),
        created_by: userId,
      })

    setGuardando(false)
    if (error) {
      setErrorMsg('No se pudo registrar la solicitud. Verifica los campos.')
      return
    }

    setTitulo('')
    setDescripcion('')
    setPrioridad('media')
    setCreandoAbierto(false)
    await cargarSolicitudes()
  }

  const cambiarEstado = async (s: SolicitudInterna, nuevoEstado: EstadoSolicitud) => {
    if (!userId || !puedeGestionarEstado(s)) return
    setActualizandoEstado(true)
    const supabase = createClient()
    const esFinal = nuevoEstado === 'hecha' || nuevoEstado === 'rechazada'

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabase as any)
      .from('internal_requests')
      .update({
        estado: nuevoEstado,
        resolved_by: esFinal ? userId : null,
        resolved_at: esFinal ? new Date().toISOString() : null,
      })
      .eq('id', s.id)

    setActualizandoEstado(false)
    if (!error) {
      const actualizada = { ...s, estado: nuevoEstado }
      setSeleccionada(actualizada)
      setSolicitudes((prev) => prev.map((item) => (item.id === s.id ? actualizada : item)))
    }
  }

  const agregarComentario = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!userId || !seleccionada || !nuevoComentario.trim()) return
    setEnviandoComentario(true)
    const supabase = createClient()

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabase as any)
      .from('internal_request_comments')
      .insert({
        request_id: seleccionada.id,
        author_id: userId,
        body: nuevoComentario.trim(),
      })

    setEnviandoComentario(false)
    if (!error) {
      setNuevoComentario('')
      await abrirDetalle(seleccionada)
    }
  }

  const filtradas = useMemo(() => {
    return solicitudes.filter((s) => {
      if (filtroTipo !== 'todas' && s.tipo !== filtroTipo) return false
      if (filtroEstado !== 'todas' && s.estado !== filtroEstado) return false
      return true
    })
  }, [solicitudes, filtroTipo, filtroEstado])

  const conteos = useMemo(() => ({
    pendiente: solicitudes.filter((s) => s.estado === 'pendiente').length,
    en_revision: solicitudes.filter((s) => s.estado === 'en_revision').length,
    aprobada: solicitudes.filter((s) => s.estado === 'aprobada').length,
    hecha: solicitudes.filter((s) => s.estado === 'hecha').length,
  }), [solicitudes])

  return (
    <div className="mx-auto max-w-4xl px-4 pb-24 pt-4 sm:px-6">
      <div id="tour-solicitudes-header">
        <Encabezado
          sobretitulo="Prototipo · Solo personal"
          titulo="Solicitudes internas"
          descripcion="Canal formal entre coordinaciones y para solicitar mejoras o cambios en ZR App."
          accion={
            !tablaFaltante ? (
              <button
                type="button"
                onClick={() => setCreandoAbierto(true)}
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-zr-blue px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-90"
              >
                + Nueva solicitud
              </button>
            ) : undefined
          }
        />
      </div>

      {tablaFaltante && (
        <div className="zr-card mt-6 border-zr-warning/40 p-5 text-sm text-zr-text">
          <p className="font-semibold text-zr-warning">Migración 260 pendiente en Staging</p>
          <p className="mt-1 text-zr-text-muted">
            Este prototipo está listo en código, pero falta aplicar{' '}
            <code className="rounded bg-zr-surface px-1.5 py-0.5 text-xs text-zr-text">
              supabase/migrations/260_prototipo_solicitudes_internas.sql
            </code>{' '}
            en Supabase Staging para comenzar a registrar solicitudes.
          </p>
        </div>
      )}

      {errorMsg && (
        <div className="mt-4 rounded-xl border border-zr-error/40 bg-zr-error/10 px-4 py-3 text-sm text-zr-error">
          {errorMsg}
        </div>
      )}

      {!tablaFaltante && (
        <>
          {/* Resumen por estado */}
          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {([
              { clave: 'pendiente',   etiqueta: 'Pendientes',  valor: conteos.pendiente },
              { clave: 'en_revision', etiqueta: 'En revisión', valor: conteos.en_revision },
              { clave: 'aprobada',    etiqueta: 'Aprobadas',   valor: conteos.aprobada },
              { clave: 'hecha',       etiqueta: 'Hechas',      valor: conteos.hecha },
            ] as const).map((kpi) => {
              const activo = filtroEstado === kpi.clave
              return (
                <button
                  key={kpi.clave}
                  type="button"
                  onClick={() => setFiltroEstado(activo ? 'todas' : kpi.clave)}
                  className={`zr-card p-3.5 text-left transition ${
                    activo
                      ? 'border-zr-blue ring-1 ring-zr-blue'
                      : 'hover:border-zr-text-muted/40'
                  }`}
                >
                  <p className="text-2xl font-bold tabular-nums text-zr-text">{kpi.valor}</p>
                  <p className="mt-0.5 text-xs text-zr-text-muted">{kpi.etiqueta}</p>
                </button>
              )
            })}
          </div>

          {/* Filtros */}
          <div className="mt-5 flex flex-wrap items-center gap-2">
            {([
              { valor: 'todas',        texto: 'Todas' },
              { valor: 'coordinacion', texto: 'Entre coordinaciones' },
              { valor: 'mejora_app',   texto: 'Mejoras de la app' },
            ] as const).map((tab) => (
              <button
                key={tab.valor}
                type="button"
                onClick={() => setFiltroTipo(tab.valor)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  filtroTipo === tab.valor
                    ? 'bg-zr-blue text-white'
                    : 'border border-zr-border bg-zr-surface text-zr-text-muted hover:text-zr-text'
                }`}
              >
                {tab.texto}
              </button>
            ))}

            {filtroEstado !== 'todas' && (
              <button
                type="button"
                onClick={() => setFiltroEstado('todas')}
                className="ml-auto text-xs font-medium text-zr-blue underline"
              >
                Quitar filtro de estado
              </button>
            )}
          </div>

          <Regla />

          {/* Lista */}
          {cargando ? (
            <p className="py-10 text-center text-sm text-zr-text-muted">Cargando solicitudes…</p>
          ) : filtradas.length === 0 ? (
            <EstadoVacio
              titulo="Sin solicitudes aquí"
              explicacion="Crea la primera solicitud formal entre coordinaciones o para pedir un cambio en ZR App."
              accion={{ texto: '+ Nueva solicitud', onClick: () => setCreandoAbierto(true) }}
            />
          ) : (
            <div className="mt-4 space-y-3">
              {filtradas.map((s) => {
                const est = ETIQUETA_ESTADO[s.estado]
                const prio = ETIQUETA_PRIORIDAD[s.prioridad]
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => void abrirDetalle(s)}
                    className="zr-card block w-full p-4 text-left transition hover:border-zr-blue/50"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-zr-text-muted">
                        #SOL-{String(s.folio).padStart(3, '0')}
                      </span>
                      <Etiqueta tono={s.tipo === 'mejora_app' ? 'info' : 'neutro'}>
                        {s.tipo === 'mejora_app' ? 'Mejora de la app' : 'Entre coordinaciones'}
                      </Etiqueta>
                      <Etiqueta tono={prio.tono}>{prio.texto}</Etiqueta>
                      <div className="ml-auto">
                        <Etiqueta tono={est.tono}>{est.texto}</Etiqueta>
                      </div>
                    </div>

                    <h3 className="mt-2 text-base font-semibold text-zr-text">{s.titulo}</h3>
                    <p className="mt-1 line-clamp-2 text-sm text-zr-text-muted">{s.descripcion}</p>

                    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zr-text-muted">
                      <span>
                        <strong className="font-medium text-zr-text">{nombreArea(s.area_origen)}</strong>
                        {' → '}
                        <strong className="font-medium text-zr-text">{nombreArea(s.area_destino)}</strong>
                      </span>
                      <span>·</span>
                      <span>{s.autor?.full_name || 'Personal'}</span>
                      <span className="ml-auto">{formatearFecha(s.created_at)}</span>
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </>
      )}

      {/* Modal: Nueva solicitud */}
      {creandoAbierto && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 p-3 backdrop-blur-sm sm:items-center">
          <div className="zr-card max-h-[90dvh] w-full max-w-lg overflow-y-auto bg-zr-surface p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-zr-text">Nueva solicitud formal</h2>
              <button
                type="button"
                onClick={() => setCreandoAbierto(false)}
                className="rounded-lg px-2.5 py-1 text-sm text-zr-text-muted hover:bg-zr-bg"
              >
                Cerrar
              </button>
            </div>

            <form onSubmit={crearSolicitud} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-zr-text-muted">
                  Tipo de solicitud
                </label>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setTipo('coordinacion')
                      if (areaDestino === 'desarrollo_app') setAreaDestino('direccion_academica')
                    }}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      tipo === 'coordinacion'
                        ? 'border-zr-blue bg-zr-blue/15 text-zr-blue'
                        : 'border-zr-border text-zr-text-muted'
                    }`}
                  >
                    Entre coordinaciones
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTipo('mejora_app')
                      setAreaDestino('desarrollo_app')
                    }}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      tipo === 'mejora_app'
                        ? 'border-zr-blue bg-zr-blue/15 text-zr-blue'
                        : 'border-zr-border text-zr-text-muted'
                    }`}
                  >
                    Cambio / mejora de app
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-zr-text-muted">Área que solicita</label>
                  <select
                    value={areaOrigen}
                    onChange={(e) => setAreaOrigen(e.target.value)}
                    className="mt-1 w-full min-w-0 rounded-xl border border-zr-border bg-zr-bg px-3 py-2 text-sm text-zr-text"
                  >
                    {AREAS.filter((a) => a.valor !== 'desarrollo_app').map((a) => (
                      <option key={a.valor} value={a.valor}>{a.etiqueta}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zr-text-muted">Dirigida a</label>
                  <select
                    value={areaDestino}
                    onChange={(e) => setAreaDestino(e.target.value)}
                    className="mt-1 w-full min-w-0 rounded-xl border border-zr-border bg-zr-bg px-3 py-2 text-sm text-zr-text"
                  >
                    {AREAS.map((a) => (
                      <option key={a.valor} value={a.valor}>{a.etiqueta}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zr-text-muted">Prioridad</label>
                <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                  {(['baja', 'media', 'alta', 'urgente'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPrioridad(p)}
                      className={`rounded-xl border py-1.5 text-xs font-medium capitalize transition ${
                        prioridad === p
                          ? 'border-zr-blue bg-zr-blue text-white'
                          : 'border-zr-border text-zr-text-muted'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zr-text-muted">Asunto</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={160}
                  value={titulo}
                  onChange={(e) => setTitulo(e.target.value)}
                  placeholder={
                    tipo === 'mejora_app'
                      ? 'Ej. Agregar filtro por cohorte en reportes'
                      : 'Ej. Solicitud de salón adicional para el sábado'
                  }
                  className="mt-1 w-full rounded-xl border border-zr-border bg-zr-bg px-3 py-2 text-sm text-zr-text"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zr-text-muted">Detalle y objetivo</label>
                <textarea
                  required
                  minLength={5}
                  maxLength={3000}
                  rows={4}
                  value={descripcion}
                  onChange={(e) => setDescripcion(e.target.value)}
                  placeholder="Explica qué necesitas, para cuándo y por qué es importante…"
                  className="mt-1 w-full rounded-xl border border-zr-border bg-zr-bg px-3 py-2 text-sm text-zr-text"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreandoAbierto(false)}
                  className="rounded-xl border border-zr-border px-4 py-2 text-sm font-medium text-zr-text-muted"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="rounded-xl bg-zr-blue px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {guardando ? 'Enviando…' : 'Registrar solicitud'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Detalle + seguimiento */}
      {seleccionada && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 p-3 backdrop-blur-sm sm:items-center">
          <div className="zr-card max-h-[90dvh] w-full max-w-2xl overflow-y-auto bg-zr-surface p-5 shadow-2xl">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-semibold text-zr-text-muted">
                  #SOL-{String(seleccionada.folio).padStart(3, '0')}
                </span>
                <Etiqueta tono={seleccionada.tipo === 'mejora_app' ? 'info' : 'neutro'}>
                  {seleccionada.tipo === 'mejora_app' ? 'Mejora de la app' : 'Entre coordinaciones'}
                </Etiqueta>
                <Etiqueta tono={ETIQUETA_PRIORIDAD[seleccionada.prioridad].tono}>
                  {ETIQUETA_PRIORIDAD[seleccionada.prioridad].texto}
                </Etiqueta>
              </div>
              <button
                type="button"
                onClick={() => setSeleccionada(null)}
                className="rounded-lg px-2.5 py-1 text-sm text-zr-text-muted hover:bg-zr-bg"
              >
                Cerrar
              </button>
            </div>

            <h2 className="mt-3 text-lg font-bold text-zr-text">{seleccionada.titulo}</h2>
            <p className="mt-1 text-xs text-zr-text-muted">
              <strong>{nombreArea(seleccionada.area_origen)}</strong> →{' '}
              <strong>{nombreArea(seleccionada.area_destino)}</strong> · Por{' '}
              {seleccionada.autor?.full_name || 'Personal'} · {formatearFecha(seleccionada.created_at)}
            </p>

            <div className="mt-4 whitespace-pre-wrap rounded-xl bg-zr-bg p-3.5 text-sm text-zr-text">
              {seleccionada.descripcion}
            </div>

            {/* Cambio de estado */}
            {puedeGestionarEstado(seleccionada) && (
              <div className="mt-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-zr-text-muted">
                  Estado de la solicitud
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {(['pendiente', 'en_revision', 'aprobada', 'hecha', 'rechazada'] as const).map((est) => (
                    <button
                      key={est}
                      type="button"
                      disabled={actualizandoEstado}
                      onClick={() => void cambiarEstado(seleccionada, est)}
                      className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                        seleccionada.estado === est
                          ? 'border-zr-blue bg-zr-blue text-white'
                          : 'border-zr-border bg-zr-bg text-zr-text-muted hover:text-zr-text'
                      }`}
                    >
                      {ETIQUETA_ESTADO[est].texto}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Hilo de seguimiento */}
            <div className="mt-5 border-t border-zr-border pt-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-zr-text-muted">
                Seguimiento y acuerdos ({comentarios.length})
              </p>

              {cargandoComentarios ? (
                <p className="mt-3 text-xs text-zr-text-muted">Cargando historial…</p>
              ) : comentarios.length === 0 ? (
                <p className="mt-3 text-xs text-zr-text-muted">Aún no hay comentarios registrados.</p>
              ) : (
                <div className="mt-3 space-y-2.5">
                  {comentarios.map((c) => (
                    <div key={c.id} className="rounded-xl border border-zr-border/70 bg-zr-bg/50 p-3">
                      <div className="flex items-center justify-between gap-2 text-xs text-zr-text-muted">
                        <span className="font-semibold text-zr-text">{c.autor?.full_name || 'Personal'}</span>
                        <span>{formatearFecha(c.created_at)}</span>
                      </div>
                      <p className="mt-1 whitespace-pre-wrap text-sm text-zr-text">{c.body}</p>
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={agregarComentario} className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={nuevoComentario}
                  onChange={(e) => setNuevoComentario(e.target.value)}
                  placeholder="Agregar respuesta, acuerdo o actualización…"
                  className="min-w-0 flex-1 rounded-xl border border-zr-border bg-zr-bg px-3 py-2 text-sm text-zr-text"
                />
                <button
                  type="submit"
                  disabled={enviandoComentario || !nuevoComentario.trim()}
                  className="rounded-xl bg-zr-blue px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
                >
                  Enviar
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
