'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { esAdmin, esZRCoffee, INICIO_POR_ROL } from '@/lib/auth-helpers'
import { leerVistaRecorridoCookie } from '@/lib/vista-recorrido'
import { type ItemBarra } from '@/components/ui/BarraFlotante'
import { Marco } from '@/components/ui/Marco'
import { BannerSimulacion } from '@/components/ui/BannerSimulacion'
import { Tour } from '@/components/ui/Tour'
import { useTour } from '@/lib/useTour'
import { PASOS_POR_ROL } from '@/lib/tour-pasos'
import { PROTOTIPO_SOLICITUDES_HABILITADO } from '@/lib/flags'
import { IconoTaza, IconoPerfil, IconoCalendario, IconoCarnet, IconoDocumento } from '@/components/ui/Iconos'
import type { UserRole } from '@/lib/types'

// ZR Coffee (migración 095, pedido explícito del coordinador): dejó de ser
// una sección dentro de administración, visible solo por cuenta
// (zr_coffee_managers), y pasó a ser un rol propio con su propio grupo de
// rutas -- mismo patrón que (vendedor). Cecilia entra como `admin` o como
// `zr_coffee` y cambia entre los dos desde su perfil (CambiarRol.tsx).
const NAV: ItemBarra[] = [
  { href: '/zr-coffee',            label: 'ZR Coffee',    Icono: IconoTaza, tambienEn: ['/zr-coffee/refrigerio', ...(PROTOTIPO_SOLICITUDES_HABILITADO ? ['/solicitudes'] : [])] },
  { href: '/zr-coffee/refrigerios', label: 'Reportes', Icono: IconoCalendario },
  { href: '/refrigerio',           label: 'Mi refrigerio', Icono: IconoCarnet },
  { href: '/perfil-zr-coffee',     label: 'Perfil',       Icono: IconoPerfil },
  ...(PROTOTIPO_SOLICITUDES_HABILITADO ? [{ href: '/solicitudes', label: 'Solicitudes', Icono: IconoDocumento }] : []),
]

export default function ZRCoffeeLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const [verificando, setVerificando] = useState(true)
  const [errorRed, setErrorRed] = useState(false)
  const [simulando, setSimulando] = useState(false)

  useEffect(() => {
    let vigente = true
    const supabase = createClient()

    async function verificarRol(intento = 0) {
      const { data: { user } } = await supabase.auth.getUser()
      if (!vigente) return
      if (!user) {
        router.replace('/login')
        return
      }

      const { data: perfil, error: errorPerfil } = await supabase
        .from('profiles').select('role').eq('id', user.id).maybeSingle()
      if (!vigente) return

      if ((errorPerfil || !perfil) && intento < 2) {
        setTimeout(() => { if (vigente) verificarRol(intento + 1) }, 400)
        return
      }

      if (!perfil) {
        setErrorRed(true)
        setVerificando(false)
        return
      }

      const rol = perfil.role as UserRole | undefined
      const enRecorrido = leerVistaRecorridoCookie() === 'zr_coffee'
      const esStatsAdmin = pathname === '/zr-coffee/refrigerios' && (rol === 'admin' || rol === 'super_admin')
      if ((rol === 'super_admin' || rol === 'admin') && enRecorrido) {
        setSimulando(true)
      } else if (esStatsAdmin) {
        setSimulando(false)
      } else if (!esZRCoffee(rol)) {
        router.replace(INICIO_POR_ROL[rol ?? 'estudiante'] ?? '/')
        return
      }

      setVerificando(false)
    }

    verificarRol()
    return () => { vigente = false }
  }, [router, pathname])

  // Tour guiado (migración 173, pedido explícito del coordinador): este
  // layout solo se entra como zr_coffee de verdad (esZRCoffee() arriba
  // manda a cualquier otro rol a lo suyo), así que no hace falta distinguir
  // vista de recorrido aquí.
  const { pasos: pasosTour, incremental: tourIncremental, terminar: terminarTour } =
    useTour(PASOS_POR_ROL.zr_coffee, !verificando)

  if (verificando) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-zr-bg">
        <p className="text-sm text-zr-text-muted">Verificando acceso…</p>
      </div>
    )
  }

  if (errorRed) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-zr-bg px-6 text-center">
        <p className="text-sm text-zr-text-muted">No pudimos verificar tu conexión. Intenta de nuevo.</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-xl bg-zr-blue px-5 py-3 text-sm font-bold text-white"
        >
          Reintentar
        </button>
      </div>
    )
  }

  return (
    // `imprimible`: el QR de refrigerio ahora se puede imprimir (pedido
    // explícito del coordinador, oct. 2026) -- sin esto, la barra de
    // navegación y la campanita salían en la hoja impresa.
    <Marco items={NAV} todasLasSecciones={NAV} deslizable={false} campanita={false} imprimible>
      {simulando && <BannerSimulacion etiqueta="ZR Coffee" />}
      {children}
      {pasosTour && <Tour pasos={pasosTour} incremental={tourIncremental} onTerminado={terminarTour} />}
    </Marco>
  )
}
