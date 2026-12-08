'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import type { TipoMaterial } from '@/lib/material'
import { urlDelVisor, visorDe, embedDeEnlace, enlaceWebValido, esImagenDirecta, esGoogleFotos } from '@/lib/material'
import { obtenerPdfPresentacion, obtenerUrlFirmada } from '@/lib/material-cache'
import { BarraZoomVisor, ModalVisorAmpliado, VisorPdf, useGestosZoom } from '@/components/ui/VisorPdf'
import { IconoDocumento, IconoCheck } from '@/components/ui/Iconos'

/**
 * Visor incrustado DENTRO de la pantalla, sin iframe a un sitio externo.
 *
 * - PDF (y PowerPoint convertido a PDF): renderizado progresivo con pdfjs-dist
 *   usando el worker local (`/pdf.worker.min.mjs`), zoom nítido hasta 300 %
 *   (botones, doble toque y pellizco 2 dedos) y vista ampliada interna.
 * - Imágenes y Word (.docx): misma experiencia de zoom y vista ampliada.
 * - Video y audio: reproductores nativos con seguimiento real por segmentos.
 * - Enlaces YouTube/Drive: embed controlado con opción de pantalla completa.
 * - Mide el progreso real para Aula Virtual (`spec/07_AULA_VIRTUAL.md` §6.1) y
 *   lo guarda en `material_progress` cada ~15 s y al desmontar.
 */

interface Props {
  contentItemId: string
  tipo: TipoMaterial
  /** Vacío para tipo='enlace' (video de YouTube/Drive) -- no hay archivo que firmar. */
  storagePath: string
  /** Solo para tipo='enlace': el link que pegó el profesor. */
  externalUrl?: string | null
  bucket?: string
  /**
   * false para visores que no son "material del estudiante" -- p. ej. el
   * profesor viendo la entrega de una tarea o su propia vista previa, o el
   * modo sin conexión: nunca escribe en `material_progress`. Default true.
   */
  registrarProgreso?: boolean
  /** Archivo ya descargado en el teléfono (`lib/offline-unidades.ts`): se usa en vez de pedirlo a Storage. */
  archivoLocal?: Blob
}

interface PropsBase extends Props {
  /** Avance real (0-100) y si ya cumplió lo que se le exige a ese tipo de material. */
  onMedido?: (real: number, cumplido: boolean) => void
  /** Ya lo había completado antes: no hace falta volver a medir. */
  yaCompleto?: boolean
  /** PDF ya firmado (presentación convertida): se usa en vez de pedir la ruta a Storage. */
  urlFirmada?: string
}

const SEGUNDOS_IMAGEN = 30
const SEGUNDOS_CONFIRMAR = 30

/**
 * Para lo que no se puede medir desde la app (video de Google Drive, un enlace
 * a una página, una presentación sin conversor): exige quedarse al menos 30 s
 * con la pantalla visible y confirmar a mano.
 */
function ConfirmacionManual({ onTick, onConfirmar }: { onTick: (seg: number) => void; onConfirmar: () => void }) {
  const [seg, setSeg] = useState(0)
  useEffect(() => {
    const id = setInterval(() => {
      if (document.hidden) return
      setSeg((v) => Math.min(SEGUNDOS_CONFIRMAR, v + 1))
    }, 1000)
    return () => clearInterval(id)
  }, [])
  useEffect(() => { onTick(seg) }, [seg, onTick])
  const listo = seg >= SEGUNDOS_CONFIRMAR
  return (
    <div className="space-y-2 rounded-xl border border-zr-border bg-zr-surface/60 p-4 text-center">
      <p className="text-sm text-zr-text-muted">
        Esto no se puede medir solo. Cuando termines de verlo completo, confírmalo aquí.
      </p>
      <button
        type="button"
        disabled={!listo}
        onClick={onConfirmar}
        className="min-h-12 w-full rounded-lg bg-zr-blue px-6 text-sm font-bold text-white disabled:opacity-40"
      >
        {listo ? 'Ya lo vi completo' : `Disponible en ${SEGUNDOS_CONFIRMAR - seg} s`}
      </button>
    </div>
  )
}

/** Solo .docx (Open XML) -- mammoth no sabe leer el .doc binario viejo. */
function esDocx(storagePath: string): boolean {
  return storagePath.toLowerCase().endsWith('.docx')
}

/** Visor reutilizable de imagen con zoom, gestos y pantalla completa interna. */
function VisorImagen({
  src,
  alt = '',
  referrerPolicy,
  onLoad,
  onError,
}: {
  src: string
  alt?: string
  referrerPolicy?: React.HTMLAttributeReferrerPolicy
  onLoad?: () => void
  onError?: () => void
}) {
  const [zoom, setZoom] = useState(1)
  const [ampliado, setAmpliado] = useState(false)
  const contRef = useRef<HTMLDivElement>(null)
  useGestosZoom(contRef, zoom, setZoom, ampliado)

  const barra = (
    <BarraZoomVisor
      zoom={zoom}
      onCambiarZoom={setZoom}
      ampliado={ampliado}
      onAlternarAmpliado={() => setAmpliado((v) => !v)}
      etiquetaIzquierda="Imagen"
    />
  )

  const renderImg = (alturaClase: string) => (
    <div ref={contRef} className={`zr-scroll ${alturaClase} overflow-auto rounded-xl bg-zr-surface p-2`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        referrerPolicy={referrerPolicy}
        style={{ width: `${zoom * 100}%`, maxWidth: 'none' }}
        className="mx-auto block rounded-lg object-contain"
        onLoad={onLoad}
        onError={onError}
      />
    </div>
  )

  return (
    <div className="space-y-2">
      {!ampliado && barra}
      {!ampliado && renderImg('max-h-[75vh]')}
      <ModalVisorAmpliado abierto={ampliado} onCerrar={() => setAmpliado(false)} barra={barra}>
        {renderImg('h-full')}
      </ModalVisorAmpliado>
    </div>
  )
}

/** Imagen que viene de un link (foto directa o Google Fotos), mostrada dentro de la app. */
function ImagenDeEnlace({ url, alCargar }: { url: string; alCargar: () => void }) {
  const [src, setSrc] = useState<string | null>(esImagenDirecta(url) ? url : null)
  const [fallo, setFallo] = useState(false)

  useEffect(() => {
    if (esImagenDirecta(url)) return
    let vigente = true
    fetch(`/api/enlace-imagen?url=${encodeURIComponent(url)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: { src?: string }) => { if (vigente) { if (d.src) setSrc(d.src); else setFallo(true) } })
      .catch(() => { if (vigente) setFallo(true) })
    return () => { vigente = false }
  }, [url])

  if (fallo) {
    return (
      <div className="zr-card flex flex-col items-center gap-3 p-8 text-center">
        <IconoDocumento size={28} className="text-zr-text-muted" />
        <p className="text-sm text-zr-text-muted">No se pudo mostrar la foto dentro de la app (revisa que el álbum o la foto esté compartida con enlace).</p>
        <a href={url} target="_blank" rel="noopener noreferrer" className="rounded-full bg-zr-blue px-5 py-3 text-sm font-bold text-white">
          Abrir enlace
        </a>
      </div>
    )
  }
  if (!src) return <div className="zr-skel h-64 w-full rounded-xl" />
  return (
    <VisorImagen
      src={src}
      alt="Imagen del material"
      referrerPolicy="no-referrer"
      onLoad={alCargar}
      onError={() => setFallo(true)}
    />
  )
}

function VisorBase({ contentItemId, tipo, storagePath, externalUrl, bucket = 'contenido', registrarProgreso = true, onMedido, yaCompleto = false, urlFirmada, archivoLocal }: PropsBase) {
  const [url, setUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [reintento, setReintento] = useState(0)
  const percentRef = useRef(0)
  const userIdRef = useRef<string | null>(null)
  const marcoEnlaceRef = useRef<HTMLDivElement>(null)
  const [marcoVertical, setMarcoVertical] = useState(true)
  const ultimaPercentGuardada = useRef(-1)
  const videoRef = useRef<HTMLVideoElement>(null)
  const [htmlWord, setHtmlWord] = useState<string | null>(null)
  const [zoomWord, setZoomWord] = useState(1)
  const [wordAmpliado, setWordAmpliado] = useState(false)
  const maxFraccionWord = useRef(0)
  const maxFraccionPdf = useRef(0)
  const wordRef = useRef<HTMLDivElement>(null)
  const [imagenLista, setImagenLista] = useState(false)
  const [enlaceAbierto, setEnlaceAbierto] = useState(false)
  const iframeYtRef = useRef<HTMLIFrameElement>(null)
  const segundosYt = useRef<Set<number>>(new Set())
  const duracionYt = useRef(0)

  // Resolver el userId una sola vez cuando hay que registrar progreso (evita
  // pedir auth.getUser() por red cada 15 s).
  useEffect(() => {
    if (!registrarProgreso) return
    let vigente = true
    createClient().auth.getSession().then(({ data: { session } }) => {
      if (vigente) userIdRef.current = session?.user?.id ?? null
    }).catch(() => {})
    return () => { vigente = false }
  }, [registrarProgreso])

  async function guardarProgreso(percent: number) {
    if (!registrarProgreso || !contentItemId) return
    percentRef.current = percent
    if (Math.abs(percent - ultimaPercentGuardada.current) < 2) return
    const userId = userIdRef.current
    if (!userId) return
    ultimaPercentGuardada.current = percent
    try {
      await createClient().from('material_progress').upsert(
        { student_id: userId, content_item_id: contentItemId, percent },
        { onConflict: 'student_id,content_item_id' },
      )
    } catch {
      // Si falla por un corte de red, se reintentará en el siguiente guardado.
      ultimaPercentGuardada.current = -1
    }
  }

  function medir(real: number, cumplido: boolean) {
    if (!registrarProgreso || yaCompleto) return
    const r = Math.max(0, Math.min(100, Math.round(real)))
    onMedido?.(cumplido ? 100 : r, cumplido)
    void guardarProgreso(cumplido ? 100 : Math.min(r, 89))
  }
  const medirRef = useRef(medir)
  medirRef.current = medir
  const medirEstable = useCallback((real: number, cumplido: boolean) => medirRef.current(real, cumplido), [])

  // Imagen: tiene que estar a la vista 30 segundos (solo cuenta con la pantalla visible).
  useEffect(() => {
    if (!imagenLista || yaCompleto || !registrarProgreso) return
    let seg = 0
    const id = setInterval(() => {
      if (document.hidden) return
      seg += 1
      medirEstable((seg / SEGUNDOS_IMAGEN) * 100, seg >= SEGUNDOS_IMAGEN)
      if (seg >= SEGUNDOS_IMAGEN) clearInterval(id)
    }, 1000)
    return () => clearInterval(id)
  }, [imagenLista, yaCompleto, registrarProgreso, medirEstable])

  // YouTube: segundos realmente reproducidos (adelantar no suma).
  useEffect(() => {
    if (tipo !== 'enlace' || !externalUrl || yaCompleto || !registrarProgreso) return
    const emb = embedDeEnlace(externalUrl)
    if (!emb || emb.proveedor !== 'youtube') return
    function alMensaje(ev: MessageEvent) {
      if (ev.source !== iframeYtRef.current?.contentWindow) return
      let d: unknown = ev.data
      if (typeof d === 'string') { try { d = JSON.parse(d) } catch { return } }
      const info = (d as { info?: { currentTime?: number; duration?: number; playerState?: number } })?.info
      if (!info) return
      if (info.duration && info.duration > 0) duracionYt.current = info.duration
      if (info.playerState === 1 && typeof info.currentTime === 'number') segundosYt.current.add(Math.floor(info.currentTime))
      if (info.playerState === 0 && duracionYt.current) segundosYt.current.add(Math.floor(duracionYt.current) - 1)
      if (duracionYt.current > 0) {
        const pct = (segundosYt.current.size / Math.ceil(duracionYt.current)) * 100
        medirEstable(pct, pct >= 95)
      }
    }
    window.addEventListener('message', alMensaje)
    return () => window.removeEventListener('message', alMensaje)
  }, [tipo, externalUrl, yaCompleto, registrarProgreso, medirEstable])

  // URL firmada (cacheada en memoria) o Blob local (offline).
  useEffect(() => {
    if (tipo === 'enlace') return
    setError(null)
    if (urlFirmada) { setUrl(urlFirmada); return }
    if (archivoLocal) {
      const local = URL.createObjectURL(archivoLocal)
      setUrl(local)
      return () => URL.revokeObjectURL(local)
    }
    let cancelado = false
    setUrl(null)
    async function cargar() {
      const firmada = await obtenerUrlFirmada(bucket, storagePath, tipo === 'pdf' ? 3600 : 600)
      if (cancelado) return
      if (!firmada) {
        setError('No se pudo cargar el material. Revisa tu conexión e intenta de nuevo.')
        return
      }
      setUrl(firmada)
    }
    void cargar()
    return () => { cancelado = true }
  }, [storagePath, bucket, tipo, urlFirmada, archivoLocal, reintento])

  // Guardado periódico cada ~15 s mientras la pantalla está abierta.
  useEffect(() => {
    if (!registrarProgreso) return
    const id = setInterval(() => { void guardarProgreso(percentRef.current) }, 15_000)
    return () => {
      clearInterval(id)
      void guardarProgreso(percentRef.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [registrarProgreso])

  // ---- Word (.docx): mammoth -> HTML saneado con DOMPurify -------------
  useEffect(() => {
    if (tipo !== 'documento' || !esDocx(storagePath) || !url) return
    let cancelado = false

    async function render() {
      const [{ default: mammoth }, { default: DOMPurify }] = await Promise.all([
        import('mammoth'),
        import('dompurify'),
      ])
      const resp = await fetch(url as string)
      if (!resp.ok) throw new Error('fetch_word')
      const datos = await resp.arrayBuffer()
      const { value: html } = await mammoth.convertToHtml({ arrayBuffer: datos })
      if (cancelado) return
      setHtmlWord(DOMPurify.sanitize(html))
    }

    render().catch(() => { if (!cancelado) setError('No se pudo mostrar el documento. Intenta de nuevo.') })
    return () => { cancelado = true }
  }, [tipo, storagePath, url])

  // Documento: solo cuenta como visto al llegar al FINAL (97 %).
  const medirDesplazamiento = useCallback((el: HTMLDivElement, maxRef: { current: number }) => {
    const fraccion = el.scrollHeight <= el.clientHeight + 4 ? 1 : (el.scrollTop + el.clientHeight) / el.scrollHeight
    if (fraccion > maxRef.current) maxRef.current = fraccion
    medirEstable(maxRef.current * 100, maxRef.current >= 0.97)
  }, [medirEstable])

  const alDesplazarWord = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    medirDesplazamiento(e.currentTarget, maxFraccionWord)
  }, [medirDesplazamiento])

  const alAvancePdf = useCallback((el: HTMLDivElement) => {
    medirDesplazamiento(el, maxFraccionPdf)
  }, [medirDesplazamiento])

  const alErrorPdf = useCallback((mensaje: string) => {
    setError(mensaje)
  }, [])

  useEffect(() => {
    if (!htmlWord) return
    const t = setTimeout(() => { if (wordRef.current) medirDesplazamiento(wordRef.current, maxFraccionWord) }, 800)
    return () => clearTimeout(t)
  }, [htmlWord, wordAmpliado, medirDesplazamiento])

  useGestosZoom(wordRef, zoomWord, setZoomWord, `${Boolean(htmlWord)}-${wordAmpliado}`)

  // ---- Video/audio: elemento nativo, segmentos realmente vistos --------
  const segmentos = useRef<Array<[number, number]>>([])
  const inicioSegmento = useRef<number | null>(null)

  function alReproducir() { inicioSegmento.current = videoRef.current?.currentTime ?? 0 }
  function alPausarOFin() {
    const el = videoRef.current
    if (!el || inicioSegmento.current === null) return
    segmentos.current.push([inicioSegmento.current, el.currentTime])
    inicioSegmento.current = null
    medirSegmentos(el.duration)
  }
  function alAvanzarTiempo() {
    const el = videoRef.current
    if (!el || !el.duration) return
    medirSegmentos(el.duration)
  }
  function medirSegmentos(duracion: number) {
    if (!duracion || !isFinite(duracion)) return
    const ordenados = [...segmentos.current].sort((a, b) => a[0] - b[0])
    const fusionados: Array<[number, number]> = []
    for (const [ini, fin] of ordenados) {
      const ultimo = fusionados[fusionados.length - 1]
      if (ultimo && ini <= ultimo[1] + 1) ultimo[1] = Math.max(ultimo[1], fin)
      else fusionados.push([ini, fin])
    }
    const totalVisto = fusionados.reduce((s, [i, f]) => s + (f - i), 0)
    const pct = Math.min(100, (totalVisto / duracion) * 100)
    medir(pct, pct >= 97)
  }

  if (tipo === 'enlace') {
    const embed = externalUrl ? embedDeEnlace(externalUrl) : null
    if (!embed && externalUrl && (esImagenDirecta(externalUrl) || esGoogleFotos(externalUrl))) {
      return <ImagenDeEnlace url={externalUrl} alCargar={() => setImagenLista(true)} />
    }
    if (!embed) {
      const web = externalUrl ? enlaceWebValido(externalUrl) : null
      if (web) {
        return (
          <div className="space-y-3">
            <div className="zr-card flex flex-col items-center gap-3 p-8 text-center">
              <IconoDocumento size={28} className="text-zr-text-muted" />
              <p className="text-sm text-zr-text-muted">Este material es un enlace externo.</p>
              <a
                href={web}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setEnlaceAbierto(true)}
                className="rounded-full bg-zr-blue px-5 py-3 text-sm font-bold text-white"
              >
                Abrir enlace
              </a>
            </div>
            {enlaceAbierto && registrarProgreso && !yaCompleto && (
              <ConfirmacionManual
                onTick={(seg) => medirEstable((seg / SEGUNDOS_CONFIRMAR) * 90, false)}
                onConfirmar={() => medirEstable(100, true)}
              />
            )}
          </div>
        )
      }
      return (
        <div className="zr-card flex flex-col items-center gap-3 p-8 text-center">
          <IconoDocumento size={28} className="text-zr-text-muted" />
          <p className="text-sm text-zr-text-muted">El enlace no es válido.</p>
        </div>
      )
    }
    return (
      <div className="space-y-2">
        <div
          ref={marcoEnlaceRef}
          className={`w-full overflow-hidden rounded-xl bg-black ${marcoVertical ? 'h-[68dvh]' : 'aspect-video max-h-[80dvh]'}`}
        >
          <iframe
            ref={iframeYtRef}
            src={embed.proveedor === 'youtube' ? `${embed.src}${embed.src.includes('?') ? '&' : '?'}enablejsapi=1` : embed.src}
            title={embed.proveedor === 'drive' ? 'Video de Google Drive' : 'Video de YouTube'}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="h-full w-full"
            onLoad={() => {
              if (embed.proveedor === 'youtube') {
                iframeYtRef.current?.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), '*')
              }
            }}
          />
        </div>
        {embed.proveedor === 'drive' && registrarProgreso && !yaCompleto && (
          <ConfirmacionManual
            onTick={(seg) => medirEstable((seg / SEGUNDOS_CONFIRMAR) * 90, false)}
            onConfirmar={() => medirEstable(100, true)}
          />
        )}
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <button
            type="button"
            onClick={() => void marcoEnlaceRef.current?.requestFullscreen?.()}
            className="min-h-11 rounded-full border border-zr-border px-4 py-2 font-semibold text-zr-text"
          >
            Pantalla completa
          </button>
          <button
            type="button"
            onClick={() => setMarcoVertical((v) => !v)}
            className="min-h-11 rounded-full border border-zr-border px-4 py-2 font-semibold text-zr-text"
          >
            {marcoVertical ? 'Marco horizontal' : 'Marco vertical'}
          </button>
          {externalUrl && (
            <a href={externalUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-zr-blue">
              ¿No se ve? Abrir en otra pestaña
            </a>
          )}
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="zr-card flex flex-col items-center gap-3 p-8 text-center">
        <IconoDocumento size={28} className="text-zr-text-muted" />
        <p className="text-sm text-zr-text-muted">{error}</p>
        <button
          type="button"
          onClick={() => { setError(null); setReintento((r) => r + 1) }}
          className="min-h-11 rounded-xl bg-zr-blue px-5 text-sm font-bold text-white"
        >
          Reintentar
        </button>
      </div>
    )
  }

  if (!url) {
    return <div className="zr-skel h-64 w-full rounded-xl" />
  }

  if (tipo === 'video') {
    return (
      <video
        ref={videoRef}
        src={url}
        controls
        controlsList="nodownload noremoteplayback"
        disablePictureInPicture
        playsInline
        preload="metadata"
        className="mx-auto max-h-[85dvh] w-full rounded-xl bg-black object-contain"
        onPlay={alReproducir}
        onPause={alPausarOFin}
        onEnded={alPausarOFin}
        onTimeUpdate={alAvanzarTiempo}
      />
    )
  }

  if (tipo === 'audio') {
    return (
      <audio
        ref={videoRef as unknown as React.RefObject<HTMLAudioElement>}
        src={url}
        controls
        controlsList="nodownload"
        preload="metadata"
        className="w-full"
        onPlay={alReproducir}
        onPause={alPausarOFin}
        onEnded={alPausarOFin}
        onTimeUpdate={alAvanzarTiempo}
      />
    )
  }

  if (tipo === 'imagen') {
    return <VisorImagen src={url} onLoad={() => setImagenLista(true)} />
  }

  if (tipo === 'pdf') {
    return <VisorPdf url={url} onAvanceScroll={alAvancePdf} onError={alErrorPdf} />
  }

  if (tipo === 'documento' && esDocx(storagePath)) {
    if (!htmlWord) return <div className="zr-skel h-64 w-full rounded-xl" />
    const barraWord = (
      <BarraZoomVisor
        zoom={zoomWord}
        onCambiarZoom={setZoomWord}
        ampliado={wordAmpliado}
        onAlternarAmpliado={() => setWordAmpliado((v) => !v)}
        etiquetaIzquierda="Documento"
      />
    )
    const renderWord = (alturaClase: string) => (
      <div ref={wordRef} onScroll={alDesplazarWord} className={`zr-card zr-scroll ${alturaClase} overflow-auto p-6`}>
        <div
          style={{ width: `${zoomWord * 100}%` }}
          className="text-sm leading-relaxed text-zr-text [&_h1]:zr-display [&_h1]:text-xl [&_h2]:text-lg [&_h2]:font-bold [&_p]:my-2 [&_table]:w-full [&_td]:border [&_td]:border-zr-border [&_td]:p-2 [&_img]:max-w-full"
          dangerouslySetInnerHTML={{ __html: htmlWord }}
        />
      </div>
    )
    return (
      <div className="space-y-2">
        {!wordAmpliado && barraWord}
        {!wordAmpliado && renderWord('max-h-[75vh]')}
        <ModalVisorAmpliado abierto={wordAmpliado} onCerrar={() => setWordAmpliado(false)} barra={barraWord}>
          {renderWord('h-full')}
        </ModalVisorAmpliado>
      </div>
    )
  }

  // Fallback controlado para formatos no embebibles sin conversor (p. ej. .pptx sin CloudConvert o .xls/.doc viejos).
  const visor = visorDe(tipo, storagePath)
  return (
    <div className="space-y-3">
      <div className="zr-card flex flex-col items-center gap-4 p-8 text-center">
        <IconoDocumento size={28} className="text-zr-text-muted" />
        <p className="text-sm text-zr-text-muted">
          Este formato necesita abrirse en el visor web externo para mostrarse correctamente.
        </p>
        <button
          type="button"
          onClick={() => {
            window.open(urlDelVisor(visor, url), '_blank', 'noopener,noreferrer')
            setEnlaceAbierto(true)
          }}
          className="min-h-12 rounded-lg bg-zr-blue px-6 text-sm font-bold text-white"
        >
          Abrir en visor web
        </button>
      </div>
      {enlaceAbierto && registrarProgreso && !yaCompleto && (
        <ConfirmacionManual
          onTick={(seg) => medirEstable((seg / SEGUNDOS_CONFIRMAR) * 90, false)}
          onConfirmar={() => medirEstable(100, true)}
        />
      )}
    </div>
  )
}

function textoDeExigencia(tipo: TipoMaterial, externalUrl?: string | null): string {
  if (tipo === 'video' || tipo === 'audio') return tipo === 'audio' ? 'Escúchalo completo, hasta el final.' : 'Míralo completo, hasta el final.'
  if (tipo === 'imagen') return `Quédate mirándola ${SEGUNDOS_IMAGEN} segundos.`
  if (tipo === 'pdf' || tipo === 'documento') return 'Llega hasta el final del documento.'
  if (tipo === 'enlace' && externalUrl && embedDeEnlace(externalUrl)) return 'Míralo completo, hasta el final.'
  return `Revísalo y confírmalo después de ${SEGUNDOS_CONFIRMAR} segundos.`
}

/**
 * Marca de agua (logo ZR Mecademy) fija sobre todo lo que se ve dentro de la
 * app. Para presentaciones `.pptx`, intenta convertirlas a PDF en servidor (con
 * caché en memoria) para mostrarlas con el mismo VisorPdf con zoom y ampliación.
 */
function VisorMarcado(props: PropsBase) {
  const { contentItemId, tipo } = props
  const esPpt = tipo === 'presentacion' && !!contentItemId && !props.archivoLocal
  const [conv, setConv] = useState<{ url: string } | 'fallo' | null>(null)

  useEffect(() => {
    if (!esPpt) return
    let vigente = true
    obtenerPdfPresentacion(contentItemId)
      .then((url) => { if (vigente) setConv(url ? { url } : 'fallo') })
      .catch(() => { if (vigente) setConv('fallo') })
    return () => { vigente = false }
  }, [esPpt, contentItemId])

  const convertida = esPpt && conv && conv !== 'fallo'
  return (
    <div className="relative select-none" onContextMenu={(e) => e.preventDefault()}>
      {esPpt && conv === null ? (
        <div className="zr-card space-y-2 p-8 text-center">
          <div className="zr-skel mx-auto h-40 w-full rounded-xl" />
          <p className="text-sm text-zr-text-muted">Preparando la presentación…</p>
        </div>
      ) : convertida ? (
        <VisorBase {...props} tipo="pdf" urlFirmada={conv.url} />
      ) : (
        <VisorBase {...props} />
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logo-zr-mecademy.png"
        alt=""
        draggable={false}
        className="pointer-events-none absolute right-3 top-20 z-20 w-16 opacity-35 sm:top-16 sm:w-24"
      />
    </div>
  )
}

/**
 * Envoltura con la barra de avance y el aviso de "material visto".
 */
export function VisorMaterial(props: Props) {
  const router = useRouter()
  const { contentItemId, tipo, externalUrl, registrarProgreso = true } = props
  const [listo, setListo] = useState(!registrarProgreso)
  const [completo, setCompleto] = useState(false)
  const [pct, setPct] = useState(0)
  const [aviso, setAviso] = useState(false)
  const [previo, setPrevio] = useState(false)
  const completoRef = useRef(false)

  useEffect(() => {
    if (!registrarProgreso) return
    let vigente = true
    async function leer() {
      const supabase = createClient()
      const { data: { session } } = await supabase.auth.getSession()
      const user = session?.user
      if (!user) { if (vigente) setListo(true); return }
      const { data } = await supabase
        .from('material_progress')
        .select('percent, completed_at')
        .eq('student_id', user.id)
        .eq('content_item_id', contentItemId)
        .maybeSingle()
      if (!vigente) return
      if (data?.completed_at) { completoRef.current = true; setCompleto(true); setPrevio(true); setPct(100) }
      else setPct(Math.min(89, Number(data?.percent ?? 0)))
      setListo(true)
    }
    void leer()
    return () => { vigente = false }
  }, [contentItemId, registrarProgreso])

  const alMedir = useCallback((real: number, cumplido: boolean) => {
    setPct((p) => Math.max(p, real))
    if (cumplido && !completoRef.current) {
      completoRef.current = true
      setCompleto(true)
      setAviso(true)
    }
  }, [])

  if (!registrarProgreso) return <VisorMarcado {...props} />
  if (!listo) return <div className="zr-skel h-64 w-full rounded-xl" />

  return (
    <div className="space-y-3">
      <div className="sticky top-2 z-30 rounded-xl border border-zr-border bg-zr-surface/95 p-3 backdrop-blur">
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0 text-xs font-semibold text-zr-text">
            {completo ? 'Material visto ✓' : textoDeExigencia(tipo, externalUrl)}
          </p>
          <span className={`shrink-0 text-sm font-bold tabular-nums ${completo ? 'text-zr-success' : 'text-zr-blue'}`}>{Math.round(completo ? 100 : pct)}%</span>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zr-border/60">
          <div
            className={`h-full rounded-full transition-all duration-500 ${completo ? 'bg-zr-success' : 'bg-zr-blue'}`}
            style={{ width: `${completo ? 100 : pct}%` }}
          />
        </div>
        {!completo && (
          <p className="mt-1.5 text-[11px] text-zr-text-muted">Si sales antes de terminar, no cuenta como visto.</p>
        )}
      </div>

      <VisorMarcado {...props} onMedido={alMedir} yaCompleto={previo} />

      {aviso && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 px-5" role="dialog" aria-modal="true">
          <div className="w-full max-w-sm space-y-4 rounded-2xl border border-zr-border bg-zr-surface p-6 text-center shadow-2xl">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-zr-success/15 text-zr-success">
              <IconoCheck size={28} />
            </span>
            <div>
              <p className="text-lg font-bold text-zr-text">¡Material visto!</p>
              <p className="mt-1.5 text-sm text-zr-text-muted">
                Completaste este material. Tu avance en la unidad ya se actualizó.
              </p>
            </div>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => router.back()}
                className="min-h-12 w-full rounded-lg bg-zr-blue text-sm font-bold text-white"
              >
                Volver a la unidad
              </button>
              <button
                type="button"
                onClick={() => setAviso(false)}
                className="min-h-11 w-full rounded-lg text-sm font-semibold text-zr-text-muted"
              >
                Seguir viéndolo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
