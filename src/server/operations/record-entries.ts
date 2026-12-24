import { eq, inArray, sql } from 'drizzle-orm'
import { sale, saleLine, sellingUnit, shift } from '@/db/schema'
import { isPersonHere } from './person'
import { mostWhole } from './entry-values'
import { parsePinEntry, type PinEntry, recordPinEvent } from './pin-entry'
import { parseSaleEntry, type SaleEntry } from './sale-entry'
import { type DeviceContext, deviceOperation } from './store-operation'

/** Anything a Device records. Each kind has its own way of being read and recorded. */
export type Entry = SaleEntry | PinEntry

export type EntryResult = { ok: true; arrivedAt: Date } | { ok: false; error: 'unreadable' }

const unreadable = { ok: false, error: 'unreadable' } as const

/**
 * Records what a Device sends from its queue. There is one result for each entry, in the same order. An entry that
 * was recorded before gets the result it got then, and changes nothing.
 */
export const recordEntries = deviceOperation(
  async (context, { entries }: { entries: unknown[] }): Promise<EntryResult[]> => {
    // Two sends from one Device take turns, so the second finds everything the first one recorded.
    await context.tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${context.actor.deviceId}, 0))`)

    const results: EntryResult[] = []
    for (const sent of entries) {
      results.push(await record(context, sent))
    }
    return results
  },
)

async function record(context: DeviceContext, sent: unknown): Promise<EntryResult> {
  const sale = parseSaleEntry(sent)
  if (sale) return recordSale(context, sale)
  const pin = parsePinEntry(sent)
  if (!pin) return unreadable
  const arrivedAt = await recordPinEvent(context, pin)
  return arrivedAt ? { ok: true, arrivedAt } : unreadable
}

async function recordSale({ tx, actor, now }: DeviceContext, entry: SaleEntry): Promise<EntryResult> {
  const [recorded] = await tx.select({ arrivedAt: sale.arrivedAt }).from(sale).where(eq(sale.id, entry.id))
  if (recorded) return { ok: true, arrivedAt: recorded.arrivedAt }

  if (entry.soldBy && !(await isPersonHere(tx, entry.soldBy))) return unreadable

  const { storeId, branchId, deviceId } = actor
  const units = await tx
    .select({ id: sellingUnit.id, size: sellingUnit.size })
    .from(sellingUnit)
    .where(inArray(sellingUnit.id, entry.lines.map((line) => line.sellingUnitId)))
  const sizes = new Map(units.map(({ id, size }) => [id, size]))

  const lines = entry.lines.map(({ sellingUnitId, count, priceCentavos }, index) => ({
    storeId,
    saleId: entry.id,
    place: index + 1,
    sellingUnitId,
    // Selling Units are never deleted, so one that is not here never was. It then counts as holding nothing.
    quantity: count * (sizes.get(sellingUnitId) ?? 0),
    priceCentavos,
    amountCentavos: count * priceCentavos,
  }))
  const totalCentavos = lines.reduce((total, { amountCentavos }) => total + amountCentavos, 0)
  if (lines.some(({ quantity }) => quantity === 0 || quantity > mostWhole)) return unreadable
  // Cash is the only way to pay so far, and no Device finishes a Sale before there is enough of it.
  if (totalCentavos > entry.cashReceivedCentavos) return unreadable

  const { id: shiftId, openedAt } = entry.shift
  await tx
    .insert(shift)
    .values({ id: shiftId, storeId, branchId, deviceId, openedAt: new Date(openedAt), arrivedAt: now })
    .onConflictDoNothing()
  await tx.insert(sale).values({
    id: entry.id,
    storeId,
    branchId,
    deviceId,
    shiftId,
    number: entry.number,
    soldAt: new Date(entry.soldAt),
    soldBy: entry.soldBy,
    arrivedAt: now,
    totalCentavos,
    cashReceivedCentavos: entry.cashReceivedCentavos,
  })
  await tx.insert(saleLine).values(lines)
  return { ok: true, arrivedAt: now }
}
