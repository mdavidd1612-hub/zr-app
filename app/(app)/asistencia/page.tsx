'use client'

import { useCallback, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { VisorEscanerQR } from '@/components/ui/VisorEscanerQR'

/**
 * Fase 0 (docs/15_FASE0_PLAN_ADMIN.md, ajuste): administración muestra el
 * QR universal, el ESTUDIANTE lo escanea y esta pantalla llama a la Edge
 * Function `checkin-session`, que es la única que decide si la asistencia
 * vale — nunca el cliente (regla 2 de AGENTS.md). Si vale, se vuelve al
 * inicio de una vez — el mensaje de éxito se muestra allá, no aquí.
 */

interface ResultadoError {
  mensaje: string
}

export default function MarcarAsistencia() {
  const router = useRouter()
  const bloqueadoRef = useRef(false)
  const [resultado, setResultado] = useState<ResultadoError | null>(null)

  const procesar = useCallback(async (qrText: string) => {
    if (bloqueadoRef.current) return
    bloqueadoRef.current = true

    const supabase = createClient()
    const { data, error } = await supabase.functions.invoke('checkin-session', { body: { qrText } })

    if (error) {
      const contexto = (error as { context?: Response }).context
      let mensaje = 'No se registró. Vuelve a escanear; si falla otra vez, pide que te registren a mano.'
      if (contexto) {
        try {
          const cuerpo = await contexto.json()
          mensaje = cuerpo.error?.message ?? mensaje
        } catch {
          // se queda con el mensaje genérico
        }
      }
      setResultado({ mensaje })
      setTimeout(() => {
        setResultado(null)
        bloqueadoRef.current = false
      }, 2500)
      return
    }

    // Asistencia registrada: no hay que quedarse viendo la cámara. Se
    // guarda el resultado para el inicio y se vuelve ahí de una vez.
    try {
      sessionStorage.setItem('zr_asistencia_ok', data?.duplicate ? 'duplicado' : 'ok')
    } catch {
      // sessionStorage puede fallar en modo privado; no es crítico.
    }
    router.push('/')
  }, [router])

  return (
    <VisorEscanerQR
      onDetectar={(qrText) => void procesar(qrText)}
      onVolver={() => router.push('/')}
      mensajeGuia="Apunta al código que muestra administración"
      descripcion="Escanea el código al llegar. Cada código se usa una sola vez."
      resultado={resultado ? { tipo: 'error', titulo: resultado.mensaje } : null}
    />
  )
}
