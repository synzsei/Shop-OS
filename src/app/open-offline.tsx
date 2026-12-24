'use client'

import { useKeptScreen } from './kept-screens'

/** Has the browser open the app without internet, if only to say what needs it. */
export function OpenOffline() {
  useKeptScreen('/offline')
  return null
}
