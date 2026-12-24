import Dexie, { type Table } from 'dexie'
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { startAfreshAt } from '@/components/start-afresh'
import type { Catalogue, FetchCatalogueResult } from '@/server/operations'

/** How often a Device that is in use asks whether anything has changed. */
const refreshEvery = 60_000

/** A request that hangs would otherwise hold up every later one. */
const longestWait = 30_000

const catalogueKey = 'current'

/** What is kept on the Device. It is named after the Device, so registering again never shows an earlier Store's. */
class DeviceDatabase extends Dexie {
  /** The whole catalogue is one record, so that it is replaced all at once or not at all. */
  declare catalogue: Table<Catalogue, typeof catalogueKey>

  constructor(readonly deviceId: string) {
    super(`shop-os-${deviceId}`)
    this.version(1).stores({ catalogue: '' })
  }
}

/** Brings the copy up to date. Returns false when it could not. */
async function refresh(database: DeviceDatabase): Promise<boolean> {
  try {
    const have = (await database.catalogue.get(catalogueKey))?.version
    const query = new URLSearchParams({ device: database.deviceId, ...(have && { have }) })
    const response = await fetch(`/api/catalogue?${query}`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(longestWait),
    })
    // This browser has become another Device since the page was opened.
    if (response.status === 409) startAfreshAt('/sell')
    if (!response.ok) return false
    const fetched = (await response.json()) as FetchCatalogueResult
    if (fetched.changed) {
      const { version, storeName, products } = fetched
      await database.catalogue.put({ version, storeName, products }, catalogueKey)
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
  const copy = useLiveQuery(async () => (await database.catalogue.get(catalogueKey)) ?? null, [database])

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
