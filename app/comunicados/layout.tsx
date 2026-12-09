'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { esAdmin, esDireccionAcademica, INICIO_POR_ROL } from '@/lib/auth-helpers'
import { CASOS_HABILITADO, PROTOTIPO_PRACTICAS_HABILITADO } from '@/lib/flags'
import { esErrorDeRed } from '@/lib/offline-unidades'
import { leerVistaRecorridoCookie } from '@/lib/vista-recorrido'
import { BannerSimulacion } from '@/components/ui/BannerSimulacion'
import { type ItemBarra } from '@/components/ui/BarraFlotante'
import { Marco } from '@/components/ui/Marco'
import { Tour } from '@/components/ui/Tour'
import { useTour } from '@/lib/useTour'
import { PASOS_POR_ROL, rolDeTour, SIN_PASOS_DE_TOUR } from '@/lib/tour-pasos'
import { NAV, NAV_DIRECCION, NAV_SUPER, TODAS, TODAS_DIRECCION, TODAS_SUPER } from '@/lib/nav-direccion'
import {
  IconoCalendario, IconoCalificar, IconoDuda, IconoExamen, IconoInicio,
  IconoNotas, IconoPanel, IconoPerfil, IconoProgreso, IconoVideo,
} from '@/components/ui/Iconos'
import type { UserRole } from '@/lib/types'

const NAV_ESTUDIANTE: ItemBarra[] = [
  { href: '/',         label: 'Inicio',   Icono: IconoInicio, tambienEn: ['/clases', '/malla', '/progreso', '/comunicados'] },
  { href: '/unidades', label: 'Unidades', Icono: IconoVideo,  tambienEn: ['/examenes', '/descargas', '/calendario'] },
  { href: '/notas',    label: 'Notas',    Icono: IconoNotas },
  { href: '/dudas',    label: 'Dudas',    Icono: IconoDuda },
  { href: '/perfil',   label: 'Perfil',   Icono: IconoPerfil },
]

const TODAS_ESTUDIANTE: ItemBarra[] = [
  { ...NAV_ESTUDIANTE[0], grupo: 'General' },
  { href: '/comunicados', label: 'Avisos', Icono: IconoDuda, grupo: 'General' },
  { ...NAV_ESTUDIANTE[1], grupo: 'Mi formación' },
  { ...NAV_ESTUDIANTE[2], grupo: 'Mi formación' },
  { ...NAV_ESTUDIANTE[3], grupo: 'Mi formación' },
  { ...NAV_ESTUDIANTE[4], grupo: 'Cuenta' },
]

const NAV_PROFESOR_BASE: ItemBarra[] = [
  { href: '/hoy',                label: 'Hoy',        Icono: IconoPanel, tambienEn: ['/comunicados'] },
  {
    href: '/unidades-docente',
    label: 'Mi módulo',
    Icono: IconoVideo,
    tambienEn: ['/notas-docente', '/dudas-docente', '/feedback-modulo-docente', '/temario-docente', '/notas', ...(PROTOTIPO_PRACTICAS_HABILITADO ? ['/practicas'] : [])],
  },
  { href: '/calendario-docente', label: 'Calendario', Icono: IconoCalendario },
  { href: '/crear-examen',       label: 'Exámenes',   Icono: IconoExamen },
  { href: '/perfil-docente',     label: 'Perfil',     Icono: IconoPerfil },
  { href: '/casos-docente',      label: 'Casos',      Icono: IconoProgreso },
]

const NAV_PROFESOR = CASOS_HABILITADO
  ? NAV_PROFESOR_BASE
  : NAV_PROFESOR_BASE.filter((i) => i.href !== '/casos-docente')

const TODAS_PROFESOR: ItemBarra[] = [
  { ...NAV_PROFESOR[0], grupo: 'General' },
  { href: '/comunicados', label: 'Comunicados', Icono: IconoDuda, grupo: 'General' },
  { ...NAV_PROFESOR[1], grupo: 'Docencia' },
  ...(PROTOTIPO_PRACTICAS_HABILITADO ? [{ href: '/practicas', label: 'Prácticas (prototipo)', Icono: IconoCalificar, grupo: 'Docencia' }] : []),
  { ...NAV_PROFESOR[2], grupo: 'Docencia' },
  { ...NAV_PROFESOR[3], grupo: 'Docencia' },
  { ...NAV_PROFESOR[4], grupo: 'Cuenta' },
]

function ComunicadosTourWrapper({ rol, children }: { rol: UserRole | null; children: React.ReactNode }) {
  const grupo = esAdmin(rol ?? undefined) ? rolDeTour(rol) : null
  const { pasos: pasosTour, incremental: tourIncremental, terminar: terminarTour } =
    useTour(grupo ? PASOS_POR_ROL[grupo] : SIN_PASOS_DE_TOUR, grupo !== null)

  return (
    <>
      {children}
      {pasosTour && <Tour pasos={pasosTour} incremental={tourIncremental} onTerminado={terminarTour} />}
    </>
  )
}

export default function ComunicadosLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const [verificando, setVerificando] = useState(true)
  const [rol, setRol] = useState<UserRole | null>(null)
  const [vistaRecorrido, setVistaRecorrido] = useState<'estudiante' | 'profesor' | null>(null)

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
      if (!rolActual || rolActual === 'vendedor' || rolActual === 'zr_coffee') {
        router.replace(rolActual ? (INICIO_POR_ROL[rolActual] ?? '/') : '/login')
        return
      }

      if (rolActual === 'estudiante') {
        const { data: est, error: errEst } = await supabase
          .from('students')
          .select('validated_at, payment_status')
          .eq('id', user.id)
          .maybeSingle()
        if (!vigente) return
        if (!errEst && (!est?.validated_at || est?.payment_status === 'no_solvente')) {
          router.replace('/')
          return
        }
      }

      if (esAdmin(rolActual)) {
        const cookie = leerVistaRecorridoCookie()
        if (cookie === 'estudiante' || cookie === 'profesor') {
          setVistaRecorrido(cookie)
        }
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

  // Resolver navegación activa respetando el rol real (o vista de recorrido si viene desde ella)
  let items: ItemBarra[] = NAV_ESTUDIANTE
  let todas: ItemBarra[] = TODAS_ESTUDIANTE

  if (esAdmin(rol ?? undefined)) {
    if (vistaRecorrido === 'estudiante') {
      items = NAV_ESTUDIANTE
      todas = TODAS_ESTUDIANTE
    } else if (vistaRecorrido === 'profesor' && (rol === 'direccion_academica' || rol === 'super_admin')) {
      items = NAV_PROFESOR
      todas = TODAS_PROFESOR
    } else if (rol === 'super_admin') {
      items = NAV_SUPER
      todas = TODAS_SUPER
    } else if (esDireccionAcademica(rol)) {
      items = NAV_DIRECCION
      todas = TODAS_DIRECCION
    } else {
      items = NAV
      todas = TODAS
    }
  } else if (rol === 'profesor') {
    items = NAV_PROFESOR
    todas = TODAS_PROFESOR
  }

  return (
    <ComunicadosTourWrapper rol={vistaRecorrido ? null : rol}>
      <Marco items={items} todasLasSecciones={todas} deslizable={false} imprimible={esAdmin(rol ?? undefined)}>
        {vistaRecorrido === 'estudiante' && <BannerSimulacion etiqueta="Estudiante" />}
        {vistaRecorrido === 'profesor' && <BannerSimulacion etiqueta="Profesor" />}
        {children}
      </Marco>
    </ComunicadosTourWrapper>
  )
}
