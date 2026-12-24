/**
 * Extracción ligera de texto en el navegador al subir guías o presentaciones
 * (PDF, PPTX, DOCX, TXT/MD/CSV). Se guarda un extracto corto en
 * `content_items.extracted_text` para que `generar-casos` (IA) pueda leer el
 * contenido real del módulo sin depender de librerías pesadas en Edge Functions.
 *
 * Regla: nunca bloquea ni hace fallar una subida; ante cualquier error o formato
 * no compatible devuelve `null`.
 */

function limpiarTexto(raw: string, maxChars: number): string | null {
  const limpio = raw
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
  if (!limpio) return null
  return limpio.slice(0, maxChars)
}

function ordenarNaturalSlides(a: string, b: string): number {
  const na = Number(a.match(/slide(\d+)\.xml$/i)?.[1] ?? 0)
  const nb = Number(b.match(/slide(\d+)\.xml$/i)?.[1] ?? 0)
  return na - nb
}

export async function extraerTextoLigero(archivo: File, maxChars = 4000): Promise<string | null> {
  try {
    const ext = archivo.name.split('.').pop()?.toLowerCase() ?? ''

    if (ext === 'txt' || ext === 'md' || ext === 'csv') {
      return limpiarTexto(await archivo.text(), maxChars)
    }

    if (ext === 'pptx' || ext === 'docx') {
      const JSZip = (await import('jszip')).default
      const zip = await JSZip.loadAsync(await archivo.arrayBuffer())

      if (ext === 'docx') {
        const doc = zip.file('word/document.xml')
        if (!doc) return null
        return limpiarTexto(await doc.async('string'), maxChars)
      }

      const slides = Object.keys(zip.files)
        .filter((k) => /^ppt\/slides\/slide\d+\.xml$/i.test(k))
        .sort(ordenarNaturalSlides)
        .slice(0, 15)

      let acumulado = ''
      for (const path of slides) {
        if (acumulado.length >= maxChars) break
        const xml = await zip.file(path)?.async('string')
        if (!xml) continue
        const trozo = limpiarTexto(xml, maxChars - acumulado.length)
        if (trozo) acumulado = acumulado ? `${acumulado} ${trozo}` : trozo
      }
      return acumulado || null
    }

    if (ext === 'pdf') {
      const pdfjs = await import('pdfjs-dist')
      pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs'
      const data = new Uint8Array(await archivo.arrayBuffer())
      const loadingTask = pdfjs.getDocument({ data })
      const pdf = await loadingTask.promise
      const limitePaginas = Math.min(pdf.numPages, 8)
      let acumulado = ''

      for (let i = 1; i <= limitePaginas; i++) {
        if (acumulado.length >= maxChars) break
        const page = await pdf.getPage(i)
        const content = await page.getTextContent()
        const paginaTexto = content.items
          .map((item) => ('str' in item ? item.str : ''))
          .join(' ')
        const limpio = limpiarTexto(paginaTexto, maxChars - acumulado.length)
        if (limpio) acumulado = acumulado ? `${acumulado} ${limpio}` : limpio
      }

      await loadingTask.destroy()
      return acumulado || null
    }

    return null
  } catch {
    return null
  }
}
