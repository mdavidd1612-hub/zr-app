'use client'

import { useState } from 'react'
import { IconoCerrar } from '@/components/ui/Iconos'
import { Tour } from '@/components/ui/Tour'
import type { PasoTour } from '@/lib/tour-pasos'

interface Props {
  titulo: string
  pasos?: string[]
  /** Si se pasan pasos de Tour, el botón lanza el spotlight interactivo sobre los botones reales de la pantalla. */
  tourPasos?: PasoTour[]
}

export function BotonAyudaFuncion({ titulo, pasos = [], tourPasos }: Props) {
  const [abierto, setAbierto] = useState(false)

  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        aria-label={`¿Cómo funciona ${titulo}?`}
        className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-white/15 bg-white/8 px-3 py-1.5 text-xs font-semibold text-zr-text-muted transition-colors hover:border-zr-blue/50 hover:text-zr-text"
      >
        <span className="flex h-4 w-4 items-center justify-center rounded-full bg-zr-blue/25 text-[11px] font-bold text-zr-blue-light">
          ?
        </span>
        ¿Cómo funciona?
      </button>

      {abierto && tourPasos && tourPasos.length > 0 && (
        <Tour
          pasos={tourPasos}
          incremental={false}
          onTerminado={() => setAbierto(false)}
        />
      )}

      {abierto && (!tourPasos || tourPasos.length === 0) && (
        <div
          className="fixed inset-0 z-[70] flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-4"
          onClick={() => setAbierto(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-2xl border border-white/15 bg-zr-surface p-6 shadow-2xl sm:rounded-2xl"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-zr-blue-mid">Guía rápida</p>
                <h3 className="text-lg font-bold text-zr-text">{titulo}</h3>
              </div>
              <button
                type="button"
                onClick={() => setAbierto(false)}
                aria-label="Cerrar guía"
                className="flex h-10 w-10 items-center justify-center rounded-full text-zr-text-muted hover:bg-white/10"
              >
                <IconoCerrar size={18} />
              </button>
            </div>

            <ol className="mt-4 space-y-3">
              {pasos.map((p, i) => (
                <li key={i} className="flex items-start gap-3 text-sm leading-relaxed text-zr-text-muted">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-zr-blue/20 text-xs font-bold text-zr-blue-light">
                    {i + 1}
                  </span>
                  <span>{p}</span>
                </li>
              ))}
            </ol>

            <button
              type="button"
              onClick={() => setAbierto(false)}
              className="mt-6 min-h-11 w-full rounded-xl bg-zr-blue text-sm font-bold text-white"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </>
  )
}
