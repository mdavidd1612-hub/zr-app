'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { createClient } from '@/lib/supabase/client'
import { IconoCheck } from '@/components/ui/Iconos'

interface ComunicadoPendiente {
  id: string
  title: string
  body: string
  cohort_id: string | null
  cohort_name: string | null
  author_name: string
  created_at: string
  read_at: string | null
}

interface ComunicadosLibroModalProps {
  /** Se activa solo cuando el usuario ya pasó onboarding, actualización y tour. */
  activo: boolean
}

function fechaCaracasCorta(iso: string): string {
  return new Date(iso).toLocaleString('es-VE', {
    timeZone: 'America/Caracas',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })
}

/**
 * Modal flotante Liquid Glass estilo boletín institucional / libro apilado.
 *
 * Muestra los comunicados sin leer (`read_at === null`) al entrar la persona
 * (estudiante o profesor). Si hay más de uno, se pasan uno a uno estilo libro
 * con soporte de swipe táctil, flechas e indicación gestual visible. El botón
 * de terminar/cerrar solo se habilita al llegar a la última página.
 */
export function ComunicadosLibroModal({ activo }: ComunicadosLibroModalProps) {
  const [pendientes, setPendientes] = useState<ComunicadoPendiente[]>([])
  const [indice, setIndice] = useState(0)
  const [direccion, setDireccion] = useState<'next' | 'prev'>('next')
  const [abierto, setAbierto] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const yaConsultadoRef = useRef(false)
  const touchStartXRef = useRef<number | null>(null)

  useEffect(() => {
    if (!activo || yaConsultadoRef.current) return
    if (typeof navigator !== 'undefined' && !navigator.onLine) return

    let cancelado = false
    yaConsultadoRef.current = true

    async function cargarPendientes() {
      const supabase = createClient()
      const { data: { session } } = await supabase.auth.getSession()
      if (!session?.user || cancelado) return

      const { data, error } = await supabase.rpc('listar_comunicados' as never)
      if (error || cancelado) return

      const sinLeer = ((data ?? []) as unknown as ComunicadoPendiente[]).filter(
        (c) => c.read_at === null,
      )
      if (sinLeer.length > 0 && !cancelado) {
        setPendientes(sinLeer)
        setIndice(0)
        setAbierto(true)
      }
    }

    void cargarPendientes()
    return () => { cancelado = true }
  }, [activo])

  const total = pendientes.length
  const esPrimero = indice === 0
  const esUltimo = total > 0 && indice === total - 1
  const actual = pendientes[indice]

  function irSiguiente() {
    if (esUltimo) return
    setDireccion('next')
    setIndice((i) => Math.min(total - 1, i + 1))
  }

  function irAnterior() {
    if (esPrimero) return
    setDireccion('prev')
    setIndice((i) => Math.max(0, i - 1))
  }

  useEffect(() => {
    if (!abierto) return
    function manejarTeclado(e: KeyboardEvent) {
      if (e.key === 'ArrowRight') {
        e.preventDefault()
        if (indice < total - 1) {
          setDireccion('next')
          setIndice((i) => Math.min(total - 1, i + 1))
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        if (indice > 0) {
          setDireccion('prev')
          setIndice((i) => Math.max(0, i - 1))
        }
      }
    }
    window.addEventListener('keydown', manejarTeclado)
    return () => window.removeEventListener('keydown', manejarTeclado)
  }, [abierto, indice, total])

  async function terminarYMarcarLeidos() {
    if (!esUltimo || guardando) return
    setGuardando(true)
    try {
      const supabase = createClient()
      await Promise.all(
        pendientes.map((c) =>
          supabase.rpc('marcar_comunicado_leido' as never, {
            p_announcement_id: c.id,
          } as never),
        ),
      )
    } finally {
      setGuardando(false)
      setAbierto(false)
    }
  }

  function manejarTouchStart(e: React.TouchEvent<HTMLDivElement>) {
    touchStartXRef.current = e.touches[0]?.clientX ?? null
  }

  function manejarTouchEnd(e: React.TouchEvent<HTMLDivElement>) {
    const inicioX = touchStartXRef.current
    touchStartXRef.current = null
    if (inicioX === null) return
    const finX = e.changedTouches[0]?.clientX ?? inicioX
    const delta = finX - inicioX
    if (delta <= -45 && !esUltimo) {
      irSiguiente()
    } else if (delta >= 45 && !esPrimero) {
      irAnterior()
    }
  }

  if (!abierto || !actual || typeof document === 'undefined') return null

  const hojasRestantes = total - 1 - indice

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-boletin-comunicado"
      className="zr-ticket-backdrop fixed inset-0 z-[65] flex justify-center overflow-y-auto bg-zr-navy/80 px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-[calc(1.25rem+env(safe-area-inset-top))] backdrop-blur-md"
    >
      {/* Resplandores ambientales de marca */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute left-1/2 top-1/4 h-72 w-72 -translate-x-1/2 rounded-full bg-zr-blue/25 blur-3xl" />
        <div className="absolute bottom-1/4 left-1/2 h-64 w-64 -translate-x-1/2 rounded-full bg-zr-blue-mid/20 blur-3xl" />
      </div>

      <div className="relative my-auto w-full max-w-[420px] py-3">
        {/* Hojas apiladas detrás para efecto libro/boletín cuando quedan comunicados */}
        {hojasRestantes >= 2 && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-5 bottom-0 top-6 translate-y-3 rotate-[2deg] rounded-[26px] border border-white/15 bg-zr-surface/55 backdrop-blur-md"
          />
        )}
        {hojasRestantes >= 1 && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-2.5 bottom-1 top-4 translate-y-1.5 rotate-[1deg] rounded-[26px] border border-white/20 bg-zr-surface/70 backdrop-blur-md"
          />
        )}

        {/* Página activa del boletín */}
        <article
          key={actual.id}
          onTouchStart={manejarTouchStart}
          onTouchEnd={manejarTouchEnd}
          className={`zr-libro-glass relative overflow-hidden rounded-[26px] ${
            direccion === 'next' ? 'zr-libro-pagina-next' : 'zr-libro-pagina-prev'
          }`}
        >
          {/* Franja superior institucional estilo boletín High School */}
          <div className="border-b border-white/15 bg-gradient-to-r from-zr-blue-deep/80 via-zr-blue/65 to-zr-blue-deep/80 px-5 py-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-white/30 bg-white/15 text-[11px] font-extrabold text-white">
                  ZR
                </span>
                <span className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-white">
                  Boletín Institucional
                </span>
              </div>
              <span className="rounded-full border border-white/25 bg-zr-navy/50 px-2.5 py-0.5 text-[11px] font-bold text-zr-blue-light">
                Página {indice + 1} de {total}
              </span>
            </div>
          </div>

          {/* Cuerpo de la página */}
          <div className="space-y-4 px-5 py-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-full border border-zr-blue-light/35 bg-zr-blue/25 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-zr-blue-light">
                {actual.cohort_name ? actual.cohort_name : 'Aviso general'}
              </span>
              <span className="text-xs text-white/70">
                {fechaCaracasCorta(actual.created_at)}
              </span>
            </div>

            <h2
              id="titulo-boletin-comunicado"
              className="zr-display text-2xl leading-tight text-white"
            >
              {actual.title}
            </h2>

            <div className="max-h-[38dvh] overflow-y-auto rounded-2xl border border-white/15 bg-zr-navy/45 p-4">
              <p className="whitespace-pre-line text-sm leading-relaxed text-white/90">
                {actual.body}
              </p>
            </div>

            <div className="flex items-center justify-between border-t border-white/10 pt-3 text-xs text-white/70">
              <span>Publicado por <strong className="text-white">{actual.author_name}</strong></span>
              {total > 1 && (
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  {pendientes.map((c, idx) => (
                    <span
                      key={c.id}
                      className={`h-1.5 rounded-full transition-all ${
                        idx === indice
                          ? 'w-5 bg-zr-blue-light'
                          : idx < indice
                            ? 'w-2 bg-zr-success'
                            : 'w-2 bg-white/25'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Indicación gestual clara cuando hay más páginas por recorrer */}
            {total > 1 && !esUltimo && (
              <div className="flex items-center justify-center gap-2 rounded-xl border border-zr-blue-light/25 bg-zr-blue/15 px-3 py-2 text-center text-xs font-semibold text-zr-blue-light">
                <span aria-hidden="true" className="zr-libro-gesto inline-block">←</span>
                <span>Desliza o toca «Siguiente» para pasar página</span>
                <span aria-hidden="true" className="zr-libro-gesto inline-block">→</span>
              </div>
            )}

            {/* Controles de navegación y cierre obligatorio al final */}
            <div className="flex items-center gap-2.5 pt-1">
              {total > 1 && (
                <button
                  type="button"
                  onClick={irAnterior}
                  disabled={esPrimero || guardando}
                  className="flex min-h-12 flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 text-sm font-bold text-white transition-colors hover:bg-white/15 disabled:opacity-35"
                >
                  ← Anterior
                </button>
              )}

              {!esUltimo ? (
                <button
                  type="button"
                  onClick={irSiguiente}
                  className="flex min-h-12 flex-1 items-center justify-center gap-1.5 rounded-xl bg-zr-blue px-4 text-sm font-bold text-white shadow-[0_8px_20px_-6px_rgba(56,105,177,0.8)] transition-colors hover:bg-zr-blue-deep"
                >
                  Siguiente →
                </button>
              ) : (
                <button
                  type="button"
                  onClick={terminarYMarcarLeidos}
                  disabled={guardando}
                  className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-zr-success px-4 text-sm font-bold text-white shadow-[0_8px_20px_-6px_rgba(22,163,74,0.75)] transition-colors hover:opacity-95 disabled:opacity-60"
                >
                  <IconoCheck size={18} />
                  {guardando ? 'Guardando…' : total > 1 ? 'Entendido, cerrar todo' : 'Entendido, cerrar'}
                </button>
              )}
            </div>
          </div>
        </article>
      </div>
    </div>,
    document.body,
  )
}
