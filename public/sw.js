const PREFIX = 'rezept-app-'
const CACHE = PREFIX + '__VERSION__'
const FILES = [/*__FILES__*/]
// Die Texterkennung ist 5 MB groß und ändert sich fast nie. Sie wird erst bei der ersten Benutzung geladen
// und übersteht App-Updates. Ändert sich ihre Version, hier die Zahl erhöhen.
const OCR_CACHE = 'rezept-ocr-1'

async function ocrFile(request) {
  const cache = await caches.open(OCR_CACHE)
  const hit = await cache.match(request)
  if (hit) return hit
  const response = await fetch(request)
  if (response.ok) await cache.put(request, response.clone())
  return response
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => /^rezept-(app|ocr)-/.test(key) && key !== CACHE && key !== OCR_CACHE).map((key) => caches.delete(key)),
      ))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return
  if (new URL(request.url).pathname.includes('/ocr/')) return event.respondWith(ocrFile(request))
  // Seite: zuerst frisch aus dem Netz, bei schlechtem Empfang nach 2,5 Sekunden die gespeicherte.
  // Übrige Dateien: zuerst gespeichert.
  event.respondWith(
    request.mode === 'navigate'
      ? fetch(request, { signal: AbortSignal.timeout(2500) }).catch(async () => (await caches.match('./')) ?? Response.error())
      : caches.match(request).then((hit) => hit ?? fetch(request)),
  )
})
