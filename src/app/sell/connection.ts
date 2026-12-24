import { useSyncExternalStore } from 'react'

function onChange(tell: () => void) {
  window.addEventListener('online', tell)
  window.addEventListener('offline', tell)
  return () => {
    window.removeEventListener('online', tell)
    window.removeEventListener('offline', tell)
  }
}

/** Whether the browser has any network at all. Having one does not mean that the server can be reached. */
export const useHasNetwork = () => useSyncExternalStore(onChange, () => navigator.onLine, () => true)

const never = () => () => {}

/**
 * Whether Sales may be made offline in this browser. iPhones and iPads may lose what a web app keeps on them (ADR-0002).
 * An iPad says that it is a Mac, but no Mac has a touch screen.
 */
export const maySellOfflineHere = () =>
  !/iPhone|iPad|iPod/.test(navigator.userAgent) &&
  !(/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)

/** The same for what is on the screen. It is true for a moment at first, because the server cannot tell. */
export const useMaySellOffline = () => useSyncExternalStore(never, maySellOfflineHere, () => true)
