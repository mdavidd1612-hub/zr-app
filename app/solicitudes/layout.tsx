'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { esAdmin, esDireccionAcademica, INICIO_POR_ROL } from '@/lib/auth-helpers'
import { CASOS_HABILITADO, PROTOTIPO_PRACTICAS_HABILITADO, PROTOTIPO_SOLICITUDES_HABILITADO } from '@/lib/flags'
import { esErrorDeRed } from '@/lib/offline-unidades'
import { type ItemBarra } from '@/components/ui/BarraFlotante'
import { Marco } from '@/components/ui/Marco'
import { Tour } from '@/components/ui/Tour'
import { useTour } from '@/lib/useTour'
import { PASOS_POR_ROL, rolDeTour, SIN_PASOS_DE_TOUR } from '@/lib/tour-pasos'
import { NAV, NAV_DIRECCION, NAV_SUPER, TODAS, TODAS_DIRECCION, TODAS_SUPER } from '@/lib/nav-direccion'
import {
  IconoBirrete, IconoCalendario, IconoCalificar, IconoCarnet, IconoComunicado, IconoDocumento,
  IconoDuda, IconoEstudiantes, IconoExamen, IconoLapiz, IconoNotas, IconoPanel, IconoPerfil,
  IconoProgreso, IconoTaza,
} from '@/components/ui/Iconos'
import type { UserRole } from '@/lib/types'

const NAV_PROFESOR_BASE: ItemBarra[] = [
  { href: '/hoy',              label: 'Hoy',      Icono: IconoPanel,   tambienEn: ['/comunicados', '/refrigerio', '/solicitudes'] },
  { href: '/unidades-docente', label: 'Unidades', Icono: IconoBirrete, tambienEn: ['/dudas-docente', '/feedback-modulo-docente', '/temario-docente', ...(PROTOTIPO_PRACTICAS_HABILITADO ? ['/practicas'] : [])] },
  { href: '/notas-docente',    label: 'Notas',    Icono: IconoNotas,   tambienEn: ['/notas', '/evaluaciones'] },
  { href: '/crear-examen',     label: 'Exámenes', Icono: IconoExamen,  tambienEn: ['/calificar', '/rehabilitaciones'] },
  { href: '/perfil-docente',   label: 'Perfil',   Icono: IconoPerfil },
  { href: '/casos-docente',    label: 'Casos',    Icono: IconoProgreso },
]

const NAV_PROFESOR = CASOS_HABILITADO
  ? NAV_PROFESOR_BASE
  : NAV_PROFESOR_BASE.filter((i) => i.href !== '/casos-docente')

const TODAS_PROFESOR: ItemBarra[] = [
  { href: '/hoy',                     label: 'Hoy (Panel)',             Icono: IconoPanel,      grupo: 'General' },
  { href: '/calendario-docente',      label: 'Agenda de clases',        Icono: IconoCalendario, grupo: 'General' },
  { href: '/comunicados',             label: 'Comunicados',             Icono: IconoComunicado, grupo: 'General' },
  { href: '/solicitudes',             label: 'Solicitudes (prototipo)', Icono: IconoDocumento,  grupo: 'General' },
  { href: '/refrigerio',              label: 'Mi refrigerio',           Icono: IconoTaza,       grupo: 'General' },
  { href: '/unidades-docente',        label: 'Unidades (Aula)',         Icono: IconoBirrete,    grupo: 'Docencia' },
  { href: '/notas-docente',           label: 'Cargar notas',            Icono: IconoNotas,      grupo: 'Docencia' },
  { href: '/evaluaciones',            label: 'Evaluaciones (%)',        Icono: IconoLapiz,      grupo: 'Docencia' },
  { href: '/crear-examen',            label: 'Exámenes virtuales',      Icono: IconoExamen,     grupo: 'Docencia' },
  { href: '/dudas-docente',           label: 'Dudas del grupo',         Icono: IconoDuda,       grupo: 'Docencia' },
  ...(PROTOTIPO_PRACTICAS_HABILITADO ? [{ href: '/practicas', label: 'Prácticas (prototipo)', Icono: IconoCalificar, grupo: 'Docencia' }] : []),
  { href: '/perfil-docente',          label: 'Mi perfil',               Icono: IconoPerfil,     grupo: 'Cuenta' },
]

const NAV_VENDEDOR: ItemBarra[] = [
  { href: '/carga-ventas',      label: 'Inscribir', Icono: IconoEstudiantes, tambienEn: ['/solicitudes'] },
  { href: '/mis-inscripciones', label: 'Registros', Icono: IconoNotas },
  { href: '/programas',         label: 'Programas', Icono: IconoPanel },
  { href: '/perfil-vendedor',   label: 'Perfil',    Icono: IconoPerfil },
]

const TODAS_VENDEDOR: ItemBarra[] = [
  { ...NAV_VENDEDOR[0], grupo: 'Ventas' },
  { ...NAV_VENDEDOR[1], grupo: 'Ventas' },
  { ...NAV_VENDEDOR[2], grupo: 'Ventas' },
  { href: '/refrigerio',  label: 'Mi refrigerio',           Icono: IconoTaza,      grupo: 'General' },
  { href: '/solicitudes', label: 'Solicitudes (prototipo)', Icono: IconoDocumento, grupo: 'General' },
  { ...NAV_VENDEDOR[3], grupo: 'Cuenta' },
]

const NAV_ZR_COFFEE: ItemBarra[] = [
  { href: '/zr-coffee',             label: 'ZR Coffee',     Icono: IconoTaza,       tambienEn: ['/zr-coffee/refrigerio'] },
  { href: '/zr-coffee/refrigerios', label: 'Reportes',      Icono: IconoCalendario },
  { href: '/refrigerio',            label: 'Mi refrigerio', Icono: IconoCarnet },
  { href: '/perfil-zr-coffee',      label: 'Perfil',        Icono: IconoPerfil },
  { href: '/solicitudes',           label: 'Solicitudes',   Icono: IconoDocumento },
]

function SolicitudesTourWrapper({ rol, children }: { rol: UserRole | null; children: React.ReactNode }) {
  const grupo = rol ? rolDeTour(rol) : null
  const { pasos: pasosTour, incremental: tourIncremental, terminar: terminarTour } =
    useTour(grupo ? PASOS_POR_ROL[grupo] : SIN_PASOS_DE_TOUR, grupo !== null)

  return (
    <>
      {children}
      {pasosTour && <Tour pasos={pasosTour} incremental={tourIncremental} onTerminado={terminarTour} />}
    </>
  )
}

export default function SolicitudesLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const [verificando, setVerificando] = useState(true)
  const [rol, setRol] = useState<UserRole | null>(null)

  useEffect(() => {
    let vigente = true
    const supabase = createClient()

    async function verificarAcceso(intento = 0) {
      const { data: { user }, error: errUser } = await supabase.auth.getUser()
      if (!vigente) return
      if (errUser && esErrorDeRed(errUser)) return
      if (!user) {
        router.replace('/login')
        return
      }

      const { data: perfil, error: errPerfil } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .maybeSingle()
      if (!vigente) return

      if ((errPerfil || !perfil) && intento < 2) {
        setTimeout(() => { if (vigente) void verificarAcceso(intento + 1) }, 400)
        return
      }
      if (!perfil) return

      const rolActual = (perfil.role as UserRole | undefined) ?? null
      if (!PROTOTIPO_SOLICITUDES_HABILITADO || !rolActual || rolActual === 'estudiante') {
        router.replace(rolActual ? (INICIO_POR_ROL[rolActual] ?? '/') : '/login')
        return
      }

      setRol(rolActual)
      setVerificando(false)
    }

    void verificarAcceso()
    return () => { vigente = false }
  }, [router])

  if (verificando) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-zr-bg">
        <p className="text-sm text-zr-text-muted">Verificando acceso…</p>
      </div>
    )
  }

  let items: ItemBarra[] = NAV
  let todas: ItemBarra[] = TODAS

  if (rol === 'super_admin') {
    items = NAV_SUPER
    todas = TODAS_SUPER
  } else if (esDireccionAcademica(rol)) {
    items = NAV_DIRECCION
    todas = TODAS_DIRECCION
  } else if (esAdmin(rol ?? undefined)) {
    items = NAV
    todas = TODAS
  } else if (rol === 'profesor') {
    items = NAV_PROFESOR
    todas = TODAS_PROFESOR
  } else if (rol === 'vendedor') {
    items = NAV_VENDEDOR
    todas = TODAS_VENDEDOR
  } else if (rol === 'zr_coffee') {
    items = NAV_ZR_COFFEE
    todas = NAV_ZR_COFFEE
  }

  return (
    <SolicitudesTourWrapper rol={rol}>
      <Marco items={items} todasLasSecciones={todas} deslizable={false} imprimible={false}>
        {children}
      </Marco>
    </SolicitudesTourWrapper>
  )
}
