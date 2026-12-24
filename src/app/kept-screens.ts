/** The screens that open without internet. The service worker, public/sw.js, looks for them under the same names. */
type KeptScreen = '/sell' | '/offline'

const cacheOf = (screen: KeptScreen) => `screen ${screen}`

const filesNamedIn = (html: string) => new Set(html.match(/\/_next\/static\/[^"'\\\s<>()&]+/g))

/**
 * Keeps the latest version of a screen on the Device with every file it needs, for the service worker to open without
 * internet. If it is cut off, the version kept before still works. Files have no lasting names in development, so
 * nothing is kept there.
 */
export async function keepScreen(screen: KeptScreen): Promise<void> {
  if (process.env.NODE_ENV !== 'production' || !('caches' in window)) return
  try {
    // One tab at a time, or one could throw away the files that another has just kept.
    await navigator.locks.request(cacheOf(screen), async () => {
      const response = await fetch(screen)
      if (!response.ok || response.redirected) return
      const needed = filesNamedIn(await response.clone().text())
      const cache = await caches.open(cacheOf(screen))
      const kept = new Map(
        (await cache.keys()).map((request) => {
          const { pathname, search } = new URL(request.url)
          return [pathname + search, request]
        }),
      )
      await cache.addAll([...needed].filter((file) => !kept.has(file)))
      await cache.put(screen, response)
      for (const [file, request] of kept) {
        if (file !== screen && !needed.has(file)) await cache.delete(request)
      }
    })
  } catch {
    // There is no internet, or no room. It is tried again the next time a page is opened.
  }
}

export async function forgetScreen(screen: KeptScreen): Promise<void> {
  if ('caches' in window) await caches.delete(cacheOf(screen)).catch(() => {})
}

export async function isKept(screen: KeptScreen): Promise<boolean> {
  return 'caches' in window && caches.has(cacheOf(screen))
}
