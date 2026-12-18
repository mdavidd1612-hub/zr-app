'use client'

import { createClient } from '@/lib/supabase/client'
import { obtenerPdfPresentacion } from '@/lib/material-cache'

/**
 * Unidades descargadas para ver sin internet (pedido del coordinador: en la
 * academia a veces no hay señal). Se guardan DENTRO de la app (IndexedDB), no
 * en el gestor de archivos del teléfono, y se leen con el mismo `VisorMaterial`.
 *
 * Qué se descarga: PDF, imágenes, documentos Word, bloques de texto y
 * presentaciones `.pptx` que ya puedan convertirse a PDF en servidor.
 * Video, audio y enlaces externos siguen necesitando internet.
 */

const DB = 'zr_offline'
const MAX_ARCHIVO = 40 * 1024 * 1024
const MAX_TOTAL = 150 * 1024 * 1024

export interface ItemDescargable {
  contentItemId: string
  titulo: string
  tipo: string | null
  esTexto: boolean
  cuerpoTexto: string | null
}

export interface UnidadGuardada {
  unitId: string
  titulo: string
  savedAt: number
  bytes: number
  items: { id: string; titulo: string; tipo: string | null; esTexto: boolean; cuerpoTexto: string | null; hayArchivo: boolean }[]
}

export interface ArchivoGuardado {
  itemId: string
  unitId: string
  blob: Blob
  tipo: string | null
  storagePath: string
}

interface ArchivoPersistido {
  itemId: string
  unitId: string
  blob?: Blob
  buffer?: ArrayBuffer
  mimeType?: string
  tipo: string | null
  storagePath: string
}

export interface ResultadoDescargaUnidad {
  guardados: number
  textos: number
  omitidos: number
  fallidos: number
  bytes: number
}

function abrir(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(DB, 1)
    r.onerror = () => reject(r.error)
    r.onsuccess = () => resolve(r.result)
    r.onupgradeneeded = () => {
      const db = r.result
      if (!db.objectStoreNames.contains('unidades')) db.createObjectStore('unidades', { keyPath: 'unitId' })
      if (!db.objectStoreNames.contains('archivos')) db.createObjectStore('archivos', { keyPath: 'itemId' })
    }
  })
}

function pedir<T>(db: IDBDatabase, store: string, modo: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, modo)
    const req = fn(tx.objectStore(store))
    req.onsuccess = () => resolve(req.result as T)
    req.onerror = () => reject(req.error)
  })
}

export const SE_DESCARGAN = new Set(['pdf', 'imagen', 'documento', 'presentacion'])

export async function listarDescargas(): Promise<UnidadGuardada[]> {
  if (typeof indexedDB === 'undefined') return []
  const db = await abrir()
  const todas = await pedir<UnidadGuardada[]>(db, 'unidades', 'readonly', (s) => s.getAll())
  return todas.sort((a, b) => b.savedAt - a.savedAt)
}

export async function unidadDescargada(unitId: string): Promise<UnidadGuardada | null> {
  if (typeof indexedDB === 'undefined') return null
  const db = await abrir()
  return (await pedir<UnidadGuardada | undefined>(db, 'unidades', 'readonly', (s) => s.get(unitId))) ?? null
}

export async function leerArchivoLocal(itemId: string): Promise<ArchivoGuardado | null> {
  if (typeof indexedDB === 'undefined') return null
  const db = await abrir()
  const raw = await pedir<ArchivoPersistido | undefined>(db, 'archivos', 'readonly', (s) => s.get(itemId))
  if (!raw) return null
  const blob = raw.buffer
    ? new Blob([raw.buffer], { type: raw.mimeType || 'application/octet-stream' })
    : raw.blob
  if (!blob) return null
  return {
    itemId: raw.itemId,
    unitId: raw.unitId,
    blob,
    tipo: raw.tipo,
    storagePath: raw.storagePath,
  }
}

export async function borrarDescarga(unitId: string): Promise<void> {
  if (typeof indexedDB === 'undefined') return
  const db = await abrir()
  const u = await unidadDescargada(unitId)
  for (const it of u?.items ?? []) await pedir(db, 'archivos', 'readwrite', (s) => s.delete(it.id))
  await pedir(db, 'unidades', 'readwrite', (s) => s.delete(unitId))
}

/**
 * Deja cacheados en el Service Worker los archivos necesarios para abrir
 * `/descargas` y leer PDFs/imágenes/Word sin internet (HTML, chunks JS/CSS y
 * `/pdf.worker.min.mjs`). Se ejecuta silenciosamente cuando hay red.
 */
export function precachearEntornoOffline() {
  if (typeof window === 'undefined' || !navigator.onLine) return
  const urls = ['/', '/descargas', '/unidades', '/pdf.worker.min.mjs', '/logo-zr-mecademy.png']
  try {
    if (navigator.serviceWorker?.controller) {
      navigator.serviceWorker.controller.postMessage({ type: 'CACHE_URLS', urls })
      return
    }
    navigator.serviceWorker?.ready
      .then((reg) => reg.active?.postMessage({ type: 'CACHE_URLS', urls }))
      .catch(() => {})
  } catch {
    // Sin SW activo (ej. modo incógnito): no es bloqueante.
  }
}

/** Detecta si un error de Supabase/fetch corresponde a pérdida de conexión. */
export function esErrorDeRed(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true
  const msg = typeof err === 'string'
    ? err
    : (err as { message?: string } | null)?.message ?? ''
  return /failed to fetch|network|offline|load failed|abort|timeout/i.test(msg)
}

/** Descarga lo que se pueda de la unidad. Devuelve cuántos archivos y cuántos se omitieron. */
export async function descargarUnidad(
  unitId: string,
  titulo: string,
  items: ItemDescargable[],
  alAvanzar?: (hechos: number, total: number) => void,
): Promise<ResultadoDescargaUnidad> {
  if (typeof indexedDB === 'undefined') throw new Error('sin_indexeddb')
  const supabase = createClient()
  const db = await abrir()

  const conArchivo = items.filter((i) => !i.esTexto && i.tipo && SE_DESCARGAN.has(i.tipo))
  const textos = items.filter((i) => i.esTexto)
  const noSoportados = items.filter((i) => !i.esTexto && !(i.tipo && SE_DESCARGAN.has(i.tipo))).length

  const ids = conArchivo.map((i) => i.contentItemId)
  let rutaDe = new Map<string, string | null>()
  if (ids.length > 0) {
    const { data: filas, error: errFilas } = await supabase
      .from('content_items')
      .select('id, storage_path')
      .in('id', ids)
    if (errFilas) {
      throw new Error(esErrorDeRed(errFilas) ? 'red' : 'permisos')
    }
    rutaDe = new Map((filas ?? []).map((f) => [f.id, f.storage_path]))
  }

  if (navigator.storage?.estimate) {
    const { quota = 0, usage = 0 } = await navigator.storage.estimate()
    if (quota > 0 && quota - usage < 20 * 1024 * 1024) throw new Error('espacio')
  }

  // Conservamos la copia anterior intacta hasta confirmar que los archivos nuevos
  // se descargaron y guardaron bien; solo al final limpiamos ítems obsoletos.
  const previa = await unidadDescargada(unitId).catch(() => null)

  let bytes = 0
  let omitidos = 0
  let fallidos = 0
  const guardadosMeta = new Map<string, { tipo: string; storagePath: string }>()
  let hechos = 0

  for (const it of conArchivo) {
    const ruta = rutaDe.get(it.contentItemId)
    hechos++
    alAvanzar?.(hechos, conArchivo.length)
    if (!ruta) { fallidos++; continue }

    try {
      let urlDescarga: string | null = null
      let tipoGuardado = it.tipo ?? 'pdf'
      let rutaGuardada = ruta

      if (it.tipo === 'presentacion') {
        // Si el servidor puede entregar la presentación convertida a PDF, la
        // guardamos como PDF para que se vea offline con zoom y ampliación.
        urlDescarga = await obtenerPdfPresentacion(it.contentItemId)
        if (!urlDescarga) { omitidos++; continue }
        tipoGuardado = 'pdf'
        rutaGuardada = `${ruta}.pdf`
      } else {
        const { data: firma, error: errFirma } = await supabase.storage
          .from('contenido')
          .createSignedUrl(ruta, 600)
        if (errFirma || !firma?.signedUrl) { fallidos++; continue }
        urlDescarga = firma.signedUrl
      }

      const resp = await fetch(urlDescarga, { signal: AbortSignal.timeout(45_000) })
      if (!resp.ok) { fallidos++; continue }
      const buffer = await resp.arrayBuffer()
      if (buffer.byteLength === 0) { fallidos++; continue }
      if (buffer.byteLength > MAX_ARCHIVO || bytes + buffer.byteLength > MAX_TOTAL) { omitidos++; continue }

      const mimeType = resp.headers.get('content-type') || (tipoGuardado === 'pdf' ? 'application/pdf' : 'application/octet-stream')
      await pedir(db, 'archivos', 'readwrite', (s) =>
        s.put({
          itemId: it.contentItemId,
          unitId,
          buffer,
          mimeType,
          tipo: tipoGuardado,
          storagePath: rutaGuardada,
        } satisfies ArchivoPersistido),
      )
      bytes += buffer.byteLength
      guardadosMeta.set(it.contentItemId, { tipo: tipoGuardado, storagePath: rutaGuardada })
    } catch {
      fallidos++
    }
  }

  const itemsGuardados = items
    .filter((i) => i.esTexto || guardadosMeta.has(i.contentItemId))
    .map((i) => ({
      id: i.contentItemId,
      titulo: i.titulo,
      tipo: guardadosMeta.get(i.contentItemId)?.tipo ?? i.tipo,
      esTexto: i.esTexto,
      cuerpoTexto: i.cuerpoTexto,
      hayArchivo: guardadosMeta.has(i.contentItemId),
    }))

  // Nunca persistir una unidad vacía (0 archivos y 0 bloques de texto) en IndexedDB.
  if (itemsGuardados.length === 0) {
    return {
      guardados: 0,
      textos: 0,
      omitidos: omitidos + noSoportados,
      fallidos,
      bytes: 0,
    }
  }

  const guardar: UnidadGuardada = {
    unitId,
    titulo,
    savedAt: Date.now(),
    bytes,
    items: itemsGuardados,
  }
  await pedir(db, 'unidades', 'readwrite', (s) => s.put(guardar))

  // Eliminar archivos locales de ítems que ya no pertenecen a esta unidad.
  const vigentes = new Set(itemsGuardados.map((i) => i.id))
  for (const viejo of previa?.items ?? []) {
    if (!vigentes.has(viejo.id)) {
      await pedir(db, 'archivos', 'readwrite', (s) => s.delete(viejo.id)).catch(() => {})
    }
  }

  precachearEntornoOffline()
  return {
    guardados: guardadosMeta.size,
    textos: textos.length,
    omitidos: omitidos + noSoportados,
    fallidos,
    bytes,
  }
}

export function mb(bytes: number): string {
  return `${(bytes / 1024 / 1024).toFixed(bytes < 10 * 1024 * 1024 ? 1 : 0)} MB`
}
