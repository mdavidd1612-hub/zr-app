'use client'

import { useEffect } from 'react'

export interface DatosTicketRefrigerio {
  estudiante: string
  etiquetaRol?: string
  hora: string
  fecha: string
  codigo: string
}

interface TicketRefrigerioProps {
  datos: DatosTicketRefrigerio
  onCerrar: () => void
}

// Patrón determinista de barras (anchos y espacios) para el código de barras decorativo SVG.
const BARRAS_TICKET: ReadonlyArray<{ x: number; w: number }> = (() => {
  const anchos = [
    3, 1, 2, 1, 4, 2, 1, 3, 1, 2, 3, 1, 1, 4, 2, 1, 2, 3, 1, 2,
    1, 4, 1, 2, 3, 2, 1, 3, 1, 2, 4, 1, 2, 1, 3, 2, 1, 2, 3, 1,
    4, 1, 2, 2, 1, 3, 1, 2, 3, 1, 2, 4, 1, 2, 1, 3,
  ]
  const resultado: Array<{ x: number; w: number }> = []
  let cursor = 0
  for (let i = 0; i < anchos.length; i++) {
    const ancho = anchos[i]
    if (i % 2 === 0) {
      resultado.push({ x: cursor, w: ancho })
    }
    cursor += ancho
  }
  return resultado
})()

const ANCHO_TOTAL_BARRAS = BARRAS_TICKET.length > 0
  ? BARRAS_TICKET[BARRAS_TICKET.length - 1].x + BARRAS_TICKET[BARRAS_TICKET.length - 1].w
  : 120

/**
 * Ticket flotante Liquid Glass que confirma visualmente un refrigerio aprobado.
 * Diseñado para ser legible de un vistazo por el personal de ZR Coffee al momento
 * de entregar el refrigerio, sin exponer datos sensibles del estudiante.
 */
export function TicketRefrigerio({ datos, onCerrar }: TicketRefrigerioProps) {
  useEffect(() => {
    function manejarTecla(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onCerrar()
      }
    }
    window.addEventListener('keydown', manejarTecla)
    return () => window.removeEventListener('keydown', manejarTecla)
  }, [onCerrar])

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-ticket-refrigerio"
      className="zr-ticket-backdrop fixed inset-0 z-[60] flex justify-center overflow-y-auto bg-zr-navy/80 px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-[calc(1.25rem+env(safe-area-inset-top))] backdrop-blur-md"
    >
      {/* Resplandores ambientales de marca + estado aprobado */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="absolute left-1/2 top-1/4 h-72 w-72 -translate-x-1/2 rounded-full bg-zr-success/20 blur-3xl" />
        <div className="absolute bottom-1/4 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-zr-blue/25 blur-3xl" />
      </div>

      <div className="zr-ticket-enter relative my-auto w-full max-w-[360px]">
        <div className="zr-ticket-glass relative overflow-hidden rounded-[26px]">
          {/* Reflejo especular Liquid Glass */}
          <div
            aria-hidden="true"
            className="zr-ticket-sheen pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/25 to-transparent"
          />

          {/* Botón cerrar en esquina superior derecha (objetivo táctil >= 44px) */}
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar ticket de refrigerio"
            className="absolute right-3 top-3 z-10 flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white/90 transition-colors hover:bg-white/20 active:scale-95"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>

          {/* Encabezado del ticket */}
          <div className="relative px-6 pb-5 pt-6 text-center">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-zr-blue-light">
              ZR Mecademy · ZR Coffee
            </p>

            {/* Sello animado de aprobado */}
            <div className="zr-ticket-check mx-auto mt-4 flex h-16 w-16 items-center justify-center rounded-full border border-white/30 bg-zr-success shadow-[0_0_28px_rgba(22,163,74,0.65)]">
              <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M20 6 9 17l-5-5" />
              </svg>
            </div>

            <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-zr-success/50 bg-zr-success/20 px-3.5 py-1">
              <span className="h-2 w-2 animate-pulse rounded-full bg-zr-success" />
              <span className="text-xs font-extrabold uppercase tracking-[0.14em] text-white">
                Ticket aprobado
              </span>
            </div>

            <h2
              id="titulo-ticket-refrigerio"
              className="zr-display mt-3 text-2xl text-white sm:text-[26px]"
            >
              ¡Buen provecho!
            </h2>
            <p className="mt-1 text-xs text-white/75">
              Muestra este ticket al retirar tu refrigerio
            </p>

            {/* Datos clave del escaneo */}
            <div className="mt-5 grid grid-cols-2 gap-2.5 rounded-2xl border border-white/15 bg-zr-navy/45 p-3.5 text-left">
              <div className="col-span-2">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-zr-blue-light">
                  {datos.etiquetaRol ?? 'Estudiante'}
                </p>
                <p className="mt-0.5 truncate text-sm font-bold text-white">
                  {datos.estudiante}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-zr-blue-light">
                  Fecha
                </p>
                <p className="mt-0.5 text-sm font-semibold capitalize text-white">
                  {datos.fecha}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-zr-blue-light">
                  Hora
                </p>
                <p className="mt-0.5 text-sm font-semibold text-white">
                  {datos.hora}
                </p>
              </div>
            </div>
          </div>

          {/* Separador troquelado estilo cupón/ticket */}
          <div className="relative flex items-center px-3" aria-hidden="true">
            <div className="-ml-6 h-6 w-6 shrink-0 rounded-full border border-white/15 bg-zr-navy/95" />
            <div className="mx-2 flex-1 border-t border-dashed border-white/25" />
            <div className="-mr-6 h-6 w-6 shrink-0 rounded-full border border-white/15 bg-zr-navy/95" />
          </div>

          {/* Talón inferior: código de barras decorativo SVG */}
          <div className="px-6 pb-6 pt-4">
            <div className="rounded-2xl border border-white/20 bg-white/95 px-4 py-3 text-center shadow-inner">
              <svg
                viewBox={`0 0 ${ANCHO_TOTAL_BARRAS} 44`}
                preserveAspectRatio="none"
                className="mx-auto h-11 w-full max-w-[240px] text-zr-navy"
                role="img"
                aria-label="Código de barras decorativo de ticket de refrigerio aprobado"
              >
                {BARRAS_TICKET.map((barra, idx) => (
                  <rect
                    key={idx}
                    x={barra.x}
                    y={0}
                    width={barra.w}
                    height={44}
                    fill="currentColor"
                  />
                ))}
              </svg>
              <p className="mt-1.5 font-mono text-[11px] font-bold tracking-[0.22em] text-zr-navy">
                {datos.codigo}
              </p>
            </div>

            <button
              type="button"
              onClick={onCerrar}
              className="mt-4 flex min-h-12 w-full items-center justify-center rounded-xl bg-zr-blue px-4 py-3 text-sm font-bold text-white shadow-[0_8px_20px_-6px_rgba(56,105,177,0.75)] transition-colors hover:bg-zr-blue-deep active:scale-[0.99]"
            >
              Listo, volver al inicio
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
