'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { esVendedor, INICIO_POR_ROL } from '@/lib/auth-helpers'
import { leerVistaRecorridoCookie } from '@/lib/vista-recorrido'
import { type ItemBarra } from '@/components/ui/BarraFlotante'
import { Marco } from '@/components/ui/Marco'
import { BannerSimulacion } from '@/components/ui/BannerSimulacion'
import { Tour } from '@/components/ui/Tour'
import { useTour } from '@/lib/useTour'
import { PASOS_POR_ROL } from '@/lib/tour-pasos'
import { PROTOTIPO_SOLICITUDES_HABILITADO } from '@/lib/flags'
import { IconoEstudiantes, IconoNotas, IconoPanel, IconoPerfil, IconoTaza, IconoDocumento } from '@/components/ui/Iconos'
import type { UserRole } from '@/lib/types'

// El rol Vendedor solo inscribe estudiantes al cobrar — nunca ve notas,
// asistencia ni configuración. Por eso vive en su propio grupo de rutas con
// su propia barra (docs/17_PLAN_CONSOLIDADO..., ajuste post-Sprint 7):
// Inscribir, Mis inscripciones (filtradas por programa) y Programas
// (cohortes de PTMA/PFTA, puede dar de alta una nueva) son secciones aparte.
const NAV: ItemBarra[] = [
  { href: '/carga-ventas',       label: 'Inscribir',      Icono: IconoEstudiantes },
  { href: '/mis-inscripciones',  label: 'Registros',      Icono: IconoNotas },
  { href: '/programas',          label: 'Programas',      Icono: IconoPanel },
  { href: '/perfil-vendedor',    label: 'Perfil',         Icono: IconoPerfil },
]

const TODAS_VENDEDOR: ItemBarra[] = [
  { ...NAV[0], grupo: 'Ventas' },
  { ...NAV[1], grupo: 'Ventas' },
  { ...NAV[2], grupo: 'Ventas' },
  { href: '/refrigerio', label: 'Mi refrigerio', Icono: IconoTaza, grupo: 'General' },
  ...(PROTOTIPO_SOLICITUDES_HABILITADO ? [{ href: '/solicitudes', label: 'Solicitudes (prototipo)', Icono: IconoDocumento, grupo: 'General' }] : []),
  { ...NAV[3], grupo: 'Cuenta' },
]

export default function VendedorLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const [verificando, setVerificando] = useState(true)
  const [errorRed, setErrorRed] = useState(false)
  // A pedido explícito del coordinador: administración y super_admin pueden
  // entrar a ver cómo es la app para ventas, sin tener que crear una cuenta
  // de prueba aparte (dirección académica NO — esta vista es solo de las
  // dos anteriores). Es solo el menú y las pantallas — los datos que ve y
  // puede tocar siguen siendo los que su propio rol ya permite, así que el
  // banner de abajo deja claro que esto es una vista de recorrido, no una
  // cuenta distinta.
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
      const enRecorrido = leerVistaRecorridoCookie() === 'vendedor'

      if ((rol === 'super_admin' || rol === 'admin') && enRecorrido) {
        setSimulando(true)
      } else if (!esVendedor(rol)) {
        router.replace(INICIO_POR_ROL[rol ?? 'estudiante'] ?? '/')
        return
      }

      setVerificando(false)
    }

    verificarRol()
    return () => { vigente = false }
  }, [router])

  // Tour guiado (migración 173, pedido explícito del coordinador): TAMBIÉN
  // en la vista de recorrido -- administración y super_admin tienen que
  // poder verlo sin entrar a una cuenta de ventas de verdad.
  const { pasos: pasosTour, incremental: tourIncremental, terminar: terminarTour } =
    useTour(PASOS_POR_ROL.vendedor, !verificando, simulando)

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
    <Marco items={NAV} todasLasSecciones={TODAS_VENDEDOR} deslizable={false} campanita={false}>
      {simulando && <BannerSimulacion etiqueta="Ventas" />}
      {children}
      {pasosTour && <Tour pasos={pasosTour} incremental={tourIncremental} onTerminado={terminarTour} />}
    </Marco>
  )
}
