import { createClient } from '@/lib/supabase/client'
import { comprimirSiPesa, type ResultadoCompresion } from '@/lib/comprimir'
import { mimeDeArchivo } from '@/lib/material'

/**
 * Prepara un archivo para subirlo: si pasa del límite de "archivo pesado"
 * (system_config → content.aviso_pesado_mb, nunca escrito en el código) se
 * intenta comprimir automáticamente (lib/comprimir.ts). Además se LEE el
 * archivo completo a memoria antes de subirlo: un archivo que vive en una
 * carpeta sincronizada (OneDrive, Google Drive) y se lee "a pedido" mientras
 * el navegador lo sube puede cortar la subida a mitad.
 */
// El límite se lee una vez por sesión (no en cada archivo): un archivo chico no
// debe esperar una consulta antes de subirse.
let limiteEnCache: number | null = null
let maxSizeMbEnCache: number | null = null

async function leerLimiteBytes(): Promise<number> {
  if (limiteEnCache !== null) return limiteEnCache
  const { data, error } = await createClient()
    .from('system_config').select('value').eq('key', 'content.aviso_pesado_mb').maybeSingle()
  const limiteMB = Number(data?.value)
  const valor = Number.isFinite(limiteMB) && limiteMB > 0 ? limiteMB * 1024 * 1024 : 0
  if (!error) limiteEnCache = valor
  return valor
}

/** Tope máximo de tamaño permitido para material (`system_config` -> `content.max_size_mb`). */
export async function leerMaxTamanoMB(): Promise<number> {
  if (maxSizeMbEnCache !== null) return maxSizeMbEnCache
  const { data, error } = await createClient()
    .from('system_config').select('value').eq('key', 'content.max_size_mb').maybeSingle()
  const maxMB = Number(data?.value)
  const valor = Number.isFinite(maxMB) && maxMB > 0 ? maxMB : 200
  if (!error) maxSizeMbEnCache = valor
  return valor
}

export async function prepararArchivo(archivo: File, alComprimir?: () => void): Promise<ResultadoCompresion> {
  const limiteBytes = await leerLimiteBytes()
  // Solo un archivo por encima del límite pasa por la compresión; los demás se
  // suben directo y la pantalla no dice «Comprimiendo».
  if (limiteBytes && archivo.size > limiteBytes) alComprimir?.()
  const r = await comprimirSiPesa(archivo, limiteBytes)

  const MAX_EN_MEMORIA = 150 * 1024 * 1024
  const mimeSeguro = mimeDeArchivo(r.archivo) || r.archivo.type
  if (r.archivo.size <= MAX_EN_MEMORIA) {
    try {
      const bytes = await r.archivo.arrayBuffer()
      return { ...r, archivo: new File([bytes], r.archivo.name, { type: mimeSeguro, lastModified: r.archivo.lastModified }) }
    } catch {
      // Si no se puede leer, la subida mostrará el error real.
    }
  }
  return r
}

/**
 * Sube a un bucket privado con reintentos: una subida larga puede cortarse
 * por un tropiezo de la red ("signal is aborted without reason", "Failed to
 * fetch"). La ruta lleva un UUID propio, así que reintentar sobre ella es
 * seguro (upsert).
 */
export async function subirAlBucket(
  ruta: string,
  archivo: File,
  intentos = 3,
  bucket: 'contenido' | 'tareas' = 'contenido',
): Promise<{ error: { message: string } | null }> {
  const contentType = mimeDeArchivo(archivo)
  let ultimo: { message: string } | null = null
  for (let i = 1; i <= intentos; i++) {
    const { error } = await createClient().storage
      .from(bucket)
      // `tareas` solo tiene política INSERT para el estudiante (migr. 178): con
      // upsert Storage exige también UPDATE y la entrega fallaría.
      .upload(ruta, archivo, { contentType, upsert: bucket === 'contenido' })
    if (!error) return { error: null }
    // Reintento tras corte de red: si el intento anterior sí llegó a subirse, ya está.
    if (i > 1 && bucket === 'tareas' && /already exists|duplicate/i.test(error.message)) return { error: null }
    ultimo = error
    if (!/abort|network|fetch|failed|timeout|load/i.test(error.message)) break
    await new Promise((r) => setTimeout(r, 1500 * i))
  }
  return { error: ultimo }
}
