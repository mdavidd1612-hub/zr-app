'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

type Comunicado = {
  id: string
  title: string
  body: string
  cohort_id: string | null
  created_at: string
  author_name: string
  read_at: string | null
}
type Cohorte = { id: string; name: string }

export default function ComunicadosPage() {
  const [rol, setRol] = useState<string | null>(null)
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const [comunicados, setComunicados] = useState<Comunicado[]>([])
  const [cohortes, setCohortes] = useState<Cohorte[]>([])
  const [titulo, setTitulo] = useState('')
  const [cuerpo, setCuerpo] = useState('')
  const [cohorteId, setCohorteId] = useState('')
  const [error, setError] = useState('')
  const [exito, setExito] = useState('')

  const esStaff = rol === 'direccion_academica' || rol === 'super_admin' || rol === 'admin'

  const cargar = useCallback(async () => {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      window.location.assign('/login')
      return
    }
    const { data: perfil, error: errorPerfil } = await supabase
      .from('profiles').select('role').eq('id', user.id).maybeSingle()
    if (errorPerfil || !perfil) {
      setError('No pudimos verificar tu perfil. Actualiza la página.')
      setCargando(false)
      return
    }
    setRol(perfil.role)
    if (!['estudiante', 'direccion_academica', 'super_admin', 'admin'].includes(perfil.role)) {
      setError('Tu rol no tiene acceso a los comunicados.')
      setCargando(false)
      return
    }

    const { data, error: errorLista } = await (supabase as any).rpc('listar_comunicados')
    if (errorLista) setError(errorLista.message || 'No se pudieron cargar los comunicados.')
    else setComunicados((data ?? []) as Comunicado[])

    if (['direccion_academica', 'super_admin', 'admin'].includes(perfil.role)) {
      const { data: listaCohortes } = await supabase
        .from('cohorts').select('id, name').eq('status', 'activa').order('name')
      setCohortes((listaCohortes ?? []) as Cohorte[])
    }
    setCargando(false)
  }, [])

  useEffect(() => { void cargar() }, [cargar])

  async function publicar(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setExito('')
    setGuardando(true)
    const { data, error: errorPublicar } = await (createClient() as any).rpc('publicar_comunicado', {
      p_title: titulo,
      p_body: cuerpo,
      p_cohort_id: cohorteId || null,
    })
    setGuardando(false)
    if (errorPublicar) {
      setError(errorPublicar.message || 'No se pudo publicar el comunicado.')
      return
    }
    if (!data) {
      setError('El servidor no confirmó la publicación.')
      return
    }
    setTitulo('')
    setCuerpo('')
    setCohorteId('')
    setExito('Comunicado publicado y enviado a los estudiantes destinatarios.')
    await cargar()
  }

  async function marcarLeido(id: string) {
    const { error: errorLectura } = await (createClient() as any).rpc('marcar_comunicado_leido', {
      p_announcement_id: id,
    })
    if (errorLectura) {
      setError(errorLectura.message || 'No se pudo registrar la lectura.')
      return
    }
    setComunicados((actuales) => actuales.map((item) =>
      item.id === id ? { ...item, read_at: new Date().toISOString() } : item
    ))
  }

  if (cargando) {
    return <main className="min-h-dvh bg-zr-bg px-5 py-16 text-center text-sm text-zr-text-muted">Cargando comunicados…</main>
  }

  return (
    <main className="min-h-dvh bg-zr-bg px-4 pb-12 pt-8 text-zr-text sm:px-6">
      <div className="mx-auto max-w-3xl">
        <div className="mb-6 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-zr-blue">ZR Mecademy</p>
            <h1 className="mt-1 text-2xl font-bold">Comunicados</h1>
            <p className="mt-1 text-sm text-zr-text-muted">
              {esStaff ? 'Publica avisos para toda la academia o una cohorte.' : 'Avisos oficiales de tu academia.'}
            </p>
          </div>
          <Link href={esStaff ? '/panel' : '/'} className="rounded-full border border-zr-border px-4 py-2 text-sm font-semibold text-zr-text-muted">
            Volver
          </Link>
        </div>

        {error && <div role="alert" className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</div>}
        {exito && <div role="status" className="mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">{exito}</div>}

        {esStaff && (
          <form onSubmit={publicar} className="mb-8 rounded-2xl border border-zr-border bg-zr-surface p-4 shadow-sm sm:p-5">
            <h2 className="text-lg font-bold">Nuevo comunicado</h2>
            <label className="mt-4 block text-sm font-semibold" htmlFor="comunicado-titulo">Título</label>
            <input id="comunicado-titulo" value={titulo} onChange={(e) => setTitulo(e.target.value)} required minLength={3} maxLength={120}
              className="mt-1 w-full rounded-xl border border-zr-border bg-zr-bg px-3 py-3 text-sm outline-none focus:border-zr-blue" placeholder="Ej. Cambio de horario del sábado" />
            <label className="mt-4 block text-sm font-semibold" htmlFor="comunicado-cuerpo">Mensaje</label>
            <textarea id="comunicado-cuerpo" value={cuerpo} onChange={(e) => setCuerpo(e.target.value)} required minLength={3} maxLength={10000} rows={5}
              className="mt-1 w-full resize-y rounded-xl border border-zr-border bg-zr-bg px-3 py-3 text-sm outline-none focus:border-zr-blue" placeholder="Escribe aquí la información que deben conocer los estudiantes…" />
            <label className="mt-4 block text-sm font-semibold" htmlFor="comunicado-cohorte">Destinatarios</label>
            <select id="comunicado-cohorte" value={cohorteId} onChange={(e) => setCohorteId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-zr-border bg-zr-bg px-3 py-3 text-sm">
              <option value="">Todos los estudiantes de cohortes activas</option>
              {cohortes.map((cohorte) => <option key={cohorte.id} value={cohorte.id}>{cohorte.name}</option>)}
            </select>
            <button type="submit" disabled={guardando || !titulo.trim() || !cuerpo.trim()}
              className="mt-5 flex min-h-11 w-full items-center justify-center rounded-xl bg-zr-blue px-4 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">
              {guardando ? 'Publicando…' : 'Publicar y notificar'}
            </button>
            <p className="mt-2 text-xs text-zr-text-muted">La publicación queda registrada y genera una notificación para cada estudiante destinatario.</p>
          </form>
        )}

        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-bold">{esStaff ? 'Historial de publicaciones' : 'Avisos recibidos'}</h2>
            <span className="text-xs text-zr-text-muted">{comunicados.length} comunicado(s)</span>
          </div>
          {comunicados.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zr-border bg-zr-surface/60 px-5 py-12 text-center">
              <p className="font-semibold">Todavía no hay comunicados</p>
              <p className="mt-1 text-sm text-zr-text-muted">{esStaff ? 'Cuando publiques el primero, aparecerá aquí.' : 'Cuando Dirección Académica publique un aviso, lo verás aquí.'}</p>
            </div>
          ) : (
            <div className="space-y-3">
              {comunicados.map((item) => (
                <article key={item.id} className="rounded-2xl border border-zr-border bg-zr-surface p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-zr-text-muted">{new Date(item.created_at).toLocaleString('es-VE', { dateStyle: 'medium', timeStyle: 'short' })} · {item.author_name}</p>
                    {!esStaff && <span className={item.read_at ? 'text-xs text-zr-text-muted' : 'rounded-full bg-zr-blue/15 px-2 py-1 text-xs font-bold text-zr-blue'}>{item.read_at ? 'Leído' : 'Nuevo'}</span>}
                  </div>
                  <h3 className="mt-2 text-base font-bold">{item.title}</h3>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-zr-text-muted">{item.body}</p>
                  {!esStaff && !item.read_at && (
                    <button onClick={() => void marcarLeido(item.id)} className="mt-4 min-h-10 rounded-lg border border-zr-border px-3 py-2 text-sm font-semibold">
                      Marcar como leído
                    </button>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  )
}
