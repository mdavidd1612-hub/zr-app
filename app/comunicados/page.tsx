'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Encabezado, Etiqueta, Regla, Seccion } from '@/components/ui/Editorial'
import { BotonVolver } from '@/components/ui/BotonVolver'
import { PantallaEsqueleto } from '@/components/ui/Esqueleto'
import { IconoCheck, IconoDuda } from '@/components/ui/Iconos'
import { mensajeError } from '@/lib/errores'
import type { UserRole } from '@/lib/types'

interface Comunicado {
  id: string
  title: string
  body: string
  cohort_id: string | null
  cohort_name: string | null
  author_name: string
  created_at: string
  read_at: string | null
  read_count: number
  total_recipients: number
}

interface CohorteActiva {
  id: string
  name: string
}

function esStaffComunicados(rol: UserRole | null): boolean {
  return rol === 'direccion_academica' || rol === 'super_admin' || rol === 'admin'
}

function puedeEliminarComunicados(rol: UserRole | null): boolean {
  return rol === 'direccion_academica' || rol === 'super_admin'
}

function inicioDeRol(rol: UserRole | null): string {
  if (esStaffComunicados(rol)) return '/panel'
  if (rol === 'profesor') return '/hoy'
  return '/'
}

function fechaCaracas(iso: string): string {
  return new Date(iso).toLocaleString('es-VE', {
    timeZone: 'America/Caracas',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function ComunicadosPage() {
  const router = useRouter()
  const [rol, setRol] = useState<UserRole | null>(null)
  const [comunicados, setComunicados] = useState<Comunicado[]>([])
  const [cohortes, setCohortes] = useState<CohorteActiva[]>([])
  const [cargando, setCargando] = useState(true)

  const [titulo, setTitulo] = useState('')
  const [cuerpo, setCuerpo] = useState('')
  const [cohorteId, setCohorteId] = useState('')
  const [publicando, setPublicando] = useState(false)
  const [marcandoId, setMarcandoId] = useState<string | null>(null)
  const [eliminandoId, setEliminandoId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [exito, setExito] = useState<string | null>(null)

  const cargar = useCallback(async () => {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      router.replace('/login')
      return
    }

    const { data: perfil } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle()

    const rolActual = (perfil?.role as UserRole | undefined) ?? null
    setRol(rolActual)

    if (esStaffComunicados(rolActual)) {
      const { data: cohs } = await supabase
        .from('cohorts')
        .select('id, name')
        .eq('status', 'activa')
        .order('name')
      setCohortes((cohs ?? []) as CohorteActiva[])
    }

    const { data, error: errRpc } = await supabase.rpc('listar_comunicados' as never)
    if (errRpc) {
      setError(mensajeError(errRpc.message))
    } else {
      setComunicados(((data ?? []) as unknown as Comunicado[]).map((c) => ({
        ...c,
        read_count: Number(c.read_count ?? 0),
        total_recipients: Number(c.total_recipients ?? 0),
      })))
    }
    setCargando(false)
  }, [router])

  useEffect(() => {
    let cancelado = false
    Promise.resolve().then(() => {
      if (!cancelado) void cargar()
    })
    return () => { cancelado = true }
  }, [cargar])

  async function publicar(e: React.FormEvent) {
    e.preventDefault()
    if (!titulo.trim() || !cuerpo.trim()) return
    setPublicando(true)
    setError(null)
    setExito(null)

    const supabase = createClient()
    const { error: errRpc } = await supabase.rpc('publicar_comunicado' as never, {
      p_title: titulo.trim(),
      p_body: cuerpo.trim(),
      p_cohort_id: cohorteId || null,
    } as never)

    setPublicando(false)
    if (errRpc) {
      setError(mensajeError(errRpc.message))
      return
    }

    setTitulo('')
    setCuerpo('')
    setCohorteId('')
    setExito('Comunicado publicado y notificado a los destinatarios.')
    await cargar()
  }

  async function marcarLeido(id: string) {
    setMarcandoId(id)
    setError(null)
    const { error: errRpc } = await createClient().rpc('marcar_comunicado_leido' as never, {
      p_announcement_id: id,
    } as never)
    setMarcandoId(null)
    if (errRpc) {
      setError(mensajeError(errRpc.message))
      return
    }
    setComunicados((prev) =>
      prev.map((c) => (c.id === id ? { ...c, read_at: new Date().toISOString() } : c)),
    )
  }

  async function eliminar(c: Comunicado) {
    if (!confirm(`¿Eliminar el comunicado "${c.title}"? Dejará de mostrarse en la bandeja.`)) return
    setEliminandoId(c.id)
    setError(null)
    const { error: errRpc } = await createClient().rpc('eliminar_comunicado' as never, {
      p_announcement_id: c.id,
    } as never)
    setEliminandoId(null)
    if (errRpc) {
      setError(mensajeError(errRpc.message))
      return
    }
    setComunicados((prev) => prev.filter((x) => x.id !== c.id))
  }

  if (cargando) return <PantallaEsqueleto />

  const staff = esStaffComunicados(rol)
  const sinLeer = comunicados.filter((c) => !c.read_at).length

  return (
    <div className="min-h-dvh bg-zr-bg px-5 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-[calc(3.5rem+env(safe-area-inset-top))]">
      <div className="mx-auto max-w-3xl space-y-8">
        <BotonVolver href={inicioDeRol(rol)} />

        <Encabezado
          sobretitulo={staff ? 'Comunicación académica' : 'Avisos oficiales'}
          titulo="Avisos importantes"
          descripcion={
            staff
              ? 'Publica avisos para toda la academia o para una cohorte específica y haz seguimiento de lectura.'
              : sinLeer > 0
                ? `Tienes ${sinLeer} aviso${sinLeer === 1 ? '' : 's'} sin leer.`
                : 'Estás al día con todos los comunicados de ZR Mecademy.'
          }
        />

        {error && (
          <p className="rounded-xl border border-zr-error/40 bg-zr-error/12 px-4 py-3 text-sm font-medium text-zr-error">
            {error}
          </p>
        )}

        {exito && (
          <p className="rounded-xl border border-zr-success/40 bg-zr-success/12 px-4 py-3 text-sm font-medium text-zr-success">
            {exito}
          </p>
        )}

        {staff && (
          <>
            <Seccion numero={1} titulo="Nuevo comunicado">
              <form onSubmit={publicar} className="zr-card space-y-4 p-5">
                <div>
                  <label htmlFor="com-titulo" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-zr-text-muted">
                    Título
                  </label>
                  <input
                    id="com-titulo"
                    type="text"
                    required
                    minLength={3}
                    maxLength={160}
                    value={titulo}
                    onChange={(e) => setTitulo(e.target.value)}
                    placeholder="Ej. Cambio de horario del próximo sábado"
                    className="min-h-12 w-full rounded-xl border border-zr-border bg-zr-bg px-4 text-sm text-zr-text placeholder:text-zr-text-muted focus:border-zr-blue focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="com-cohorte" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-zr-text-muted">
                    Destinatarios
                  </label>
                  <select
                    id="com-cohorte"
                    value={cohorteId}
                    onChange={(e) => setCohorteId(e.target.value)}
                    className="min-h-12 w-full rounded-xl border border-zr-border bg-zr-bg px-4 text-sm text-zr-text focus:border-zr-blue focus:outline-none"
                  >
                    <option value="">Toda la academia (todas las cohortes activas)</option>
                    {cohortes.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="com-cuerpo" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-zr-text-muted">
                    Mensaje
                  </label>
                  <textarea
                    id="com-cuerpo"
                    required
                    minLength={3}
                    maxLength={3000}
                    rows={4}
                    value={cuerpo}
                    onChange={(e) => setCuerpo(e.target.value)}
                    placeholder="Escribe los detalles claros: fecha, hora, sede o qué debe hacer el estudiante…"
                    className="w-full rounded-xl border border-zr-border bg-zr-bg px-4 py-3 text-sm text-zr-text placeholder:text-zr-text-muted focus:border-zr-blue focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={publicando || !titulo.trim() || !cuerpo.trim()}
                  className="min-h-12 w-full rounded-xl bg-zr-blue px-5 text-sm font-bold text-white transition-colors hover:bg-zr-blue-deep disabled:opacity-40"
                >
                  {publicando ? 'Publicando y notificando…' : 'Publicar comunicado'}
                </button>
              </form>
            </Seccion>
            <Regla />
          </>
        )}

        <Seccion numero={staff ? 2 : 1} titulo={staff ? 'Historial publicado' : 'Bandeja de avisos'}>
          {comunicados.length === 0 ? (
            <div className="zr-card flex flex-col items-center gap-3 p-8 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-zr-blue/12 text-zr-blue-mid">
                <IconoDuda size={22} />
              </span>
              <p className="text-base font-bold text-zr-text">No hay avisos por ahora</p>
              <p className="max-w-sm text-sm text-zr-text-muted">
                {staff
                  ? 'Cuando publiques un comunicado aparecerá aquí con el seguimiento de lectura.'
                  : 'Cuando Dirección Académica publique un aviso importante lo verás aquí y en la campanita.'}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {comunicados.map((c) => {
                const leido = !!c.read_at
                return (
                  <article
                    key={c.id}
                    className={`zr-card space-y-3 p-5 ${!staff && !leido ? 'border-zr-blue/45' : ''}`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Etiqueta tono={c.cohort_id ? 'info' : 'aviso'}>
                          {c.cohort_name ?? 'Toda la academia'}
                        </Etiqueta>
                        {!staff && (
                          <Etiqueta tono={leido ? 'exito' : 'info'}>
                            {leido ? 'Leído' : 'Nuevo'}
                          </Etiqueta>
                        )}
                      </div>
                      <span className="text-xs text-zr-text-muted">{fechaCaracas(c.created_at)}</span>
                    </div>

                    <h2 className="break-words text-lg font-bold text-zr-text">{c.title}</h2>
                    <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-zr-text-muted">
                      {c.body}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zr-border/60 pt-3">
                      <span className="text-xs text-zr-text-muted">
                        Publicado por <span className="font-semibold text-zr-text">{c.author_name}</span>
                        {staff && (
                          <>
                            {' · '}
                            <span className="font-semibold text-zr-text">
                              {c.read_count} de {c.total_recipients}
                            </span>{' '}
                            estudiantes leyeron
                          </>
                        )}
                      </span>

                      <div className="flex items-center gap-2">
                        {!staff && !leido && (
                          <button
                            type="button"
                            onClick={() => marcarLeido(c.id)}
                            disabled={marcandoId === c.id}
                            className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-zr-blue px-4 text-xs font-bold text-white transition-colors hover:bg-zr-blue-deep disabled:opacity-50"
                          >
                            <IconoCheck size={14} />
                            {marcandoId === c.id ? 'Guardando…' : 'Marcar como leído'}
                          </button>
                        )}
                        {puedeEliminarComunicados(rol) && (
                          <button
                            type="button"
                            onClick={() => eliminar(c)}
                            disabled={eliminandoId === c.id}
                            className="inline-flex min-h-11 items-center rounded-full border border-zr-error/40 px-4 text-xs font-bold text-zr-error disabled:opacity-50"
                          >
                            {eliminandoId === c.id ? 'Eliminando…' : 'Eliminar'}
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </Seccion>
      </div>
    </div>
  )
}
