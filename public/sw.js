/**
 * Opens the app without internet. The pages themselves keep what this hands out (src/app/kept-screens.ts), each screen
 * in a cache of its own together with the files it needs. Everything else goes to the server as if this were not here.
 */

/** With a kept copy at hand, a person at a counter does not wait longer than this for a poor connection. */
const longestWait = 4_000

const keptScreen = (screen) => caches.match(screen, { cacheName: `screen ${screen}`, ignoreVary: true })

const after = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds))

async function sellingScreen(request) {
  const kept = await keptScreen('/sell')
  const asked = fetch(request).then(async (response) => {
    // Sent elsewhere, because this browser is no longer a Device.
    if (response.type === 'opaqueredirect') await caches.delete('screen /sell')
    return response
  })
  if (!kept) return asked
  const answer = await Promise.race([asked.catch(() => null), after(longestWait)])
  return answer && answer.status < 500 ? answer : kept
}

async function openScreen(request) {
  try {
    return await (new URL(request.url).pathname === '/sell' ? sellingScreen(request) : fetch(request))
  } catch {
    return (await keptScreen('/offline')) ?? Response.error()
  }
}

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

self.addEventListener('fetch', (event) => {
  const { request } = event
  const { origin, pathname } = new URL(request.url)
  if (origin !== self.location.origin || request.method !== 'GET') return
  if (request.mode === 'navigate') event.respondWith(openScreen(request))
  // Their names change whenever they do, so a kept one is never out of date.
  else if (pathname.startsWith('/_next/static/')) {
    event.respondWith(caches.match(request, { ignoreVary: true }).then((kept) => kept ?? fetch(request)))
  }
})
