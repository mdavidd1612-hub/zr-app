'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'

/**
 * Cinta "Sin conexión": cuando la red se cae, avisa arriba mientras el
 * teléfono esté sin internet y ofrece acceso directo a las unidades
 * descargadas (`/descargas`), que funcionan 100 % offline.
 */
export function AvisoSinConexion({ conDescargas = false }: { conDescargas?: boolean }) {
  const pathname = usePathname()
  const [enLinea, setEnLinea] = useState(true)

  useEffect(() => {
    const actualizar = () => setEnLinea(navigator.onLine)
    actualizar()
    window.addEventListener('online', actualizar)
    window.addEventListener('offline', actualizar)
    return () => {
      window.removeEventListener('online', actualizar)
      window.removeEventListener('offline', actualizar)
    }
  }, [])

  if (enLinea) return null
  const yaEnDescargas = pathname === '/descargas'

  return (
    <div
      role="status"
      className="fixed inset-x-0 top-0 z-[70] flex items-center justify-center gap-3 bg-zr-warning px-4 pb-2 pt-[calc(0.5rem+env(safe-area-inset-top))] text-center text-xs font-bold text-zr-bg shadow-md"
    >
      <span>{yaEnDescargas ? 'Modo sin conexión · leyendo desde tu dispositivo' : 'Sin conexión.'}</span>
      {conDescargas && !yaEnDescargas && (
        <Link
          href="/descargas"
          className="inline-flex min-h-9 items-center rounded-full bg-zr-bg/15 px-3.5 py-1.5 font-bold text-zr-bg underline underline-offset-2"
        >
          Ver mis descargas
        </Link>
      )}
    </div>
  )
}
