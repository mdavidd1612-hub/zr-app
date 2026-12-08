'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { IconoCerrar } from '@/components/ui/Iconos'

/**
 * Pasos de zoom compartidos entre PDF, imágenes y documentos Word.
 * Permiten acercar diagramas y presentaciones técnicas hasta 300 % con
 * fluidez tanto por botones como por pellizco (2 dedos) o doble toque.
 */
export const ZOOM_MIN = 1
export const ZOOM_MAX = 3
const PASOS_ZOOM = [1, 1.25, 1.5, 2, 2.5, 3]

export function siguienteZoom(actual: number, direccion: 1 | -1): number {
  if (direccion === 1) {
    const sig = PASOS_ZOOM.find((p) => p > actual + 0.02)
    return sig ?? ZOOM_MAX
  }
  const prev = [...PASOS_ZOOM].reverse().find((p) => p < actual - 0.02)
  return prev ?? ZOOM_MIN
}

/**
 * Barra compacta estilo Liquid Glass para zoom y ampliación (pantalla completa).
 * Se comparte entre PDF, imágenes y Word para ofrecer una experiencia uniforme.
 */
export function BarraZoomVisor({
  zoom,
  onCambiarZoom,
  ampliado,
  onAlternarAmpliado,
  etiquetaIzquierda,
}: {
  zoom: number
  onCambiarZoom: (nuevo: number) => void
  ampliado: boolean
  onAlternarAmpliado: () => void
  etiquetaIzquierda?: string
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/15 bg-zr-surface/85 px-2.5 py-1.5 shadow-sm backdrop-blur-md">
      <span className="min-w-0 truncate pl-1 text-xs font-semibold tabular-nums text-zr-text-muted">
        {etiquetaIzquierda ?? 'Zoom'}
      </span>
      <div className="ml-auto flex items-center gap-1">
        <button
          type="button"
          onClick={() => onCambiarZoom(siguienteZoom(zoom, -1))}
          disabled={zoom <= ZOOM_MIN + 0.01}
          aria-label="Alejar"
          className="flex h-11 w-11 items-center justify-center rounded-lg border border-zr-border bg-zr-bg/70 text-lg font-bold text-zr-text transition-colors hover:border-zr-blue/50 disabled:opacity-35"
        >
          −
        </button>
        <button
          type="button"
          onClick={() => onCambiarZoom(1)}
          aria-label="Restablecer zoom al 100 por ciento"
          title="Toca para volver al 100 %"
          className="flex h-11 min-w-12 items-center justify-center rounded-lg px-1.5 text-xs font-bold tabular-nums text-zr-text transition-colors hover:bg-zr-bg/60 sm:min-w-14 sm:px-2"
        >
          {Math.round(zoom * 100)}%
        </button>
        <button
          type="button"
          onClick={() => onCambiarZoom(siguienteZoom(zoom, 1))}
          disabled={zoom >= ZOOM_MAX - 0.01}
          aria-label="Acercar"
          className="flex h-11 w-11 items-center justify-center rounded-lg border border-zr-border bg-zr-bg/70 text-lg font-bold text-zr-text transition-colors hover:border-zr-blue/50 disabled:opacity-35"
        >
          +
        </button>
        <button
          type="button"
          onClick={onAlternarAmpliado}
          aria-label={ampliado ? 'Cerrar vista ampliada' : 'Ver en grande'}
          className="ml-0.5 inline-flex h-11 items-center gap-1.5 rounded-lg bg-zr-blue px-3 text-xs font-bold text-white transition-colors hover:bg-zr-blue-deep sm:ml-1 sm:px-3.5"
        >
          {ampliado ? (
            <>
              <IconoCerrar size={14} />
              Cerrar
            </>
          ) : (
            'Ampliar'
          )}
        </button>
      </div>
    </div>
  )
}

/**
 * Habilita pellizco con 2 dedos y doble toque SOLO dentro del contenedor del
 * visor, sin reactivar el zoom accidental de página completa (`userScalable: false`).
 */
export function useGestosZoom(
  refContenedor: React.RefObject<HTMLDivElement | null>,
  zoom: number,
  setZoom: (z: number) => void,
  claveNodo?: unknown,
) {
  const zoomRef = useRef(zoom)
  const ultimoToqueRef = useRef(0)
  useEffect(() => { zoomRef.current = zoom }, [zoom])

  useEffect(() => {
    const el = refContenedor.current
    if (!el) return

    let distInicial = 0
    let zoomInicial = 1

    function distancia(t: TouchList): number {
      const dx = t[0].clientX - t[1].clientX
      const dy = t[0].clientY - t[1].clientY
      return Math.hypot(dx, dy)
    }

    function onTouchStart(e: TouchEvent) {
      if (e.touches.length === 2) {
        distInicial = distancia(e.touches)
        zoomInicial = zoomRef.current
      } else if (e.touches.length === 1) {
        const ahora = Date.now()
        if (ahora - ultimoToqueRef.current < 280) {
          ultimoToqueRef.current = 0
          setZoom(zoomRef.current > 1.25 ? 1 : 2)
        } else {
          ultimoToqueRef.current = ahora
        }
      }
    }

    function onTouchMove(e: TouchEvent) {
      if (e.touches.length !== 2 || distInicial <= 0) return
      e.preventDefault()
      const factor = distancia(e.touches) / distInicial
      const nuevo = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, Number((zoomInicial * factor).toFixed(2))))
      setZoom(nuevo)
    }

    function onTouchEnd(e: TouchEvent) {
      if (e.touches.length < 2) distInicial = 0
    }

    el.addEventListener('touchstart', onTouchStart, { passive: true })
    el.addEventListener('touchmove', onTouchMove, { passive: false })
    el.addEventListener('touchend', onTouchEnd, { passive: true })
    el.addEventListener('touchcancel', onTouchEnd, { passive: true })
    return () => {
      el.removeEventListener('touchstart', onTouchStart)
      el.removeEventListener('touchmove', onTouchMove)
      el.removeEventListener('touchend', onTouchEnd)
      el.removeEventListener('touchcancel', onTouchEnd)
    }
  }, [refContenedor, setZoom, claveNodo])
}

/** Envoltura de pantalla completa interna con safe-area, Escape y marca de agua. */
export function ModalVisorAmpliado({
  abierto,
  onCerrar,
  barra,
  children,
}: {
  abierto: boolean
  onCerrar: () => void
  barra: React.ReactNode
  children: React.ReactNode
}) {
  useEffect(() => {
    if (!abierto) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onCerrar() }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [abierto, onCerrar])

  if (!abierto) return null
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Vista ampliada del material"
      className="fixed inset-0 z-[85] flex flex-col bg-zr-bg px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-[calc(0.75rem+env(safe-area-inset-top))] select-none"
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="mb-2 shrink-0">{barra}</div>
      <div className="relative min-h-0 flex-1 overflow-hidden rounded-xl">
        {children}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/logo-zr-mecademy.png"
          alt=""
          draggable={false}
          className="pointer-events-none absolute right-3 top-3 z-20 w-16 opacity-35 sm:w-24"
        />
      </div>
    </div>
  )
}

type PdfDocTipo = Awaited<ReturnType<(typeof import('pdfjs-dist'))['getDocument']>['promise']>
type PdfRenderTask = { promise: Promise<void>; cancel: () => void }

// Límites seguros de memoria GPU por canvas: iOS WebKit mata la pestaña
// ("Ocurrió un problema varias veces") si los canvases acumulados superan
// ~256–384 MB (caso real reportado con Manual OEM de 14.3 MB en iPhone).
const MAX_PIXELES_CANVAS_MOVIL = 4_500_000
const MAX_PIXELES_CANVAS_PC = 10_000_000

function PaginaPdf({
  doc,
  numero,
  anchoBase,
  zoomRender,
  aspectoInicial,
  rootScroll,
}: {
  doc: PdfDocTipo
  numero: number
  anchoBase: number
  zoomRender: number
  aspectoInicial: number
  rootScroll: HTMLDivElement | null
}) {
  const contRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const tareaActivaRef = useRef<PdfRenderTask | null>(null)
  // Las primeras 2 páginas arrancan visibles para pintura instantánea; el
  // observador sigue activo siempre para liberar canvases que salen de pantalla.
  const [visible, setVisible] = useState(numero <= 2)
  const [pintada, setPintada] = useState(false)
  const [aspecto, setAspecto] = useState(aspectoInicial)

  // Virtualización real de memoria: mantener el IntersectionObserver activo
  // (sin disconnect) para reciclar el canvas cuando la página sale lejos del
  // viewport y evitar crashes OOM en iPhone con manuales OEM de 100+ páginas.
  useEffect(() => {
    const nodo = contRef.current
    if (!nodo || typeof IntersectionObserver === 'undefined') {
      setVisible(true)
      return
    }
    const obs = new IntersectionObserver(
      (entradas) => {
        const intersecta = entradas.some((e) => e.isIntersecting)
        setVisible(intersecta)
        if (!intersecta) setPintada(false)
      },
      { root: rootScroll, rootMargin: '900px 0px' },
    )
    obs.observe(nodo)
    return () => obs.disconnect()
  }, [rootScroll])

  // Liberar backing store del canvas al desmontar.
  useEffect(() => {
    const canvas = canvasRef.current
    return () => {
      if (canvas) {
        canvas.width = 0
        canvas.height = 0
      }
    }
  }, [])

  useEffect(() => {
    if (!visible) {
      const canvas = canvasRef.current
      if (canvas && (canvas.width !== 0 || canvas.height !== 0)) {
        canvas.width = 0
        canvas.height = 0
      }
      return
    }
    if (anchoBase <= 0) return
    let cancelado = false
    let tarea: PdfRenderTask | null = null

    async function dibujar() {
      // Si había un render anterior cancelándose sobre este mismo canvas,
      // esperamos a que suelte el canvas antes de iniciar el nuevo.
      const previa = tareaActivaRef.current
      if (previa) {
        try { previa.cancel() } catch { /* ya finalizó */ }
        await previa.promise.catch(() => {})
      }
      if (cancelado) return

      const pagina = await doc.getPage(numero)
      if (cancelado) return
      const base = pagina.getViewport({ scale: 1 })
      if (base.width > 0 && base.height > 0) {
        setAspecto(base.width / base.height)
      }
      const canvas = canvasRef.current
      if (!canvas) return

      const esMovil = window.innerWidth < 768
      const dpr = Math.min(window.devicePixelRatio || 1, esMovil ? 2 : 2.5)
      const maxPixeles = esMovil ? MAX_PIXELES_CANVAS_MOVIL : MAX_PIXELES_CANVAS_PC
      const anchoObjetivo = Math.min(anchoBase, 1400) * zoomRender
      let escala = Math.min(4, Math.max(1.25, (anchoObjetivo * dpr) / base.width))
      let viewport = pagina.getViewport({ scale: escala })
      const pixeles = viewport.width * viewport.height
      if (pixeles > maxPixeles) {
        escala = escala * Math.sqrt(maxPixeles / pixeles)
        viewport = pagina.getViewport({ scale: escala })
      }

      canvas.width = Math.max(1, Math.floor(viewport.width))
      canvas.height = Math.max(1, Math.floor(viewport.height))
      const ctx = canvas.getContext('2d')
      if (!ctx) return

      tarea = pagina.render({ canvasContext: ctx, viewport, canvas }) as unknown as PdfRenderTask
      tareaActivaRef.current = tarea
      try {
        await tarea.promise
        if (!cancelado) setPintada(true)
      } catch (err) {
        const nombre = (err as { name?: string } | null)?.name
        if (nombre !== 'RenderingCancelledException' && !cancelado) {
          // Falla puntual de una página no tumba el resto del documento.
        }
      } finally {
        if (tareaActivaRef.current === tarea) tareaActivaRef.current = null
        if (!cancelado) pagina.cleanup()
      }
    }

    void dibujar()
    return () => {
      cancelado = true
      try { tarea?.cancel() } catch { /* ya finalizó */ }
    }
  }, [doc, numero, visible, anchoBase, zoomRender])

  return (
    <div
      ref={contRef}
      style={{ aspectRatio: `${aspecto}` }}
      className="relative w-full overflow-hidden rounded-lg bg-zr-bg/70 shadow"
    >
      {!pintada && <div className="zr-skel absolute inset-0" />}
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  )
}

/**
 * Visor PDF progresivo con worker local (`/pdf.worker.min.mjs`), zoom nítido
 * hasta 300 % (botones, doble toque y pellizco 2 dedos) y vista ampliada
 * (pantalla completa interna). Funciona igual online y sin conexión.
 */
export function VisorPdf({
  url,
  onAvanceScroll,
  onError,
}: {
  url: string
  onAvanceScroll: (el: HTMLDivElement, paginaActual: number, totalPaginas: number) => void
  onError: (mensaje: string) => void
}) {
  const [doc, setDoc] = useState<PdfDocTipo | null>(null)
  const [numPaginas, setNumPaginas] = useState(0)
  const [paginaActual, setPaginaActual] = useState(1)
  const [aspectoInicial, setAspectoInicial] = useState(16 / 9)
  const [zoom, setZoom] = useState(1)
  const [zoomRender, setZoomRender] = useState(1)
  const [ampliado, setAmpliado] = useState(false)
  const [anchoBase, setAnchoBase] = useState(0)
  const [scrollNode, setScrollNode] = useState<HTMLDivElement | null>(null)

  const scrollRef = useRef<HTMLDivElement | null>(null)
  const ratioScrollRef = useRef(0)
  const asignarScrollRef = useCallback((el: HTMLDivElement | null) => {
    scrollRef.current = el
    setScrollNode(el)
  }, [])

  // Debounce suave para re-renderizar canvases nítidos tras cambiar el zoom
  // mientras CSS escala de forma fluida en tiempo real.
  useEffect(() => {
    const t = setTimeout(() => setZoomRender(zoom), 150)
    return () => clearTimeout(t)
  }, [zoom])

  // Cargar documento PDF con el worker local (sin CDN externo -> rápido y 100 % offline).
  useEffect(() => {
    let cancelado = false
    let loadingTask: { promise: Promise<PdfDocTipo>; destroy: () => Promise<void> } | null = null

    async function cargar() {
      // Al cambiar de archivo se limpia el estado anterior antes de cargar.
      ratioScrollRef.current = 0
      setDoc(null)
      setNumPaginas(0)
      setPaginaActual(1)
      const pdfjsLib = await import('pdfjs-dist')
      pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs'

      const esBlob = url.startsWith('blob:')
      loadingTask = pdfjsLib.getDocument({
        url,
        // En URLs remotas (ej. manuales OEM de 14+ MB), evita descargar todo el
        // archivo en RAM de golpe y solicita rangos HTTP bajo demanda.
        disableAutoFetch: !esBlob,
        disableStream: false,
      }) as unknown as { promise: Promise<PdfDocTipo>; destroy: () => Promise<void> }

      const cargado = await loadingTask.promise
      if (cancelado) {
        void loadingTask.destroy()
        return
      }
      try {
        const p1 = await cargado.getPage(1)
        const vp = p1.getViewport({ scale: 1 })
        if (!cancelado && vp.width > 0 && vp.height > 0) {
          setAspectoInicial(vp.width / vp.height)
        }
        p1.cleanup()
      } catch {
        // Si falla la página 1, conserva relación por defecto.
      }
      if (cancelado) return
      setNumPaginas(cargado.numPages)
      setDoc(cargado)
    }

    cargar().catch(() => {
      if (!cancelado) onError('No se pudo mostrar el PDF. Intenta de nuevo.')
    })

    return () => {
      cancelado = true
      if (loadingTask) void loadingTask.destroy().catch(() => {})
    }
  }, [url, onError])

  // Medir el ancho real del contenedor (normal o ampliado) para calcular nitidez.
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const actualizar = () => {
      const ancho = el.clientWidth - 16
      if (ancho > 0) setAnchoBase(ancho)
    }
    actualizar()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(actualizar)
    ro.observe(el)
    return () => ro.disconnect()
  }, [ampliado, numPaginas])

  // Documento corto que cabe entero en pantalla: se mide al terminar de montar.
  useEffect(() => {
    if (numPaginas === 0) return
    const t = setTimeout(() => {
      if (scrollRef.current) onAvanceScroll(scrollRef.current, 1, numPaginas)
    }, 1800)
    return () => clearTimeout(t)
  }, [numPaginas, ampliado, onAvanceScroll])

  // Conservar la página/posición de lectura al abrir o cerrar la vista ampliada.
  useEffect(() => {
    const ratio = ratioScrollRef.current
    if (ratio <= 0) return
    const id = requestAnimationFrame(() => {
      const el = scrollRef.current
      if (!el) return
      const maxScroll = el.scrollHeight - el.clientHeight
      if (maxScroll > 0) el.scrollTop = Math.round(ratio * maxScroll)
    })
    return () => cancelAnimationFrame(id)
  }, [ampliado])

  useGestosZoom(scrollRef, zoom, setZoom, scrollNode)

  const alDesplazar = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    if (numPaginas === 0) return
    const el = e.currentTarget
    const maxScroll = el.scrollHeight - el.clientHeight
    ratioScrollRef.current = maxScroll > 0 ? el.scrollTop / maxScroll : 0
    const fraccion = el.scrollHeight <= el.clientHeight + 4
      ? 1
      : (el.scrollTop + el.clientHeight) / el.scrollHeight
    const pag = Math.min(numPaginas, Math.max(1, Math.ceil(fraccion * numPaginas)))
    setPaginaActual(pag)
    onAvanceScroll(el, pag, numPaginas)
  }, [numPaginas, onAvanceScroll])

  const barra = (
    <BarraZoomVisor
      zoom={zoom}
      onCambiarZoom={setZoom}
      ampliado={ampliado}
      onAlternarAmpliado={() => setAmpliado((v) => !v)}
      etiquetaIzquierda={numPaginas > 0 ? `Pág. ${paginaActual} / ${numPaginas}` : 'Cargando PDF…'}
    />
  )

  const contenidoPaginas = (alturaClase: string) => (
    <div
      ref={asignarScrollRef}
      onScroll={alDesplazar}
      className={`zr-scroll ${alturaClase} overflow-auto rounded-xl bg-zr-surface p-2`}
    >
      {!doc || numPaginas === 0 ? (
        <div className="zr-skel h-64 w-full rounded-xl" />
      ) : (
        <div style={{ width: `${zoom * 100}%` }} className="mx-auto space-y-3">
          {Array.from({ length: numPaginas }, (_, i) => i + 1).map((n) => (
            <PaginaPdf
              key={n}
              doc={doc}
              numero={n}
              anchoBase={anchoBase || 360}
              zoomRender={zoomRender}
              aspectoInicial={aspectoInicial}
              rootScroll={scrollNode}
            />
          ))}
        </div>
      )}
    </div>
  )

  return (
    <div className="space-y-2">
      {!ampliado && barra}
      {!ampliado && contenidoPaginas('max-h-[75vh]')}
      <ModalVisorAmpliado abierto={ampliado} onCerrar={() => setAmpliado(false)} barra={barra}>
        {contenidoPaginas('h-full')}
      </ModalVisorAmpliado>
    </div>
  )
}
