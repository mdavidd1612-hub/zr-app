'use client'

import { useState } from 'react'
import { createPortal } from 'react-dom'
import { createClient } from '@/lib/supabase/client'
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
  const [enviando, setEnviando] = useState(false)
  const [enviado, setEnviado] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!abierto || typeof document === 'undefined') return null

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    if (!detalle.trim()) return
    setEnviando(true)
    setError(null)
    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        setError('Inicia sesión primero para enviar el reporte.')
        setEnviando(false)
        return
      }
      const mensaje = `[REPORTE MANUAL · ${categoria}] ${detalle.trim()}`.slice(0, 300)
      const { error: err } = await supabase.from('app_errors' as never).insert({
        user_id: user.id,
        ruta: typeof window !== 'undefined' ? window.location.pathname : '/',
        mensaje,
        version: APP_VERSION,
      } as never)
      if (err) throw err
      setEnviado(true)
      setDetalle('')
    } catch {
      setError('No se pudo enviar ahora. Verifica tu conexión e intenta de nuevo.')
    } finally {
      setEnviando(false)
    }
  }

  function cerrar() {
    setEnviado(false)
    setError(null)
    onCerrar()
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-4"
      onClick={cerrar}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-2xl border border-white/15 bg-zr-surface p-6 shadow-2xl sm:rounded-2xl"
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

        {enviado ? (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl border border-zr-success/30 bg-zr-success/12 p-4 text-sm text-zr-text">
              ¡Gracias! Tu reporte llegó al equipo técnico junto con la pantalla actual para revisarlo.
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
