// Service Worker para ZR App
// Permite que la app funcione sin conexión:
// - Acceso a unidades y materiales descargados (/descargas + IndexedDB)
// - Worker local de PDF.js (/pdf.worker.min.mjs) y marca de agua cacheados
// - Chunks de Next.js (/_next/static/*) disponibles en caché local
// - La cola de escaneos se sincroniza cuando vuelve la conexión

// Subir este número hace que el navegador detecte una versión nueva del
// Service Worker y dispare la actualización sin dejar código viejo pegado.
const CACHE_NAME = 'zr-app-v3'
const URLS_PUBLICAS_INICIALES = [
  '/pdf.worker.min.mjs',
  '/logo-zr-mecademy.png',
  '/icon-192.png',
]

function esEstaticoCacheable(pathname) {
  return (
    pathname.startsWith('/_next/static/') ||
    pathname.endsWith('.css') ||
    pathname.endsWith('.js') ||
    pathname.endsWith('.mjs') ||
    pathname.endsWith('.woff') ||
    pathname.endsWith('.woff2') ||
    pathname.endsWith('.png') ||
    pathname.endsWith('.svg') ||
    pathname.endsWith('.ico')
  )
}

function esRespuestaHtml(resp) {
  return Boolean(resp && (resp.headers.get('content-type') || '').includes('text/html'))
}

async function cachearConActivosHtml(cache, url) {
  try {
    const resp = await fetch(url, { credentials: 'same-origin' })
    // Nunca cachear redirecciones (p. ej. un 307 a /login) ni respuestas de error.
    if (!resp.ok || resp.redirected || resp.status !== 200) return
    const u = new URL(url, self.location.origin)
    if (u.pathname.startsWith('/login')) return
    const copia = resp.clone()
    await cache.put(u.origin + u.pathname, copia)

    const ct = resp.headers.get('content-type') || ''
    if (!ct.includes('text/html')) return
    const html = await resp.text()
    const refs = new Set()
    const regex = /(?:src|href)=["'](\/_next\/static\/[^"']+)["']/g
    let match
    while ((match = regex.exec(html)) !== null) {
      refs.add(match[1])
    }
    await Promise.allSettled(
      Array.from(refs).map(async (assetUrl) => {
        const ya = await cache.match(assetUrl)
        if (ya) return
        const r = await fetch(assetUrl, { credentials: 'same-origin' })
        if (r.ok && !r.redirected && r.status === 200) {
          await cache.put(assetUrl, r)
        }
      }),
    )
  } catch {
    // Sin red o recurso no disponible: se ignora sin romper el SW.
  }
}

// Instalación: precachear recursos críticos (worker PDF + marca de agua)
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(URLS_PUBLICAS_INICIALES.map((u) => cachearConActivosHtml(cache, u))),
    ),
  )
  self.skipWaiting()
})

// Activación: limpiar cachés viejos
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) =>
      Promise.all(
        cacheNames.map((name) => (name !== CACHE_NAME ? caches.delete(name) : Promise.resolve())),
      ),
    ),
  )
  self.clients.claim()
})

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return

  const url = new URL(event.request.url)

  // Solo recursos de esta app; nunca Supabase ni orígenes externos.
  if (url.origin !== self.location.origin) return

  // Rutas API siempre van directo a red.
  if (url.pathname.startsWith('/api/')) return

  // Recursos estáticos (incluye /_next/static/* y /pdf.worker.min.mjs): cache-first
  if (esEstaticoCacheable(url.pathname)) {
    event.respondWith(
      caches.match(event.request).then((enCache) => {
        if (enCache) return enCache
        return fetch(event.request).then((resp) => {
          if (resp.ok && !resp.redirected && resp.status === 200) {
            const clon = resp.clone()
            caches.open(CACHE_NAME).then((c) => c.put(event.request, clon))
          }
          return resp
        })
      }),
    )
    return
  }

  // Navegaciones de página HTML: network-first con respaldo a caché local
  // (priorizando la ruta pedida y, si no existe offline, cayendo a /descargas).
  if (event.request.mode === 'navigate') {
    const clavePagina = url.origin + url.pathname
    event.respondWith(
      fetch(event.request)
        .then((resp) => {
          if (resp.ok && !resp.redirected && resp.status === 200 && esRespuestaHtml(resp) && !url.pathname.startsWith('/login')) {
            const clon = resp.clone()
            caches.open(CACHE_NAME).then((c) => c.put(clavePagina, clon))
          }
          return resp
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_NAME)
          const exacta = await cache.match(clavePagina)
          if (esRespuestaHtml(exacta)) return exacta
          const descargas = await cache.match('/descargas')
          if (esRespuestaHtml(descargas)) return descargas
          const inicio = await cache.match('/')
          if (esRespuestaHtml(inicio)) return inicio
          return new Response('Sin conexión. Abre la app con internet al menos una vez para habilitar tus descargas.', {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          })
        }),
    )
    return
  }

  // Peticiones RSC / datos de navegación interna de Next.js: network-first,
  // nunca se guardan bajo el caché HTML para evitar mezclar payloads text/x-component
  // con documentos HTML; sin red devuelven 503 limpio para que Next.js haga
  // fallback automático a navegación HTML (resuelta por el bloque de arriba).
  const esRsc = url.searchParams.has('_rsc') || event.request.headers.get('RSC') === '1'
  if (esRsc) {
    event.respondWith(
      fetch(event.request).catch(() => new Response('Sin conexión', { status: 503 })),
    )
    return
  }

  event.respondWith(
    fetch(event.request)
      .then((resp) => {
        if (resp.ok && !resp.redirected && resp.status === 200) {
          const clon = resp.clone()
          caches.open(CACHE_NAME).then((c) => c.put(event.request, clon))
        }
        return resp
      })
      .catch(async () => {
        const enCache = await caches.match(event.request)
        return enCache || new Response('Sin conexión', { status: 503 })
      }),
  )
})

// Mensajes desde el cliente:
// - SKIP_WAITING: activar SW nuevo
// - CACHE_URLS: precachear rutas autenticadas (ej. /descargas) junto con sus chunks JS/CSS
self.addEventListener('message', (event) => {
  if (!event.data) return
  if (event.data.type === 'SKIP_WAITING') {
    self.skipWaiting()
  } else if (event.data.type === 'CACHE_URLS' && Array.isArray(event.data.urls)) {
    event.waitUntil(
      caches.open(CACHE_NAME).then((cache) =>
        Promise.allSettled(event.data.urls.map((u) => cachearConActivosHtml(cache, u))),
      ),
    )
  }
})

// Web Push
self.addEventListener('push', (event) => {
  if (!event.data) return

  let datos
  try {
    datos = event.data.json()
  } catch {
    datos = { title: 'ZR App', body: event.data.text() }
  }

  event.waitUntil(
    self.registration.showNotification(datos.title || 'ZR App', {
      body: datos.body || '',
      icon: '/icon-192.png',
      badge: '/badge-96.png',
      data: datos.payload || {},
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()

  const destino = event.notification.data?.exam_id
    ? `/examenes/${event.notification.data.exam_id}`
    : '/'

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((lista) => {
      for (const cliente of lista) {
        if ('focus' in cliente) {
          cliente.navigate(destino)
          return cliente.focus()
        }
      }
      return self.clients.openWindow(destino)
    }),
  )
})
