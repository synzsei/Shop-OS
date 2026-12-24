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
