/**
 * Opens the app without internet. The pages themselves keep what this hands out (src/app/kept-screens.ts), each screen
 * in a cache of its own together with the files it needs. Everything else goes to the server as if this were not here.
 */

/** With a kept copy at hand, a person at a counter does not wait longer than this for a poor connection. */
const longestWait = 4_000

const cacheOf = (screen) => `screen ${screen}`

const keptScreen = (screen) => caches.match(screen, { cacheName: cacheOf(screen), ignoreVary: true })

// Their names change whenever they do, so a kept one is never out of date.
const file = async (request) => (await caches.match(request, { ignoreVary: true })) ?? fetch(request)

const after = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds))

/** Fails unless everything the page needs is at hand, because a page without its scripts shows nothing. */
async function wholePage(response) {
  const html = await response.clone().text()
  const files = new Set(html.match(/\/_next\/static\/[^"'\\\s<>()&]+/g))
  const answers = await Promise.all([...files].map(file))
  if (!answers.every(({ ok }) => ok)) throw new Error('Part of the page is missing')
  return response
}

async function sellingScreen(request) {
  const asked = fetch(request)
  const kept = await keptScreen('/sell')
  if (!kept) return asked
  const whole = asked.then(async (response) => {
    if (response.ok) return wholePage(response)
    // Sent elsewhere, because this browser is no longer a Device.
    if (response.type === 'opaqueredirect') await caches.delete(cacheOf('/sell'))
    return response.status < 500 ? response : null
  })
  return (await Promise.race([whole.catch(() => null), after(longestWait)])) ?? kept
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
  else if (pathname.startsWith('/_next/static/')) event.respondWith(file(request))
})
