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
  variante?: 'default' | 'zrcash'
}

/**
 * Selector tipo Toggle Switch grande (píldora segmentada de 2 o 3 estados).
 * Pensado para usuarios con poca habilidad informática: un solo toque
 * cambia de modo de forma evidente y táctil.
 */
export function ToggleSwitch<T extends string>({
  opciones,
  valor,
  onChange,
  className = '',
  variante = 'default',
}: Props<T>) {
  const cols =
    opciones.length === 4
      ? 'grid-cols-2 sm:grid-cols-4'
      : opciones.length === 3
        ? 'grid-cols-3'
        : 'grid-cols-2'
  const esCash = variante === 'zrcash'
  return (
    <div
      role="tablist"
      className={`grid ${cols} gap-1.5 rounded-2xl border p-1.5 ${
        esCash
          ? 'border-[#111111]/12 bg-[#111111] shadow-sm'
          : 'border-zr-border bg-zr-bg/80'
      } ${className}`}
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
            className={`flex min-h-12 min-w-0 items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-bold transition-all sm:gap-2 sm:px-3 sm:text-sm ${
              esCash
                ? activo
                  ? 'bg-[#FFE600] font-black text-[#111111] shadow-sm'
                  : 'text-white/75 hover:bg-white/10 hover:text-white'
                : activo
                  ? 'bg-zr-blue text-white shadow-md shadow-zr-blue/25'
                  : 'text-zr-text-muted hover:bg-white/5 hover:text-zr-text'
            }`}
          >
            <span className="truncate">{op.label}</span>
            {op.badge !== undefined && (
              <span
                className={`cifra shrink-0 rounded-full px-1.5 py-0.5 text-[11px] font-bold sm:px-2 ${
                  esCash
                    ? activo
                      ? 'bg-[#111111] text-[#FFE600]'
                      : 'bg-white/15 text-[#FFE600]'
                    : activo
                      ? 'bg-white/20 text-white'
                      : 'bg-zr-surface text-zr-text-muted'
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
