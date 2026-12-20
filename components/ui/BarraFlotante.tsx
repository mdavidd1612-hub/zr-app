'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { IconoMenu, IconoCerrar, IconoAviso } from '@/components/ui/Iconos'
import { ModalReporteBug } from '@/components/ui/ModalReporteBug'

/**
 * Barra de navegación flotante, tipo iPhone: una píldora de vidrio esmerilado
 * que va por encima del contenido en lugar de robarle una franja fija.
 *
 * La usan LOS TRES roles. Antes el profesor tenía una barra plana pegada al
 * borde y el estudiante esta; parecían dos aplicaciones distintas, y el botón
 * de la esquina del sistema tapaba la primera pestaña.
 */

export interface ItemBarra {
  href: string
  label: string
  /**
   * Sección bloqueada (estudiante no solvente): se ve en gris y al tocarla no
   * navega, avisa con `alTocarBloqueado`.
   */
  bloqueado?: boolean
  Icono: (p: { size?: number }) => React.ReactElement
  /**
   * Encabezado del grupo al que pertenece, solo para la hoja de "Todas las
   * secciones" y la barra lateral de escritorio — la píldora de 5 iconos
   * nunca los muestra (no hay espacio, y esos 5 ya son autoexplicativos).
   * A pedido explícito del coordinador: una lista larga sin agrupar (once
   * botones seguidos en el menú de super_admin) "no se explica para qué".
   */
  grupo?: string
  /** Otras rutas en las que esta sección cuenta como activa (p. ej. "Mi módulo"
   *  del profesor también en Notas, Dudas y Feedback, que son sus pestañas). */
  tambienEn?: string[]
  /** Distintivo visual amarillo-negro para ZR Cash (Finanzas / Mis Pagos). */
  variante?: 'zrcash'
}

interface Props {
  /** Los 4 (máximo) que van siempre visibles en la píldora. */
  items: ItemBarra[]
  /**
   * TODAS las secciones del rol, items incluidos. Si se pasa, aparece un
   * quinto botón (☰) que abre una hoja con la lista completa y resalta en
   * cuál estás — incluso si esa pantalla no es una de las 4 visibles.
   * Sin esto, entrar a /cohortes desde la rejilla de accesos de /panel deja
   * al usuario sin ninguna pista de dónde está parado.
   */
  todasLasSecciones?: ItemBarra[]
  /** Deslizar de lado cambia de sección. Se apaga donde estorbe (un examen). */
  deslizable?: boolean
  /** Qué hacer cuando se toca una sección con `bloqueado`. */
  alTocarBloqueado?: () => void
}

export function BarraFlotante({ items, todasLasSecciones, deslizable = false, alTocarBloqueado }: Props) {
  const pathname = usePathname()
  const router = useRouter()
  const inicioX = useRef(0)
  const inicioY = useRef(0)
  const [menuAbierto, setMenuAbierto] = useState(false)
  const [bugAbierto, setBugAbierto] = useState(false)
  const [rutaAnterior, setRutaAnterior] = useState(pathname)

  // Se cierra solo al cambiar de página — si no, un enlace del menú deja la
  // hoja anterior abierta encima de la pantalla nueva. Se ajusta durante el
  // render (patrón que React recomienda para "resetear estado cuando cambia
  // algo externo"), no en un efecto, para no arrastrar un render de más.
  if (pathname !== rutaAnterior) {
    setRutaAnterior(pathname)
    setMenuAbierto(false)
  }

  useEffect(() => {
    if (!deslizable) return

    function alTocar(e: TouchEvent) {
      inicioX.current = e.touches[0].clientX
      inicioY.current = e.touches[0].clientY
    }

    function alSoltar(e: TouchEvent) {
      const dx = inicioX.current - e.changedTouches[0].clientX
      const dy = Math.abs(inicioY.current - e.changedTouches[0].clientY)

      // Tiene que ser más horizontal que vertical, o cada scroll cambiaría
      // de sección sin querer.
      if (Math.abs(dx) <= dy || Math.abs(dx) <= 50) return

      const i = items.findIndex((x) => x.href === pathname)
      if (i === -1) return

      const destino = dx > 0 && i < items.length - 1 ? items[i + 1] : dx < 0 && i > 0 ? items[i - 1] : null
      if (!destino) return
      if (destino.bloqueado) alTocarBloqueado?.()
      else router.push(destino.href)
    }

    window.addEventListener('touchstart', alTocar, { passive: true })
    window.addEventListener('touchend', alSoltar, { passive: true })
    return () => {
      window.removeEventListener('touchstart', alTocar)
      window.removeEventListener('touchend', alSoltar)
    }
  }, [pathname, items, router, deslizable, alTocarBloqueado])

  const coincide = (h: string) => (h === '/' ? pathname === '/' : pathname === h || pathname.startsWith(h + '/'))
  const activo = (href: string) => {
    const extra = [...items, ...(todasLasSecciones ?? [])].find((i) => i.href === href)?.tambienEn ?? []
    return [href, ...extra].some(coincide)
  }

  // ¿La pantalla actual es una de las 4 visibles en la píldora? Si no, el
  // botón de menú se marca activo para no dejar la navegación "en blanco".
  const seccionActualFueraDeLaPildora = !items.some((i) => activo(i.href))

  return (
    <>
      {menuAbierto && todasLasSecciones && (
        <div className="fixed inset-0 z-40 flex items-end bg-black/60 lg:hidden" onClick={() => setMenuAbierto(false)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-t-2xl border-t border-white/15 bg-zr-surface pb-28 pt-2 shadow-[0_-8px_32px_rgba(0,0,0,0.5)]"
          >
            <div className="mx-auto h-1 w-10 rounded-full bg-zr-border" />

            <div className="flex items-center justify-between px-5 pt-4">
              <p className="text-base font-bold text-zr-text">Todas las secciones</p>
              <button
                onClick={() => setMenuAbierto(false)}
                aria-label="Cerrar menú"
                className="flex h-11 w-11 items-center justify-center rounded-full text-zr-text-muted active:bg-zr-border/50"
              >
                <IconoCerrar size={18} />
              </button>
            </div>

            <div className="mt-3 max-h-[55vh] space-y-1 overflow-y-auto px-3">
              {todasLasSecciones.map((s, i) => {
                const on = activo(s.href)
                const grupoNuevo = s.grupo && s.grupo !== todasLasSecciones[i - 1]?.grupo
                const esCash = s.variante === 'zrcash'
                return (
                  <div key={s.href}>
                    {grupoNuevo && (
                      <p className={`px-3 pb-1.5 text-xs font-bold uppercase tracking-wider text-zr-text-muted ${i === 0 ? '' : 'pt-3'}`}>
                        {s.grupo}
                      </p>
                    )}
                    <button
                      onClick={() => router.push(s.href)}
                      className={`flex w-full items-center gap-3 rounded-lg px-3 py-3.5 text-left transition-colors ${
                        esCash
                          ? on
                            ? 'bg-[#FFE600] font-extrabold text-[#111111] shadow-sm'
                            : 'border border-[#FFE600]/45 bg-[#FFE600]/14 font-bold text-[#FFE600]'
                          : on
                            ? 'bg-zr-blue/15 text-zr-blue'
                            : 'text-zr-text active:bg-zr-border/40'
                      }`}
                    >
                      <s.Icono size={20} />
                      <span className="text-base font-semibold">{s.label}</span>
                      {esCash && !on && (
                        <span className="ml-auto rounded-md bg-[#FFE600] px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#111111]">
                          CASH
                        </span>
                      )}
                      {on && (
                        <span className={`ml-auto text-xs font-bold uppercase tracking-wider ${esCash ? 'text-[#111111]' : ''}`}>
                          Aquí
                        </span>
                      )}
                    </button>
                  </div>
                )
              })}

              <div className="border-t border-white/10 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setMenuAbierto(false)
                    setBugAbierto(true)
                  }}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-3.5 text-left text-zr-text-muted transition-colors active:bg-zr-border/40"
                >
                  <IconoAviso size={20} />
                  <span className="text-base font-medium">Reportar un problema</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ModalReporteBug abierto={bugAbierto} onCerrar={() => setBugAbierto(false)} />

      {/* Desde 1024 px manda `BarraLateral`: en un monitor esta píldora queda
          descolgada del contenido y sobra ancho para una columna de secciones. */}
      <nav
        data-tour-target="tour-nav"
        className="fixed left-1/2 z-50 w-[calc(100vw-1.5rem)] max-w-[26rem] -translate-x-1/2 lg:hidden"
        style={{ bottom: 'calc(1.5rem + env(safe-area-inset-bottom))' }}
      >
        {/* Bug reportado por el coordinador (oct. 2026): con 6 secciones
            (estudiante) el ancho fijo por botón (52px) no cabía en un
            teléfono angosto (320px) y la píldora se desbordaba — "se
            aglomeran". Cada botón reparte el ancho disponible a partes
            iguales (`flex-1 min-w-0`) en vez de un ancho fijo, así nunca se
            desborda sin importar cuántas secciones tenga cada rol ni qué tan
            angosto sea el teléfono. */}
        <div
          className={`mx-auto w-full max-w-full rounded-[28px] border px-1.5 py-2 shadow-[0_8px_32px_rgba(0,0,0,0.45)] backdrop-blur-md transition-colors ${
            pathname === '/finanzas' || pathname.startsWith('/finanzas/') || pathname === '/pagos' || pathname.startsWith('/pagos/')
              ? 'border-[#FFE600]/35 bg-[#111111]/92 text-white'
              : 'border-white/15 bg-white/10'
          }`}
        >
          <div className="flex w-full items-center gap-0.5">
            {items.map((item) => {
              const on = activo(item.href)
              const esCash = item.variante === 'zrcash'
              const enModoCash = pathname === '/finanzas' || pathname.startsWith('/finanzas/') || pathname === '/pagos' || pathname.startsWith('/pagos/')
              return (
                <button
                  key={item.href}
                  onClick={() => (item.bloqueado ? alTocarBloqueado?.() : router.push(item.href))}
                  aria-current={on ? 'page' : undefined}
                  aria-disabled={item.bloqueado || undefined}
                  className={`flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl px-0.5 py-1.5 transition-all duration-300 ${
                    item.bloqueado
                      ? 'text-zr-text-muted/40 grayscale'
                      : esCash
                        ? on
                          ? 'bg-[#FFE600] text-[#111111] font-extrabold'
                          : 'bg-[#FFE600]/18 text-[#FFE600]'
                        : on
                          ? enModoCash
                            ? 'bg-[#FFE600] text-[#111111]'
                            : 'bg-zr-blue/20 text-zr-blue'
                          : enModoCash
                            ? 'text-white/70 active:bg-white/10'
                            : 'text-zr-text-muted active:bg-white/10'
                  }`}
                >
                  <item.Icono size={20} />
                  <span className="max-w-full truncate text-[9.5px] font-semibold tracking-tight leading-tight">
                    {item.label}
                  </span>
                </button>
              )
            })}

            {todasLasSecciones && (
              <button
                onClick={() => setMenuAbierto((v) => !v)}
                aria-label="Ver todas las secciones"
                aria-expanded={menuAbierto}
                className={`flex h-12 w-10 shrink-0 items-center justify-center rounded-full border-l border-white/10 pl-0.5 transition-all duration-300 ${
                  menuAbierto || seccionActualFueraDeLaPildora
                    ? 'text-zr-blue'
                    : 'text-zr-text-muted active:bg-white/10'
                }`}
              >
                <IconoMenu size={20} />
              </button>
            )}
          </div>
        </div>
      </nav>
    </>
  )
}
