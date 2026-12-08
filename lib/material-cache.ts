'use client'

import { createClient } from '@/lib/supabase/client'

/**
 * Caché en memoria de URLs firmadas y conversiones de presentaciones (.pptx -> PDF).
 *
 * Evita pedir una URL firmada nueva cada vez que el usuario abre/cierra el
 * mismo archivo o cambia entre vista normal y vista ampliada durante la misma
 * sesión. Solo vive en memoria de pestaña (nunca se persiste en localStorage
 * por seguridad: las URLs firmadas tienen caducidad corta).
 */

interface EntradaUrl {
  url: string
  expiraEn: number
}

const MARGEN_SEGURIDAD_MS = 120_000 // renovar si faltan menos de 2 min
const cacheUrls = new Map<string, EntradaUrl>()
const enVueloUrls = new Map<string, Promise<string | null>>()
const cachePptx = new Map<string, EntradaUrl>()
const enVueloPptx = new Map<string, Promise<string | null>>()

function claveUrl(bucket: string, storagePath: string, download?: string): string {
  return `${bucket}::${storagePath}::${download ?? ''}`
}

export async function obtenerUrlFirmada(
  bucket: string,
  storagePath: string,
  ttlSegundos: number,
  opciones?: { download?: string },
): Promise<string | null> {
  if (!storagePath) return null
  const clave = claveUrl(bucket, storagePath, opciones?.download)
  const ahora = Date.now()
  const previa = cacheUrls.get(clave)
  if (previa && previa.expiraEn - MARGEN_SEGURIDAD_MS > ahora) {
    return previa.url
  }

  const pendiente = enVueloUrls.get(clave)
  if (pendiente) return pendiente

  const promesa = (async () => {
    try {
      const { data, error } = await createClient()
        .storage
        .from(bucket)
        .createSignedUrl(storagePath, ttlSegundos, opciones?.download ? { download: opciones.download } : undefined)
      if (error || !data?.signedUrl) return null
      cacheUrls.set(clave, {
        url: data.signedUrl,
        expiraEn: Date.now() + ttlSegundos * 1000,
      })
      return data.signedUrl
    } catch {
      return null
    } finally {
      enVueloUrls.delete(clave)
    }
  })()

  enVueloUrls.set(clave, promesa)
  return promesa
}

/**
 * Solicita (y cachea en memoria por 50 min) la versión PDF de una presentación
 * `.pptx` convertida en servidor (`/api/convertir-pptx`).
 */
export async function obtenerPdfPresentacion(contentItemId: string): Promise<string | null> {
  if (!contentItemId) return null
  const ahora = Date.now()
  const previa = cachePptx.get(contentItemId)
  if (previa && previa.expiraEn - MARGEN_SEGURIDAD_MS > ahora) {
    return previa.url
  }

  const pendiente = enVueloPptx.get(contentItemId)
  if (pendiente) return pendiente

  const promesa = (async () => {
    try {
      const r = await fetch('/api/convertir-pptx', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contentItemId }),
      })
      if (!r.ok) return null
      const d = (await r.json()) as { url?: string }
      if (!d.url) return null
      cachePptx.set(contentItemId, {
        url: d.url,
        expiraEn: Date.now() + 50 * 60 * 1000,
      })
      return d.url
    } catch {
      return null
    } finally {
      enVueloPptx.delete(contentItemId)
    }
  })()

  enVueloPptx.set(contentItemId, promesa)
  return promesa
}

/** Limpia una entrada puntual si el archivo fue reemplazado o borrado. */
export function invalidarUrlCache(bucket: string, storagePath: string, contentItemId?: string) {
  const prefijo = `${bucket}::${storagePath}::`
  for (const k of cacheUrls.keys()) {
    if (k.startsWith(prefijo)) cacheUrls.delete(k)
  }
  if (contentItemId) {
    cachePptx.delete(contentItemId)
  }
}
