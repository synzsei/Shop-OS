import Dexie, { type Table } from 'dexie'
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import type { Catalogue, FetchCatalogueResult } from '@/server/operations'

/** How often a Device that is in use asks whether anything has changed. */
const refreshEvery = 60_000

const only = 'current'

/** What is kept on the Device. It is named after the Device, so registering again never shows an earlier Store's. */
class DeviceDatabase extends Dexie {
  /** The whole catalogue is one record, so that it is replaced all at once or not at all. */
  declare catalogue: Table<Catalogue, typeof only>

  constructor(deviceId: string) {
    super(`shop-os-${deviceId}`)
    this.version(1).stores({ catalogue: '' })
  }
}

/** Brings the copy up to date. Returns false when it could not. */
async function refresh(database: DeviceDatabase): Promise<boolean> {
  try {
    const have = (await database.catalogue.get(only))?.version
    const response = await fetch(`/api/catalogue${have ? `?have=${have}` : ''}`, { cache: 'no-store' })
    if (!response.ok) return false
    const fetched = (await response.json()) as FetchCatalogueResult
    if (fetched.changed) {
      const { version, storeName, products } = fetched
      await database.catalogue.put({ version, storeName, products }, only)
    }
    return true
  } catch {
    return false
  }
}

/**
 * The Device's own copy of the catalogue, kept up to date for as long as the screen is open and there is internet.
 * The copy is null when there is none yet, and undefined for the moment before that is known.
 */
export function useCatalogueCopy(deviceId: string) {
  const [database] = useState(() => new DeviceDatabase(deviceId))
  const [upToDate, setUpToDate] = useState(true)
  const copy = useLiveQuery(async () => (await database.catalogue.get(only)) ?? null, [database])

  useEffect(() => {
    let left = false
    let refreshing = false

    async function refreshNow() {
      if (refreshing || document.visibilityState === 'hidden') return
      refreshing = true
      const worked = await refresh(database)
      refreshing = false
      if (!left) setUpToDate(worked)
    }

    void refreshNow()
    const timer = setInterval(refreshNow, refreshEvery)
    window.addEventListener('online', refreshNow)
    document.addEventListener('visibilitychange', refreshNow)
    return () => {
      left = true
      clearInterval(timer)
      window.removeEventListener('online', refreshNow)
      document.removeEventListener('visibilitychange', refreshNow)
    }
  }, [database])

  return { copy, upToDate }
}
