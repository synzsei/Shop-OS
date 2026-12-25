'use client'

import { type ReactNode, useLayoutEffect, useState } from 'react'
import { authRequest } from '@/components/auth-request'
import { forgetActive, idleLeft, markActive } from '@/components/last-active'
import { startAfreshAt } from '@/components/start-afresh'

/** How often the server is told that someone is there. It never locks sooner than this page does. */
const tellEvery = 30_000

/** A laptop's timers may stand still while it sleeps, so the time is looked at more often than it needs to be. */
const lookEvery = 10_000

const signsOfUse = ['pointerdown', 'pointermove', 'keydown', 'input', 'wheel', 'scroll'] as const

/**
 * Shows an owner screen for as long as somebody is using it, then signs out and goes to the selling screen. The server
 * locks by itself too, for a page that was closed or cannot reach it.
 */
export function WhileInUse({ children }: { children: ReactNode }) {
  const [locked, setLocked] = useState(false)

  // Before anything is painted, so that an old screen is not even seen for a moment.
  useLayoutEffect(() => {
    let done = false
    let checking: ReturnType<typeof setTimeout> | undefined
    let telling: ReturnType<typeof setTimeout> | undefined
    let toldAt = 0

    function lock() {
      if (done) return
      stop()
      forgetActive()
      // Taken away at once, because the next page may be slow to come.
      setLocked(true)
      void authRequest('/sign-out')
      startAfreshAt('/sell')
    }

    /** Locks if it is time, and otherwise looks again when it would be. */
    function check() {
      clearTimeout(checking)
      const left = idleLeft()
      if (left <= 0) lock()
      else checking = setTimeout(check, Math.min(left, lookEvery))
    }

    async function tell() {
      telling = undefined
      toldAt = Date.now()
      const response = await fetch('/api/owner-screens/keep-open', { method: 'POST' }).catch(() => null)
      // Locked already, by the server or in another tab.
      if (response?.status === 401) lock()
    }

    function noteUse() {
      markActive()
      telling ??= setTimeout(tell, Math.max(0, toldAt + tellEvery - Date.now()))
    }

    function onUse() {
      // A phone that slept has not looked at the time since, and a touch must not open it again.
      if (idleLeft() <= 0) lock()
      else noteUse()
    }

    function onReturn() {
      if (document.visibilityState !== 'hidden') check()
    }

    function stop() {
      done = true
      clearTimeout(checking)
      clearTimeout(telling)
      for (const sign of signsOfUse) window.removeEventListener(sign, onUse, true)
      document.removeEventListener('visibilitychange', onReturn)
      window.removeEventListener('pageshow', onReturn)
      window.removeEventListener('storage', check)
    }

    // Going back or forward can bring this screen up again without asking the server.
    check()
    if (done) return
    noteUse()
    for (const sign of signsOfUse) window.addEventListener(sign, onUse, { capture: true, passive: true })
    document.addEventListener('visibilitychange', onReturn)
    window.addEventListener('pageshow', onReturn)
    // Another tab has been used, or has signed out.
    window.addEventListener('storage', check)
    return stop
  }, [])

  return locked ? null : children
}
