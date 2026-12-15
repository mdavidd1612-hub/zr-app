'use client'

import type { ReactNode } from 'react'

/**
 * Tarjeta destacada con el degradado granulado de la marca (clase .zr-hero en
 * globals.css). Se usa para lo ÚNICO importante de una pantalla: en el inicio
 * del estudiante, "lo que sigue". Una por pantalla, para que siga siendo
 * destacada.
 */
export function TarjetaHero({
  sobretitulo, titulo, texto, accion, onAccion, icono, children,
}: {
  sobretitulo?: string
  titulo: string
  texto?: string
  accion?: string
  onAccion?: () => void
  icono?: ReactNode
  children?: ReactNode
}) {
  return (
    <div className="zr-hero p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {sobretitulo && (
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/75">{sobretitulo}</p>
          )}
          <h2 className="zr-display mt-1 text-lg leading-snug text-white sm:text-xl">{titulo}</h2>
          {texto && <p className="mt-1.5 text-xs leading-relaxed text-white/80 sm:text-sm">{texto}</p>}
        </div>
        {icono && (
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/12 text-white backdrop-blur-sm">
            {icono}
          </span>
        )}
      </div>
      {children}
      {accion && onAccion && (
        <button
          onClick={onAccion}
          className="mt-3.5 flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-white px-4 text-sm font-bold text-[#14315F] shadow-md shadow-black/20"
        >
          {accion}
          <span aria-hidden>›</span>
        </button>
      )}
    </div>
  )
}
