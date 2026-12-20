'use client'

import { APP_VERSION } from '@/lib/version'
import { useEffect, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import type { ItemBarra } from '@/components/ui/BarraFlotante'
import { IconoChevron, IconoAviso } from '@/components/ui/Iconos'
import { ModalReporteBug } from '@/components/ui/ModalReporteBug'

/**
 * Navegación de escritorio. En un teléfono la píldora flotante es lo correcto
 * (el pulgar llega abajo); en un monitor de 24" esa misma píldora queda a un
 * palmo del borde inferior, lejísimos del contenido, y encima sobra ancho.
 *
 * Aquí las secciones se despliegan en una columna fija a la izquierda y el
 * contenido usa el resto del ancho. Solo se muestra desde 1024 px; por debajo
 * manda `BarraFlotante`.
 *
 * Colapsable (pedido de Dirección Académica, nov. 2026): en módulos con muchas
 * evaluaciones el cuadro de notas es muy ancho y hay que barrer de lado hasta
 * la nota final y devolverse. Con la flechita de arriba la barra se recoge a
 * solo iconos (72 px) y el contenido se estira hasta el borde de la pantalla.
 * El estado se guarda en localStorage, así que queda recogida/abierta como la
 * dejó cada quien. Es solo de escritorio (toda la barra ya es `lg:`), el
 * teléfono no se toca.
 *
 * Mismas rutas, mismos iconos, mismo resaltado que la barra del teléfono: es
 * la misma app, no una versión de escritorio aparte.
 */
const CLAVE_COLAPSADA = 'zr-barra-colapsada'

export function BarraLateral({ items, alTocarBloqueado }: { items: ItemBarra[]; alTocarBloqueado?: () => void }) {
  const pathname = usePathname()
  const router = useRouter()
  const [colapsada, setColapsada] = useState(false)
  const [bugAbierto, setBugAbierto] = useState(false)

  // Se lee en un efecto (no en el estado inicial) para no desincronizar el
  // HTML del servidor con el del navegador en la primera pintada.
  useEffect(() => {
    try {
      setColapsada(localStorage.getItem(CLAVE_COLAPSADA) === '1')
    } catch { /* localStorage puede no estar disponible */ }
  }, [])

  function alternar() {
    setColapsada((v) => {
      const nuevo = !v
      try { localStorage.setItem(CLAVE_COLAPSADA, nuevo ? '1' : '0') } catch { /* no-op */ }
      return nuevo
    })
  }

  const coincide = (h: string) => (h === '/' ? pathname === '/' : pathname === h || pathname.startsWith(h + '/'))
  const activo = (href: string) => {
    const extra = items.find((i) => i.href === href)?.tambienEn ?? []
    return [href, ...extra].some(coincide)
  }
  const enZRCash = pathname === '/finanzas' || pathname.startsWith('/finanzas/') || pathname === '/pagos' || pathname.startsWith('/pagos/')

  return (
    <aside
      data-tour-target="tour-nav"
      className={`sticky top-0 hidden h-dvh shrink-0 flex-col gap-1 overflow-y-auto border-r py-6 transition-[width,background-color,border-color] duration-250 lg:flex print:hidden ${
        enZRCash
          ? 'border-[#27272A] bg-[#111111] text-white'
          : 'border-zr-border bg-zr-surface/40'
      } ${
        colapsada ? 'w-[72px] px-2' : 'w-60 px-3 xl:w-64'
      }`}
    >
      <div className={`flex items-center pb-4 ${colapsada ? 'justify-center' : 'justify-between px-3'}`}>
        {!colapsada && (
          enZRCash ? (
            <div className="flex items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/icon-zr-cash-192.png" alt="" width={26} height={26} className="h-6.5 w-6.5 rounded-lg" />
              <p className="zr-display text-xl text-white">
                ZR <span className="rounded-md bg-[#FFE600] px-1.5 py-0.5 text-base font-black text-[#111111]">Cash</span>
              </p>
            </div>
          ) : (
            <p className="zr-display text-xl text-zr-text">ZR App V {APP_VERSION}</p>
          )
        )}
        <button
          onClick={alternar}
          title={colapsada ? 'Expandir menú' : 'Recoger menú'}
          aria-label={colapsada ? 'Expandir menú' : 'Recoger menú'}
          aria-expanded={!colapsada}
          className={`flex size-9 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-white/10 ${
            enZRCash ? 'text-zinc-400 hover:text-white' : 'text-zr-text-muted hover:text-zr-text'
          }`}
        >
          <IconoChevron size={18} className={colapsada ? '-rotate-90' : 'rotate-90'} />
        </button>
      </div>

      <nav className="flex flex-col gap-1">
        {items.map((item, i) => {
          const on = activo(item.href)
          const esCash = item.variante === 'zrcash'
          const grupoNuevo = item.grupo && item.grupo !== items[i - 1]?.grupo
          return (
            <div key={item.href}>
              {grupoNuevo && (
                colapsada ? (
                  i > 0 && <div className={`mx-2 my-2 border-t ${enZRCash ? 'border-zinc-800' : 'border-zr-border/60'}`} />
                ) : (
                  <p className={`truncate px-3 pb-1.5 text-[11px] font-bold uppercase tracking-wider ${
                    enZRCash ? 'text-zinc-500' : 'text-zr-text-muted/70'
                  } ${i === 0 ? '' : 'pt-3'}`}>
                    {item.grupo}
                  </p>
                )
              )}
              <button
                onClick={() => (item.bloqueado ? alTocarBloqueado?.() : router.push(item.href))}
                aria-current={on ? 'page' : undefined}
                aria-disabled={item.bloqueado || undefined}
                title={colapsada ? item.label : undefined}
                className={`flex w-full items-center gap-3 rounded-xl py-3 text-left transition-all ${
                  colapsada ? 'justify-center px-0' : 'px-3'
                } ${
                  item.bloqueado
                    ? 'text-zr-text-muted/40 grayscale'
                    : esCash
                      ? on
                        ? 'bg-[#FFE600] font-extrabold text-[#111111] shadow-md shadow-[#FFE600]/15'
                        : 'border border-[#FFE600]/45 bg-[#FFE600]/14 font-bold text-[#FFE600] hover:bg-[#FFE600] hover:text-[#111111]'
                      : on
                        ? enZRCash
                          ? 'bg-white/10 text-[#FFE600]'
                          : 'bg-zr-blue/15 text-zr-blue'
                        : enZRCash
                          ? 'text-zinc-300 hover:bg-white/8 hover:text-white'
                          : 'text-zr-text-muted hover:bg-white/5 hover:text-zr-text'
                }`}
              >
                <item.Icono size={20} />
                {!colapsada && (
                  <>
                    <span className="truncate text-sm font-semibold">{item.label}</span>
                    {esCash && !on && (
                      <span className="ml-auto shrink-0 rounded bg-[#FFE600] px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-[#111111]">
                        CASH
                      </span>
                    )}
                  </>
                )}
              </button>
            </div>
          )
        })}
      </nav>

      <div className={`mt-auto border-t pt-3 ${enZRCash ? 'border-zinc-800' : 'border-zr-border/60'}`}>
        <button
          type="button"
          onClick={() => setBugAbierto(true)}
          title={colapsada ? 'Reportar un problema' : undefined}
          className={`flex w-full items-center gap-3 rounded-xl py-3 text-left transition-colors hover:bg-white/5 ${
            enZRCash ? 'text-zinc-400 hover:text-white' : 'text-zr-text-muted hover:text-zr-text'
          } ${
            colapsada ? 'justify-center px-0' : 'px-3'
          }`}
        >
          <IconoAviso size={20} />
          {!colapsada && <span className="truncate text-sm font-semibold">Reportar problema</span>}
        </button>
      </div>
      <ModalReporteBug abierto={bugAbierto} onCerrar={() => setBugAbierto(false)} />
    </aside>
  )
}
