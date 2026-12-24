import { useSyncExternalStore } from 'react'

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
