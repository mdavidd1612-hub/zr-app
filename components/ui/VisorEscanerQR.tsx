'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { IScannerControls } from '@zxing/browser'
import { IconoFlechaAtras } from '@/components/ui/Iconos'

export interface ResultadoVisorQR {
  tipo: 'exito' | 'duplicado' | 'error'
  titulo: string
  subtitulo?: string
}

interface VisorEscanerQRProps {
  /** Callback al detectar un texto QR válido. La pantalla decide si bloquea o procesa. */
  onDetectar: (qrText: string) => void
  /** Acción del botón volver en la esquina superior izquierda. */
  onVolver: () => void
  /** Etiqueta accesible para el botón volver. */
  ariaLabelVolver?: string
  /** Texto corto junto al botón volver (opcional, ej. "Salir"). */
  textoVolver?: string
  /** Mensaje de guía mostrado sobre la tarjeta inferior. */
  mensajeGuia?: string
  /** Descripción breve debajo de la guía (opcional). */
  descripcion?: string
  /** Mensaje de error si la cámara no puede abrirse. */
  mensajeErrorCamara?: string
  /** Resultado temporal mostrado como tarjeta flotante sobre el visor. */
  resultado?: ResultadoVisorQR | null
  /** Control opcional en la esquina superior derecha (ej. interruptor de modo). */
  accionDerecha?: ReactNode
  /** Contenido adicional en la tarjeta inferior (ej. métricas y buscador del profesor). */
  contenidoInferior?: ReactNode
  /** Si es false, detiene la cámara (ej. al mostrar ticket final). Por defecto true. */
  activo?: boolean
  /** Elementos extra en el overlay (ej. TicketRefrigerio o modal de cédula). */
  children?: ReactNode
}

/**
 * Visor de cámara full-bleed (`100dvh`) para lectura de códigos QR en móvil y escritorio.
 *
 * - Usa `decodeFromConstraints` con `facingMode: { ideal: 'environment' }` y
 *   resolución HD ideal (`1280x720`) para evitar que iOS/Android seleccionen
 *   lentes ultra-wide de baja resolución que obligan a pegar el código.
 * - Escanea el frame completo (sin recorte duro) para detectar a distancia natural;
 *   el marco central es puramente una referencia visual estética en Liquid Glass.
 */
export function VisorEscanerQR({
  onDetectar,
  onVolver,
  ariaLabelVolver = 'Volver',
  textoVolver,
  mensajeGuia,
  descripcion,
  mensajeErrorCamara = 'No se pudo acceder a la cámara. Revisa los permisos del navegador.',
  resultado,
  accionDerecha,
  contenidoInferior,
  activo = true,
  children,
}: VisorEscanerQRProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const controlsRef = useRef<IScannerControls | null>(null)
  const onDetectarRef = useRef(onDetectar)
  const [errorCamara, setErrorCamara] = useState<string | null>(null)

  useEffect(() => {
    onDetectarRef.current = onDetectar
  }, [onDetectar])

  useEffect(() => {
    if (!activo) {
      controlsRef.current?.stop()
      controlsRef.current = null
      return
    }

    let cancelado = false

    async function activarEnfoqueContinuo(video: HTMLVideoElement | null) {
      const stream = video?.srcObject as MediaStream | null
      const track = stream?.getVideoTracks()[0]
      if (!track) return
      try {
        const capabilities = track.getCapabilities?.() as MediaTrackCapabilities & {
          focusMode?: string[]
        }
        if (capabilities?.focusMode?.includes('continuous')) {
          await track.applyConstraints({
            advanced: [{ focusMode: 'continuous' } as MediaTrackConstraintSet],
          })
        }
      } catch {
        // No todos los navegadores soportan focusMode; se ignora sin afectar el escaneo.
      }
    }

    async function iniciar() {
      const videoEl = videoRef.current
      if (!videoEl) return
      setErrorCamara(null)

      try {
        const { BrowserQRCodeReader } = await import('@zxing/browser')
        const lector = new BrowserQRCodeReader(undefined, {
          delayBetweenScanAttempts: 160,
          delayBetweenScanSuccess: 1500,
        })

        const alLeer = (r: { getText: () => string } | undefined) => {
          if (r && !cancelado) {
            onDetectarRef.current(r.getText())
          }
        }

        let controles: IScannerControls
        try {
          controles = await lector.decodeFromConstraints(
            {
              audio: false,
              video: {
                facingMode: { ideal: 'environment' },
                width: { ideal: 1280 },
                height: { ideal: 720 },
              },
            },
            videoEl,
            alLeer,
          )
        } catch {
          // Fallback para dispositivos con restricciones más estrictas
          const dispositivos = await BrowserQRCodeReader.listVideoInputDevices()
          const trasera =
            dispositivos.find((d) => /back|trasera|rear|environment/i.test(d.label)) ??
            dispositivos[0]
          controles = await lector.decodeFromVideoDevice(trasera?.deviceId, videoEl, alLeer)
        }

        if (cancelado) {
          controles.stop()
          return
        }

        controlsRef.current = controles
        void activarEnfoqueContinuo(videoEl)
      } catch {
        if (!cancelado) {
          setErrorCamara(mensajeErrorCamara)
        }
      }
    }

    void iniciar()

    return () => {
      cancelado = true
      controlsRef.current?.stop()
      controlsRef.current = null
    }
  }, [activo, mensajeErrorCamara])

  const claseResultado =
    resultado?.tipo === 'exito'
      ? 'border-zr-success/45 bg-zr-success/85'
      : resultado?.tipo === 'duplicado'
        ? 'border-zr-warning/45 bg-zr-warning/90'
        : 'border-zr-error/45 bg-zr-error/90'

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-zr-navy">
      {/* Visor de cámara fluido a pantalla completa */}
      <video
        ref={videoRef}
        className="absolute inset-0 h-full w-full object-cover"
        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        muted
        playsInline
        autoPlay
      />

      {/* Viñeta sutil para legibilidad de controles sin tapar la cámara */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-zr-navy/65 via-transparent to-zr-navy/80" />

      {/* Barra superior flotante en Liquid Glass */}
      <div className="absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-3 px-4 pt-[calc(0.75rem+env(safe-area-inset-top))]">
        <button
          type="button"
          onClick={onVolver}
          aria-label={ariaLabelVolver}
          className={`glass-dark flex items-center justify-center rounded-full text-zr-text transition-transform active:scale-95 ${
            textoVolver ? 'h-12 gap-2 px-4 text-sm font-semibold' : 'h-12 w-12'
          }`}
        >
          <IconoFlechaAtras size={20} />
          {textoVolver && <span>{textoVolver}</span>}
        </button>

        {accionDerecha && <div className="flex items-center">{accionDerecha}</div>}
      </div>

      {/* Guía visual centrada (solo referencia estética, no recorta el área de lectura) */}
      {!errorCamara && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center px-6 pb-20">
          <div className="relative aspect-square w-[min(64vw,264px)] rounded-3xl border border-white/20 bg-white/[0.03] shadow-[0_0_40px_rgba(15,20,25,0.25)]">
            {/* Esquinas luminosas */}
            <span className="absolute -left-0.5 -top-0.5 h-8 w-8 rounded-tl-3xl border-l-[3px] border-t-[3px] border-zr-blue-light/90" />
            <span className="absolute -right-0.5 -top-0.5 h-8 w-8 rounded-tr-3xl border-r-[3px] border-t-[3px] border-zr-blue-light/90" />
            <span className="absolute -bottom-0.5 -left-0.5 h-8 w-8 rounded-bl-3xl border-b-[3px] border-l-[3px] border-zr-blue-light/90" />
            <span className="absolute -bottom-0.5 -right-0.5 h-8 w-8 rounded-br-3xl border-b-[3px] border-r-[3px] border-zr-blue-light/90" />

            {/* Línea de escaneo sutil */}
            <div className="absolute inset-x-5 top-1/2 h-0.5 -translate-y-1/2 animate-pulse rounded-full bg-zr-blue-light/80 shadow-[0_0_12px_rgba(152,186,227,0.85)]" />
          </div>
        </div>
      )}

      {/* Error de cámara */}
      {errorCamara && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-zr-navy/80 p-6 backdrop-blur-sm">
          <div className="glass-dark max-w-sm rounded-zr p-6 text-center">
            <p className="text-sm leading-relaxed text-zr-text">{errorCamara}</p>
          </div>
        </div>
      )}

      {/* Panel inferior flotante en Liquid Glass */}
      <div className="absolute inset-x-0 bottom-6 z-30 px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
        {resultado ? (
          <div
            className={`rounded-zr border px-5 py-5 text-center text-white shadow-2xl backdrop-blur-xl transition-all ${claseResultado}`}
          >
            <p className="text-lg font-bold leading-snug">{resultado.titulo}</p>
            {resultado.subtitulo && (
              <p className="mt-1 text-sm text-white/85">{resultado.subtitulo}</p>
            )}
          </div>
        ) : (
          (mensajeGuia || descripcion || contenidoInferior) && (
            <div className="glass-dark rounded-zr px-4 py-4">
              {mensajeGuia && (
                <p className="text-center text-sm font-semibold text-zr-text">{mensajeGuia}</p>
              )}
              {descripcion && (
                <p className="mt-1 text-center text-xs leading-relaxed text-zr-text-muted">
                  {descripcion}
                </p>
              )}
              {contenidoInferior}
            </div>
          )
        )}
      </div>

      {children}
    </div>
  )
}
