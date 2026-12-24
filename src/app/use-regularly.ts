import { useEffect, useMemo } from 'react'

/** How often a page that is in use does something without being asked to. */
const workEvery = 60_000

/** Never does the work twice at once. Asked for again meanwhile, it is done once more afterwards. */
function onceAtATime(work: () => Promise<void>) {
  let working = false
  let askedFor = false
  return async () => {
    askedFor = true
    if (working) return
    working = true
    try {
      while (askedFor) {
        askedFor = false
        await work()
      }
    } finally {
      working = false
    }
  }
}

/**
 * Does the work now, every minute, and as soon as the internet or the person comes back, for as long as the screen is
 * open. Returns a way to have it done at once. The work must be the same function each time.
 */
export function useRegularly(work: () => Promise<void>): () => Promise<void> {
  const doNow = useMemo(() => onceAtATime(work), [work])

  useEffect(() => {
    const doUnlessHidden = () => {
      if (document.visibilityState !== 'hidden') void doNow()
    }
    doUnlessHidden()
    const timer = setInterval(doUnlessHidden, workEvery)
    // Even if another window covers this one, because what is waiting should not wait for a person.
    const doOnline = () => void doNow()
    window.addEventListener('online', doOnline)
    document.addEventListener('visibilitychange', doUnlessHidden)
    return () => {
      clearInterval(timer)
      window.removeEventListener('online', doOnline)
      document.removeEventListener('visibilitychange', doUnlessHidden)
    }
  }, [doNow])

  return doNow
}
