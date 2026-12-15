'use client'

interface Opcion<T extends string> {
  id: T
  label: string
  badge?: number | string
}

interface Props<T extends string> {
  opciones: Opcion<T>[]
  valor: T
  onChange: (nuevo: T) => void
  className?: string
}

/**
 * Selector tipo Toggle Switch grande (píldora segmentada de 2 o 3 estados).
 * Pensado para usuarios con poca habilidad informática: un solo toque
 * cambia de modo de forma evidente y táctil.
 */
export function ToggleSwitch<T extends string>({ opciones, valor, onChange, className = '' }: Props<T>) {
  const cols = opciones.length === 3 ? 'grid-cols-3' : 'grid-cols-2'
  return (
    <div
      role="tablist"
      className={`grid ${cols} gap-1.5 rounded-2xl border border-zr-border bg-zr-bg/80 p-1.5 ${className}`}
    >
      {opciones.map((op) => {
        const activo = valor === op.id
        return (
          <button
            key={op.id}
            type="button"
            role="tab"
            aria-selected={activo}
            onClick={() => onChange(op.id)}
            className={`flex min-h-12 items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-bold transition-all ${
              activo
                ? 'bg-zr-blue text-white shadow-md shadow-zr-blue/25'
                : 'text-zr-text-muted hover:bg-white/5 hover:text-zr-text'
            }`}
          >
            <span>{op.label}</span>
            {op.badge !== undefined && (
              <span
                className={`cifra rounded-full px-2 py-0.5 text-[11px] font-bold ${
                  activo ? 'bg-white/20 text-white' : 'bg-zr-surface text-zr-text-muted'
                }`}
              >
                {op.badge}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
