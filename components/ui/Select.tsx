'use client'

import { Children, isValidElement, useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

/**
 * Selector propio de la app, reemplazo de <select> (pedido de Dirección
 * Académica, sept. 2026): en Android el desplegable nativo sale cuadrado,
 * gris y fuera de estilo, distinto a iPhone. Este se ve igual en todos los
 * teléfonos: una ventana flotante con opciones grandes, fáciles de tocar.
 *
 * La ventana es FIJA y queda en el centro de la pantalla, encima de todo, con
 * el fondo oscurecido: no se mueve al desplazar la página y no depende de dónde
 * esté el botón. (Se probó anclarla al campo y se descartó: salía larga,
 * descuadrada y se movía al bajar.)
 *
 * Se dibuja en un portal sobre <body>: un `position: fixed` dentro de una tarjeta
 * con animación (transform) se ancla a esa tarjeta y no a la pantalla, y la
 * ventana salía abajo en vez de en el centro.
 *
 * Es un reemplazo directo: se usa igual que <select> (value, onChange,
 * disabled, className y hijos <option>). onChange recibe un objeto con
 * `target.value`, así los manejadores existentes no cambian.
 */

interface Opcion {
  value: string
  etiqueta: string
  deshabilitada: boolean
}

function texto(nodo: ReactNode): string {
  if (nodo === null || nodo === undefined || typeof nodo === 'boolean') return ''
  if (typeof nodo === 'string' || typeof nodo === 'number') return String(nodo)
  if (Array.isArray(nodo)) return nodo.map(texto).join('')
  if (isValidElement<{ children?: ReactNode }>(nodo)) return texto(nodo.props.children)
  return ''
}

function leerOpciones(hijos: ReactNode): Opcion[] {
  const salida: Opcion[] = []
  Children.forEach(hijos, (h) => {
    if (!isValidElement<{ value?: string | number; disabled?: boolean; children?: ReactNode }>(h)) return
    if (h.type === 'option') {
      const etiqueta = texto(h.props.children)
      salida.push({
        value: h.props.value !== undefined ? String(h.props.value) : etiqueta,
        etiqueta,
        deshabilitada: !!h.props.disabled,
      })
    } else if (h.props.children !== undefined) {
      salida.push(...leerOpciones(h.props.children))
    }
  })
  return salida
}

export function Select({
  id,
  value,
  onChange,
  disabled,
  className = '',
  children,
}: {
  id?: string
  value: string | number | undefined
  onChange: (e: { target: { value: string } }) => void
  disabled?: boolean
  className?: string
  children: ReactNode
}) {
  const [abierto, setAbierto] = useState(false)
  const opciones = leerOpciones(children)
  const actual = opciones.find((o) => o.value === String(value ?? ''))

  useEffect(() => {
    if (!abierto) return
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopImmediatePropagation()
        setAbierto(false)
      }
    }
    window.addEventListener('keydown', alTeclear, true)
    return () => window.removeEventListener('keydown', alTeclear, true)
  }, [abierto])

  const enZRCash = typeof document !== 'undefined' && Boolean(document.querySelector('.zrcash-scope'))

  return (
    <>
      <button
        id={id}
        type="button"
        disabled={disabled}
        onClick={() => setAbierto(true)}
        aria-haspopup="listbox"
        aria-expanded={abierto}
        className={`${className} flex min-h-11 min-w-0 items-center justify-between gap-2 overflow-hidden text-left`}
      >
        <span className={`min-w-0 truncate ${actual && actual.value !== '' ? '' : 'text-zr-text-muted'}`}>
          {actual?.etiqueta ?? ''}
        </span>
        <svg width="14" height="14" viewBox="0 0 20 20" fill="none" aria-hidden="true" className="shrink-0 text-zr-text-muted">
          <path d="M5 8l5 5 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {abierto && typeof document !== 'undefined' && createPortal(
        <div
          className={`zr-backdrop-in fixed inset-0 z-[120] flex items-center justify-center bg-black/60 px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-[calc(1.25rem+env(safe-area-inset-top))] ${
            enZRCash ? 'zrcash-scope' : ''
          }`}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation()
            setAbierto(false)
          }}
        >
          <div
            role="listbox"
            className={`max-h-[70dvh] w-full max-w-md overflow-y-auto rounded-2xl border p-2 shadow-[0_16px_48px_rgba(0,0,0,0.45)] backdrop-blur-xl ${
              enZRCash
                ? 'border-[#E4E4E7] bg-white text-[#111111]'
                : 'border-white/15 bg-zr-surface/95'
            }`}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
          >
            {opciones.length === 0 && (
              <p className="px-4 py-6 text-center text-sm text-zr-text-muted">No hay opciones para elegir.</p>
            )}
            {opciones.map((o, i) => {
              const elegida = o.value === String(value ?? '')
              return (
                <button
                  key={`${o.value}-${i}`}
                  type="button"
                  role="option"
                  aria-selected={elegida}
                  disabled={o.deshabilitada}
                  onClick={() => {
                    onChange({ target: { value: o.value } })
                    setAbierto(false)
                  }}
                  className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-xl px-4 py-2.5 text-left text-sm transition-colors disabled:opacity-40 ${
                    enZRCash
                      ? elegida
                        ? 'bg-[#FFE600] font-extrabold text-[#111111]'
                        : 'font-medium text-[#111111] hover:bg-[#F5F5F0]'
                      : elegida
                        ? 'bg-zr-blue/15 font-bold text-zr-text hover:bg-white/5'
                        : 'font-medium text-zr-text hover:bg-white/5'
                  } ${o.value === '' ? 'text-zr-text-muted' : ''}`}
                >
                  <span className="min-w-0 break-words">{o.etiqueta}</span>
                  {elegida && <span className={`shrink-0 font-black ${enZRCash ? 'text-[#111111]' : 'text-zr-blue-mid'}`}>✓</span>}
                </button>
              )
            })}
          </div>
        </div>,
        document.body,
      )}
    </>
  )
}
