import { useCallback } from 'react'
import type { EntryResult, SaleEntry } from '@/server/operations'
import { askServer } from './ask-server'
import { type DeviceDatabase, onlyOne } from './device-database'
import { useRegularly } from './use-regularly'

/** Few enough to get through on a poor connection. */
const mostSentAtOnce = 100

/**
 * Records a Sale on the Device and puts it in the queue, all at once or not at all. This is the only way a Sale is
 * recorded, with or without internet (ADR-0002). Returns its number.
 */
async function recordSale(
  database: DeviceDatabase,
  sale: Pick<SaleEntry, 'lines' | 'cashReceivedCentavos'>,
): Promise<number> {
  return database.transaction('rw', database.leftOff, database.queue, async () => {
    const leftOff = await database.leftOff.get(onlyOne)
    const soldAt = new Date().toISOString()
    const number = (leftOff?.number ?? 0) + 1
    // A Shift opens by itself with the first Sale.
    const shift = leftOff?.shift ?? { id: crypto.randomUUID(), openedAt: soldAt }
    await database.leftOff.put({ number, shift }, onlyOne)
    await database.queue.add({ entry: { kind: 'sale', id: crypto.randomUUID(), number, soldAt, shift, ...sale } })
    return number
  })
}

/** Sends everything that is waiting, oldest first. Something only leaves the queue once the server has recorded it. */
async function sendWaiting(database: DeviceDatabase): Promise<void> {
  for (let sentTo = 0; ; ) {
    const waiting = await database.queue.where('place').above(sentTo).limit(mostSentAtOnce).toArray()
    const last = waiting.at(-1)
    if (!last) return

    const answer = await askServer<{ results: EntryResult[] }>(database.deviceId, '/api/entries', {
      send: { entries: waiting.map(({ entry }) => entry) },
    })
    if (!answer) return
    // One the server could not read stays, so that it is never lost, and the ones after it still go.
    const recorded = waiting.filter((_, index) => answer.results[index]?.ok)
    await database.queue.bulkDelete(recorded.map(({ place }) => place))
    sentTo = last.place
  }
}

/** Sends what is waiting for as long as the screen is open. Returns how to record a Sale, which is then sent at once. */
export function useOutgoingQueue(database: DeviceDatabase) {
  const sendNow = useRegularly(useCallback(() => sendWaiting(database), [database]))
  return async (sale: Parameters<typeof recordSale>[1]) => {
    const number = await recordSale(database, sale)
    void sendNow()
    return number
  }
}
