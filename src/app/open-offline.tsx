'use client'

import { useEffect } from 'react'
import { keepScreen } from './kept-screens'

/** Has the browser open the app without internet, if only to say what needs it. */
export function OpenOffline() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return
    navigator.serviceWorker.register('/sw.js').catch(() => {})
    void keepScreen('/offline')
  }, [])
  return null
}
