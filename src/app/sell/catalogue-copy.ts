import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useState } from 'react'
import { useRegularly } from '@/app/use-regularly'
import type { FetchCatalogueResult } from '@/server/operations'
import { askServer } from './ask-server'
import { type DeviceDatabase, onlyOne } from './device-database'

/** Brings the copy up to date. Returns false when it could not. */
async function refresh(database: DeviceDatabase): Promise<boolean> {
  try {
    // Without knowing how far it had got, the Device has to ask for everything again.
    const have = (await database.leftOff.get(onlyOne)) && (await database.catalogue.get(onlyOne))?.version
    const fetched = await askServer<FetchCatalogueResult>(database.deviceId, '/api/catalogue', {
      query: have ? { have } : {},
    })
    if (!fetched) return false
    // With something waiting, only an answer about that counts as being in touch.
    if ((await database.queue.count()) === 0) await database.markInTouch()
    if (!fetched.changed) return true

    const { version, storeName, offlineLimitDays, people, products, leftOff } = fetched
    await database.transaction('rw', database.catalogue, database.leftOff, async () => {
      await database.catalogue.put({ version, storeName, offlineLimitDays, people, products }, onlyOne)
      // What the Device kept itself is never behind. Only one that lost it learns something here.
      const kept = await database.leftOff.get(onlyOne)
      const lastNumber = Math.max(kept?.lastNumber ?? 0, leftOff.lastNumber)
      await database.leftOff.put({ lastNumber, shift: kept?.shift ?? leftOff.shift }, onlyOne)
    })
    return true
  } catch {
    return false
  }
}

/**
 * The Device's own copy of the catalogue, kept up to date for as long as the screen is open and there is internet.
 * The copy is null when there is none yet, and undefined for the moment before that is known. `checkNow` returns
 * whether the server could be reached.
 */
export function useCatalogueCopy(database: DeviceDatabase) {
  const [upToDate, setUpToDate] = useState(true)
  const copy = useLiveQuery(async () => (await database.catalogue.get(onlyOne)) ?? null, [database])
  const checkNow = useCallback(async () => {
    const reached = await refresh(database)
    setUpToDate(reached)
    return reached
  }, [database])
  useRegularly(useCallback(async () => void (await checkNow()), [checkNow]))
  return { copy, upToDate, checkNow }
}
