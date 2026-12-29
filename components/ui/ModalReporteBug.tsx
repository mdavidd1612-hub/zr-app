'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { createClient } from '@/lib/supabase/client'
import { comprimirSiPesa } from '@/lib/comprimir'
import { APP_VERSION } from '@/lib/version'
import { IconoCerrar } from '@/components/ui/Iconos'

interface Props {
  abierto: boolean
  onCerrar: () => void
}

const CATEGORIAS = [
  'Algo no carga',
  'Error en pantalla',
  'Botón no responde',
  'Otro problema',
] as const

export function ModalReporteBug({ abierto, onCerrar }: Props) {
  const [categoria, setCategoria] = useState<string>(CATEGORIAS[0])
  const [detalle, setDetalle] = useState('')
  const [captura, setCaptura] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [enviado, setEnviado] = useState(false)
  const [avisoCaptura, setAvisoCaptura] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)

  const rutaActual = typeof window !== 'undefined' ? window.location.pathname : '/'

  useEffect(() => {
    if (!captura) {
      setPreviewUrl(null)
      return
    }
    const url = URL.createObjectURL(captura)
    setPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [captura])

  if (!abierto || typeof document === 'undefined') return null

  function elegirCaptura(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setError('Elige una imagen (PNG, JPG o WebP).')
      return
    }
    if (file.size > 12 * 1024 * 1024) {
      setError('La imagen pesa más de 12 MB.')
      return
    }
    setError(null)
    setCaptura(file)
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    if (!detalle.trim()) return
    setEnviando(true)
    setError(null)
    setAvisoCaptura(null)
    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        setError('Inicia sesión primero para enviar el reporte.')
        setEnviando(false)
        return
      }

      let screenshotPath: string | null = null
      if (captura) {
        const prep = await comprimirSiPesa(captura, 300 * 1024)
        const aSubir = prep.archivo
        const ext = aSubir.type === 'image/png' ? 'png' : aSubir.type === 'image/webp' ? 'webp' : 'jpg'
        const ruta = `${user.id}/${Date.now()}.${ext}`
        const { error: errUpload } = await supabase.storage
          .from('capturas-bugs')
          .upload(ruta, aSubir, { contentType: aSubir.type || 'image/jpeg', upsert: false })
        if (!errUpload) {
          screenshotPath = ruta
        } else {
          setAvisoCaptura('Se envió el reporte de texto, pero no se pudo adjuntar la captura ahora.')
        }
      }

      const mensaje = `[REPORTE MANUAL · ${categoria}] ${detalle.trim()}`.slice(0, 300)
      const payload: Record<string, string | null> = {
        user_id: user.id,
        ruta: rutaActual,
        mensaje,
        version: APP_VERSION,
      }
      if (screenshotPath) payload.screenshot_path = screenshotPath

      let { error: err } = await supabase.from('app_errors' as never).insert(payload as never)
      // Si la migración 259 aún no está aplicada en el entorno, enviamos el reporte de texto sin bloquear.
      if (err && screenshotPath && /screenshot_path/i.test(err.message)) {
        delete payload.screenshot_path
        setAvisoCaptura('Se envió el reporte de texto (falta activar la migración 259 para guardar capturas).')
        ;({ error: err } = await supabase.from('app_errors' as never).insert(payload as never))
      }
      if (err) throw err

      setEnviado(true)
      setDetalle('')
      setCaptura(null)
    } catch {
      setError('No se pudo enviar ahora. Verifica tu conexión e intenta de nuevo.')
    } finally {
      setEnviando(false)
    }
  }

  function cerrar() {
    setEnviado(false)
    setAvisoCaptura(null)
    setError(null)
    setCaptura(null)
    onCerrar()
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-4"
      onClick={cerrar}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-white/15 bg-zr-surface p-6 shadow-2xl sm:rounded-2xl"
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-zr-blue-mid">Soporte técnico</p>
            <h2 className="text-lg font-bold text-zr-text">Reportar un problema</h2>
          </div>
          <button
            type="button"
            onClick={cerrar}
            aria-label="Cerrar"
            className="flex h-10 w-10 items-center justify-center rounded-full text-zr-text-muted hover:bg-white/10"
          >
            <IconoCerrar size={18} />
          </button>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-zr-border bg-zr-bg/70 px-3 py-2 text-[11px] text-zr-text-muted">
          <span className="truncate">
            Pantalla: <strong className="text-zr-blue-light">{rutaActual}</strong>
          </span>
          <span className="shrink-0">v{APP_VERSION}</span>
        </div>

        {enviado ? (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl border border-zr-success/30 bg-zr-success/12 p-4 text-sm text-zr-text">
              ¡Gracias! Tu reporte llegó al equipo técnico junto con la pantalla actual para revisarlo.
              {avisoCaptura && <p className="mt-2 text-xs text-zr-warning">{avisoCaptura}</p>}
            </div>
            <button
              type="button"
              onClick={cerrar}
              className="min-h-12 w-full rounded-xl bg-zr-blue text-sm font-bold text-white"
            >
              Listo
            </button>
          </div>
        ) : (
          <form onSubmit={enviar} className="mt-4 space-y-4">
            <div>
              <p className="mb-2 text-xs font-semibold text-zr-text-muted">¿Qué tipo de falla es?</p>
              <div className="grid grid-cols-2 gap-2">
                {CATEGORIAS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCategoria(c)}
                    className={`rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition-colors ${
                      categoria === c
                        ? 'border-zr-blue bg-zr-blue/20 text-zr-blue-light'
                        : 'border-zr-border bg-zr-bg/60 text-zr-text-muted'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="bug-detalle" className="mb-1.5 block text-xs font-semibold text-zr-text-muted">
                Cuéntanos qué estabas haciendo
              </label>
              <textarea
                id="bug-detalle"
                value={detalle}
                onChange={(e) => setDetalle(e.target.value)}
                rows={3}
                maxLength={250}
                placeholder="Ej: Toqué el botón de descargar unidad y se quedó cargando…"
                className="w-full rounded-xl border border-zr-border bg-zr-bg p-3 text-sm text-zr-text outline-none focus:border-zr-blue"
                required
              />
            </div>

            <div>
              <p className="mb-1.5 text-xs font-semibold text-zr-text-muted">Captura de pantalla (opcional)</p>
              <input
                ref={inputRef}
                type="file"
                accept="image/*"
                onChange={elegirCaptura}
                className="hidden"
              />
              {previewUrl && captura ? (
                <div className="flex items-center gap-3 rounded-xl border border-zr-border bg-zr-bg/60 p-2.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewUrl}
                    alt="Vista previa de la captura"
                    className="h-14 w-14 shrink-0 rounded-lg object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-zr-text">{captura.name}</p>
                    <p className="text-[11px] text-zr-text-muted">Se comprime automáticamente antes de subir.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCaptura(null)}
                    aria-label="Quitar captura"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-zr-text-muted hover:bg-white/10"
                  >
                    <IconoCerrar size={16} />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="min-h-11 w-full rounded-xl border border-dashed border-zr-border bg-zr-bg/40 px-3 py-2.5 text-xs font-semibold text-zr-text-muted transition-colors hover:border-zr-blue hover:text-zr-text"
                >
                  + Adjuntar captura o foto del error
                </button>
              )}
            </div>

            {error && <p className="text-xs font-medium text-zr-error">{error}</p>}

            <button
              type="submit"
              disabled={!detalle.trim() || enviando}
              className="min-h-12 w-full rounded-xl bg-zr-blue text-sm font-bold text-white disabled:opacity-40"
            >
              {enviando ? 'Enviando…' : 'Enviar reporte'}
            </button>
          </form>
        )}
      </div>
    </div>,
    document.body,
  )
}
