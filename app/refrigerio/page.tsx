'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { INICIO_POR_ROL } from '@/lib/auth-helpers'
import { TicketRefrigerio, type DatosTicketRefrigerio } from '@/components/refrigerio/TicketRefrigerio'
import { VisorEscanerQR } from '@/components/ui/VisorEscanerQR'
import type { UserRole } from '@/lib/types'

/**
 * `/refrigerio` -- ruta compartida para todos los perfiles activos
 * (estudiantes, profesores con clase hoy y equipo de la academia).
 *
 * La cantina (ZR Coffee) muestra el QR estático (`ZRSNACK|CANTINA-ZR`), y cada
 * persona lo escanea con su propia cámara. La Edge Function `claim-snack-checkin`
 * es la única autoridad que decide si aplica (regla 2 de CLAUDE.md).
 */

interface ResultadoOk { tipo: 'exito'; ticket: DatosTicketRefrigerio }
interface ResultadoError { tipo: 'error'; mensaje: string }

function etiquetaTipoRefrigerio(tipo: unknown, rol: UserRole | null): string {
  if (tipo === 'personal') return 'Personal de la academia'
  if (tipo === 'profesor' || rol === 'profesor') return 'Profesor'
  if (rol && rol !== 'estudiante') return 'Personal de la academia'
  return 'Estudiante'
}

function construirDatosTicket(
  nombrePersona: string,
  etiquetaRol: string,
): DatosTicketRefrigerio {
  const ahora = new Date()
  const zona = 'America/Caracas'

  const hora = ahora.toLocaleTimeString('es-VE', {
    timeZone: zona,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })
  const fecha = ahora.toLocaleDateString('es-VE', {
    timeZone: zona,
    day: '2-digit',
    month: 'short',
  })

  const partes = new Intl.DateTimeFormat('en-GB', {
    timeZone: zona,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(ahora)

  const obtener = (tipo: Intl.DateTimeFormatPartTypes) =>
    partes.find((p) => p.type === tipo)?.value ?? '00'

  const codigo = `ZRC-${obtener('year')}${obtener('month')}${obtener('day')}-${obtener('hour')}${obtener('minute')}`

  return {
    estudiante: nombrePersona.trim() || 'Miembro ZR',
    etiquetaRol,
    hora,
    fecha,
    codigo,
  }
}

export default function ReclamarRefrigerio() {
  const router = useRouter()
  const bloqueadoRef = useRef(false)
  const nombreRef = useRef('Miembro ZR')
  const rolRef = useRef<UserRole | null>(null)

  const [rutaInicio, setRutaInicio] = useState('/')
  const [rolActual, setRolActual] = useState<UserRole | null>(null)
  const [resultado, setResultado] = useState<ResultadoOk | ResultadoError | null>(null)

  useEffect(() => {
    let cancelado = false

    async function cargarPerfil() {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user || cancelado) return
      const { data: perfil } = await supabase
        .from('profiles')
        .select('full_name, role')
        .eq('id', user.id)
        .maybeSingle()
      if (!cancelado && perfil) {
        if (perfil.full_name) nombreRef.current = perfil.full_name
        const rol = (perfil.role as UserRole | undefined) ?? 'estudiante'
        rolRef.current = rol
        setRolActual(rol)
        setRutaInicio(INICIO_POR_ROL[rol] ?? '/')
      }
    }

    void cargarPerfil()
    return () => {
      cancelado = true
    }
  }, [])

  const procesar = useCallback(async (qrText: string) => {
    if (bloqueadoRef.current) return
    bloqueadoRef.current = true

    const supabase = createClient()
    const { data, error } = await supabase.functions.invoke('claim-snack-checkin', { body: { qrText } })

    if (error || !data?.ok) {
      const contexto = (error as { context?: Response } | undefined)?.context
      let mensaje = 'No se registró. Vuelve a escanear; si falla otra vez, pide que te registren a mano.'
      if (contexto) {
        try {
          const cuerpo = await contexto.json()
          mensaje = cuerpo.error?.message ?? mensaje
        } catch {
          // se queda con el mensaje genérico
        }
      }
      setResultado({ tipo: 'error', mensaje })
      setTimeout(() => {
        setResultado(null)
        bloqueadoRef.current = false
      }, 2500)
      return
    }

    const nombreTicket = typeof data?.nombre === 'string' && data.nombre.trim()
      ? data.nombre
      : nombreRef.current
    const etiquetaRol = etiquetaTipoRefrigerio(data?.tipo, rolRef.current)

    setResultado({
      tipo: 'exito',
      ticket: construirDatosTicket(nombreTicket, etiquetaRol),
    })
  }, [])

  const descripcion =
    rolActual === 'profesor'
      ? 'Disponible los días en que tienes clase asignada, una sola vez por día.'
      : rolActual && rolActual !== 'estudiante'
        ? 'Disponible en el horario de refrigerio, una sola vez por día.'
        : 'Solo funciona en el horario configurado, una sola vez por sábado.'

  return (
    <VisorEscanerQR
      activo={resultado?.tipo !== 'exito'}
      onDetectar={(qrText) => void procesar(qrText)}
      onVolver={() => router.push(rutaInicio)}
      mensajeGuia="Apunta al código que muestra la cantina"
      descripcion={descripcion}
      resultado={
        resultado?.tipo === 'error'
          ? { tipo: 'error', titulo: resultado.mensaje }
          : null
      }
    >
      {resultado?.tipo === 'exito' && (
        <TicketRefrigerio
          datos={resultado.ticket}
          onCerrar={() => router.push(rutaInicio)}
        />
      )}
    </VisorEscanerQR>
  )
}
