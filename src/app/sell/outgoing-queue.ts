import type { Table } from 'dexie'
import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useEffect, useState } from 'react'
import { useRegularly } from '@/app/use-regularly'
import type { Entry, EntryResult, LeftOff, SaleEntry } from '@/server/operations'
import { askServer } from './ask-server'
import { type DeviceDatabase, onlyOne } from './device-database'

/** Few enough to get through on a poor connection. */
const mostSentAtOnce = 100

type NewEntry = Entry extends infer Kind ? (Kind extends Entry ? Omit<Kind, 'id'> : never) : never

/**
 * Records something on the Device and puts it in the queue, together with whatever else the work changes, all at once or
 * not at all. Anything a Device records goes through here, with or without internet (ADR-0002). Fails if the Device no
 * longer knows how far it had got, because another tab registered it for another Store or the browser cleared what it
 * kept. Nothing would then send what is recorded.
 */
export function recordWith<Result>(
  database: DeviceDatabase,
  alsoChanged: Table[],
  work: (leftOff: LeftOff, record: (entry: NewEntry) => Promise<unknown>) => Promise<Result>,
): Promise<Result> {
  return database.transaction('rw', [database.leftOff, database.queue, ...alsoChanged], async () => {
    const leftOff = await database.leftOff.get(onlyOne)
    if (!leftOff) throw new Error('This Device does not know its last Sale Number')
    return work(leftOff, (entry) => database.queue.add({ entry: { ...entry, id: crypto.randomUUID() } }))
  })
}

/** Records a Sale and returns its number. */
async function recordSale(
  database: DeviceDatabase,
  sale: Pick<SaleEntry, 'soldBy' | 'lines' | 'cashReceivedCentavos'>,
): Promise<number> {
  return recordWith(database, [], async (leftOff, record) => {
    const soldAt = new Date().toISOString()
    const number = leftOff.lastNumber + 1
    // A Shift opens by itself with the first Sale.
    const shift = leftOff.shift ?? { id: crypto.randomUUID(), openedAt: soldAt }
    await database.leftOff.put({ lastNumber: number, shift }, onlyOne)
    await record({ kind: 'sale', number, soldAt, shift, ...sale })
    return number
  })
}

/**
 * Sends everything that is waiting, oldest first. Something only leaves the queue once the server has recorded it.
 * Returns false when the server did not answer for all of it.
 */
async function sendWaiting(database: DeviceDatabase): Promise<boolean> {
  for (let sentTo = 0; ; ) {
    const waiting = await database.queue.where('place').above(sentTo).limit(mostSentAtOnce).toArray()
    const last = waiting.at(-1)
    if (!last) {
      if (sentTo > 0) await database.markInTouch()
      return true
    }

    const answer = await askServer<{ results: EntryResult[] }>(database.deviceId, '/api/entries', {
      send: { entries: waiting.map(({ entry }) => entry) },
    })
    if (!answer) return false
    // One the server could not read stays, so that it is never lost, and the ones after it still go.
    const recorded = waiting.filter((_, index) => answer.results[index]?.ok)
    await database.queue.bulkDelete(recorded.map(({ place }) => place))
    sentTo = last.place
  }
}

/** How much has not been sent yet. Not everything is a Sale. */
export type HowMuchWaiting = { sales: number; all: number }

/**
 * Sends what is waiting for as long as the screen is open. Returns how much that is, or undefined for the moment before
 * it is known, whether they got through the last time, and how to record a Sale, which is then sent at once.
 */
export function useOutgoingQueue(database: DeviceDatabase) {
  // Otherwise the browser may clear Sales that are still waiting when the phone runs short of space.
  useEffect(() => void navigator.storage?.persist().catch(() => {}), [])

  const [gotThrough, setGotThrough] = useState(true)
  const sendNow = useRegularly(useCallback(async () => setGotThrough(await sendWaiting(database)), [database]))
  return {
    waiting: useLiveQuery(
      async (): Promise<HowMuchWaiting> => ({
        sales: await database.queue.where('entry.kind').equals('sale').count(),
        all: await database.queue.count(),
      }),
      [database],
    ),
    gotThrough,
    sendNow,
    async recordSale(sale: Parameters<typeof recordSale>[1]) {
      const number = await recordSale(database, sale)
      void sendNow()
      return number
    },
  }
}
