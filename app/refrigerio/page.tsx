'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
// El lector de QR pesa ~480 KB: se carga solo al abrir la cámara (rendimiento, 20-nov-2026).
import type { IScannerControls } from '@zxing/browser'
import { createClient } from '@/lib/supabase/client'
import { INICIO_POR_ROL } from '@/lib/auth-helpers'
import { IconoFlechaAtras } from '@/components/ui/Iconos'
import { TicketRefrigerio, type DatosTicketRefrigerio } from '@/components/refrigerio/TicketRefrigerio'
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
  const videoRef = useRef<HTMLVideoElement>(null)
  const controlsRef = useRef<IScannerControls | null>(null)
  const bloqueadoRef = useRef(false)
  const nombreRef = useRef('Miembro ZR')
  const rolRef = useRef<UserRole | null>(null)

  const [rutaInicio, setRutaInicio] = useState('/')
  const [rolActual, setRolActual] = useState<UserRole | null>(null)
  const [errorCamara, setErrorCamara] = useState<string | null>(null)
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

    async function procesar(qrText: string) {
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

      controlsRef.current?.stop()
      const nombreTicket = typeof data?.nombre === 'string' && data.nombre.trim()
        ? data.nombre
        : nombreRef.current
      const etiquetaRol = etiquetaTipoRefrigerio(data?.tipo, rolRef.current)

      setResultado({
        tipo: 'exito',
        ticket: construirDatosTicket(nombreTicket, etiquetaRol),
      })
    }

    async function iniciar() {
      try {
        const { BrowserQRCodeReader } = await import('@zxing/browser')
        const lector = new BrowserQRCodeReader()
        const dispositivos = await BrowserQRCodeReader.listVideoInputDevices()
        const trasera = dispositivos.find((d) => /back|trasera|rear|environment/i.test(d.label)) ?? dispositivos[0]

        const controles = await lector.decodeFromVideoDevice(
          trasera?.deviceId,
          videoRef.current!,
          (r) => {
            if (r && !cancelado && !bloqueadoRef.current) {
              bloqueadoRef.current = true
              void procesar(r.getText())
            }
          },
        )
        controlsRef.current = controles
      } catch {
        setErrorCamara('No se pudo acceder a la cámara. Revisa los permisos del navegador.')
      }
    }

    void cargarPerfil()
    void iniciar()
    return () => {
      cancelado = true
      controlsRef.current?.stop()
    }
  }, [router])

  const descripcion =
    rolActual === 'profesor'
      ? 'Escanea el código de la cantina para reclamar tu refrigerio. Disponible los días en que tienes clase asignada, una sola vez por día.'
      : rolActual && rolActual !== 'estudiante'
        ? 'Escanea el código de la cantina para reclamar tu refrigerio de personal. Disponible en el horario de refrigerio, una sola vez por día.'
        : 'Escanea el código que muestra la cantina para reclamar tu refrigerio. Solo funciona en el horario configurado, y una sola vez por sábado.'

  return (
    <div className="flex min-h-dvh flex-col bg-black">
      <div className="relative h-[70vh] w-full overflow-hidden bg-zr-bg">
        <div className="absolute left-3 top-[calc(0.75rem+env(safe-area-inset-top))] z-10">
          <button
            onClick={() => router.push(rutaInicio)}
            aria-label="Volver"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-black/50 text-white"
          >
            <IconoFlechaAtras size={20} />
          </button>
        </div>

        <video ref={videoRef} className="h-full w-full object-cover" muted playsInline />

        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="relative aspect-square w-[64%] max-w-[280px] rounded-2xl border-[3px] border-white/85">
            <div className="absolute inset-x-[8%] top-[18%] h-0.5 animate-pulse bg-[#5ee08a] shadow-[0_0_10px_#5ee08a]" />
          </div>
        </div>
        <p className="absolute bottom-4 left-0 right-0 px-4 text-center text-sm text-white/80">
          Apunta al código que muestra la cantina
        </p>

        {errorCamara && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/80 p-6 text-center">
            <p className="text-sm text-white">{errorCamara}</p>
          </div>
        )}

        {resultado?.tipo === 'error' && (
          <div className="absolute inset-x-0 bottom-0 flex flex-col items-center justify-center gap-1 bg-zr-error px-6 py-8 text-center">
            <p className="text-lg font-bold text-white">{resultado.mensaje}</p>
          </div>
        )}
      </div>

      {resultado?.tipo === 'exito' && (
        <TicketRefrigerio
          datos={resultado.ticket}
          onCerrar={() => router.push(rutaInicio)}
        />
      )}

      <div className="flex-1 bg-zr-bg px-5 py-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        <p className="text-sm leading-relaxed text-zr-text-muted">{descripcion}</p>
      </div>
    </div>
  )
}
