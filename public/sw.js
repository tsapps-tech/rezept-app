const PREFIX = 'rezept-app-'
const CACHE = PREFIX + '__VERSION__'
const FILES = [/*__FILES__*/]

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
        keys.filter((key) => key.startsWith(PREFIX) && key !== CACHE).map((key) => caches.delete(key)),
      ))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return
  // Seite: zuerst frisch aus dem Netz, bei schlechtem Empfang nach 2,5 Sekunden die gespeicherte.
  // Übrige Dateien: zuerst gespeichert.
  event.respondWith(
    request.mode === 'navigate'
      ? fetch(request, { signal: AbortSignal.timeout(2500) }).catch(async () => (await caches.match('./')) ?? Response.error())
      : caches.match(request).then((hit) => hit ?? fetch(request)),
  )
})
