import { createHash } from 'node:crypto'
import { desc, eq, isNull, max, sql } from 'drizzle-orm'
import { product, sale, sellingUnit, shift, store } from '@/db/schema'
import type { Role } from '@/pin'
import { activeStaff, chosenName, roleOf } from './person'
import type { SaleEntry } from './sale-entry'
import { type DeviceContext, deviceOperation } from './store-operation'

/** Someone who may sell, with what a Device needs to check their PIN without the server (ADR-0003). */
export type DevicePerson = {
  id: string
  /** Null for an Owner or Manager who has not given one. They have no PIN yet either. */
  name: string | null
  role: Role
  /** Changes when they are given a new PIN. */
  pinId: string | null
  pinHash: string | null
  /** Which round of tries the PIN is in, as the server knows it. */
  pinRound: number
  pinLocked: boolean
}

/** What a Device sells from. It never has a cost in it, because anyone at the Device could read it (ADR-0005). */
export type Catalogue = {
  /** Changes when anything else here does. */
  version: string
  storeName: string
  /** How many days the Device may go on selling without the server. */
  offlineLimitDays: number
  /** Who may sell. */
  people: DevicePerson[]
  products: {
    id: string
    name: string
    category: string | null
    sellingUnits: { id: string; size: number; priceCentavos: number }[]
  }[]
}

/**
 * How far the Device's own Sales had got, as far as the server knows. A browser can clear what a Device keeps and
 * still be that Device, and it must then go on from here and not number its Sales from 1 again.
 */
export type LeftOff = { lastNumber: number; shift: SaleEntry['shift'] | null }

export type FetchCatalogueResult = { changed: false } | ({ changed: true; leftOff: LeftOff } & Catalogue)

/**
 * The whole catalogue that is for sale, unless the version the Device already has is still right. Devices ask often,
 * and many pay for their data.
 */
export const fetchCatalogue = deviceOperation(
  async (context, { have }: { have: string | null }): Promise<FetchCatalogueResult> => {
    const { tx } = context
    const [current] = await tx
      .select({ storeName: store.name, offlineLimitDays: store.offlineLimitDays })
      .from(store)
    if (!current) throw new Error('The current Store does not exist')
    const products = await tx.query.product.findMany({
      columns: { id: true, name: true, category: true },
      with: {
        sellingUnits: {
          columns: { id: true, size: true, priceCentavos: true },
          orderBy: [sellingUnit.size, sellingUnit.id],
        },
      },
      where: isNull(product.hiddenAt),
      orderBy: [sql`lower(${product.name})`, product.id],
    })

    const people = (await activeStaff(tx)).map(
      (person): DevicePerson => ({
        id: person.id,
        name: chosenName(person),
        role: roleOf(person),
        pinId: person.pinId,
        pinHash: person.pinHash,
        pinRound: person.pinRound,
        pinLocked: person.pinLockedAt !== null,
      }),
    )

    const content = { ...current, people, products }
    const version = createHash('sha256').update(JSON.stringify(content)).digest('hex')
    if (version === have) return { changed: false }
    return { changed: true, version, leftOff: await findLeftOff(context), ...content }
  },
)

async function findLeftOff({ tx, actor }: DeviceContext): Promise<LeftOff> {
  const [last] = await tx.select({ number: max(sale.number) }).from(sale).where(eq(sale.deviceId, actor.deviceId))
  // Nothing closes a Shift yet, so the latest one is still open.
  const [open] = await tx
    .select({ id: shift.id, openedAt: shift.openedAt })
    .from(shift)
    .where(eq(shift.deviceId, actor.deviceId))
    .orderBy(desc(shift.openedAt))
    .limit(1)
  return { lastNumber: last?.number ?? 0, shift: open ? { id: open.id, openedAt: open.openedAt.toISOString() } : null }
}
