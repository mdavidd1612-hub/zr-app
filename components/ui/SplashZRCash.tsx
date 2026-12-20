'use client'

import { useEffect, useState } from 'react'

/**
 * Controla en memoria si el usuario ya se encuentra dentro del módulo ZR Cash
 * (/finanzas o /pagos). Cuando sale a cualquier otra sección de ZR App y vuelve
 * a entrar a Finanzas, la transición fluida `ZR App -> ZR Cash` se reproduce de nuevo.
 */
let sesionActivaEnZRCash = false

export function marcarSalidaZRCash() {
  sesionActivaEnZRCash = false
}

/**
 * Splash de transición fluida hacia ZR Cash (sección de Finanzas / Mis Pagos).
 *
 * Replica la misma animación GPU de apertura de la aplicación (`SplashZR`),
 * pero con la paleta Amarillo (#FFE600) y Negro (#111111) inspirada en Cashea,
 * el logo clonado de ZR en negro sobre amarillo y el cambio cinético fluido:
 *   "ZR App"  ──▶  "ZR Cash"
 *
 * Queda en `z-[195]` para que la etiqueta superior de Staging (`z-[260]`)
 * permanezca exactamente igual y visible en todo momento.
 */
export function SplashZRCash() {
  const [fase, setFase] = useState<'dentro' | 'saliendo' | 'fuera'>(() =>
    sesionActivaEnZRCash ? 'fuera' : 'dentro',
  )

  useEffect(() => {
    if (sesionActivaEnZRCash) {
      setFase('fuera') // eslint-disable-line react-hooks/set-state-in-effect
      return
    }
    sesionActivaEnZRCash = true

    const t1 = setTimeout(() => setFase('saliendo'), 1820)
    const t2 = setTimeout(() => setFase('fuera'), 2180)
    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
    }
  }, [])

  if (fase === 'fuera') return null

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[195] flex flex-col items-center justify-center gap-5 bg-[#FFE600] px-6 select-none ${
        fase === 'saliendo' ? 'zr-splash-out pointer-events-none' : ''
      }`}
      style={{
        backgroundImage:
          'radial-gradient(75% 55% at 50% 42%, rgba(255, 255, 255, 0.38) 0%, rgba(255, 230, 0, 0) 72%)',
      }}
    >
      {/* Logo clonado: fondo amarillo #FFE600, monograma ZR en negro #111111 */}
      <div className="zr-splash-icono relative flex h-24 w-24 items-center justify-center rounded-[24px] bg-[#FFE600] ring-2 ring-[#111111]/15 shadow-[0_18px_46px_rgba(17,17,17,0.22)]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/icon-zr-cash-512.png"
          alt=""
          width={96}
          height={96}
          className="h-full w-full rounded-[24px] object-cover"
        />
      </div>

      {/* Animación tipográfica fluida: "ZR App" -> "ZR Cash" */}
      <div className="zrcash-title-in flex flex-col items-center text-center">
        <div className="inline-flex items-center gap-2 text-3xl font-black tracking-[-0.035em] text-[#111111] sm:text-4xl">
          <span>ZR</span>
          <span className="relative inline-grid h-[1.32em] items-center overflow-hidden">
            <span className="zrcash-word-app col-start-1 row-start-1 px-1 text-left text-[#111111]">
              App
            </span>
            <span className="zrcash-word-cash col-start-1 row-start-1 inline-flex items-center rounded-xl bg-[#111111] px-3 py-0.5 text-[#FFE600] shadow-sm">
              Cash
            </span>
          </span>
        </div>

        <p className="mt-2 text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#111111]/75">
          Pagos · Tasa BCV · Cuotas 0%
        </p>
      </div>
    </div>
  )
}
