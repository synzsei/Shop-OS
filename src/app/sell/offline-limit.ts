import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useState } from 'react'
import { useRegularly } from '@/app/use-regularly'
import { type DeviceDatabase, onlyOne } from './device-database'

const hour = 60 * 60 * 1000
const day = 24 * hour

/** The day offline that a warning starts on, unless the Owner's limit is shorter still. */
const warnOnDay = 3

/** Whether new Sales have stopped, and when they will if that is soon enough to warn of. */
function standingAt(now: number, lastInTouch: number, limitDays: number) {
  const stopsAt = lastInTouch + limitDays * day
  // With a limit of one day that day is the last, but a Device in touch every minute must not be warned.
  const warnFrom = lastInTouch + Math.max((Math.min(warnOnDay, limitDays) - 1) * day, hour)
  const stopped = now >= stopsAt
  return { stopped, warnOf: now >= warnFrom && !stopped ? new Date(stopsAt) : null }
}

/**
 * How this Device stands with the limit on selling offline (ADR-0002), by its own clock. The limit only stops new Sales.
 * `stoppedNow` works it out at this very moment, because the rest may be a minute old.
 */
export function useOfflineLimit(database: DeviceDatabase, limitDays: number) {
  const [now, setNow] = useState(() => Date.now())
  const lookAgain = useRegularly(useCallback(async () => setNow(Date.now()), []))
  // A Device that has never been in touch has nothing to sell yet.
  const lastInTouch = useLiveQuery(async () => (await database.inTouch.get(onlyOne))?.at, [database])
  const standing = (time: number) => standingAt(time, lastInTouch ?? time, limitDays)

  return {
    ...standing(now),
    stoppedNow() {
      void lookAgain()
      return standing(Date.now()).stopped
    },
  }
}
