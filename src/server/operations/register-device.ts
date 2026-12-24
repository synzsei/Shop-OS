import { count, eq } from 'drizzle-orm'
import type { Tx } from '@/db/client'
import { branch, device, session } from '@/db/schema'
import { hashDeviceCredential, newDeviceCredential } from '../device'
import { storeOperation } from './store-operation'

const longestName = 100

export type RegisterDeviceResult = { ok: true; credential: string } | { ok: false; error: RegisterDeviceError }
export type RegisterDeviceError = 'name-missing' | 'name-too-long' | 'signed-out'

/**
 * Registers what the person is holding for selling, and ends the session they did it with, so that they are not
 * left signed in on it (ADR-0003). The credential is given once and cannot be looked up again.
 */
export const registerDevice = storeOperation(
  async ({ tx, actor, now }, input: { name: string }): Promise<RegisterDeviceResult> => {
    const name = input.name.trim()
    if (!name) return { ok: false, error: 'name-missing' }
    if (name.length > longestName) return { ok: false, error: 'name-too-long' }

    // A second tap waits here, and then finds that the first one ended the session.
    const ended = await tx.delete(session).where(eq(session.id, actor.sessionId))
    if (!ended.rowCount) return { ok: false, error: 'signed-out' }

    // A Store has one Branch for now.
    const [sellingAt] = await tx.select({ branchId: branch.id }).from(branch)
    if (!sellingAt) throw new Error('The current Store has no Branch')

    const credential = newDeviceCredential()
    await insertWithNextPrefix(tx, {
      storeId: actor.storeId,
      branchId: sellingAt.branchId,
      name,
      credentialHash: hashDeviceCredential(credential),
      registeredBy: actor.userId,
      registeredAt: now,
    })
    return { ok: true, credential }
  },
)

async function insertWithNextPrefix(tx: Tx, details: Omit<typeof device.$inferInsert, 'prefix'>) {
  for (;;) {
    // Devices are never deleted, so counting them gives a prefix that no earlier one had.
    const [devices] = await tx.select({ count: count() }).from(device)
    const added = await tx
      .insert(device)
      .values({ ...details, prefix: prefixNumber((devices?.count ?? 0) + 1) })
      .onConflictDoNothing({ target: [device.storeId, device.prefix] })
    if (added.rowCount) return
    // Another Device took that prefix a moment ago. It is in the next count.
  }
}

/** A to Z, then AA, AB and so on, like the columns of a spreadsheet. */
function prefixNumber(n: number): string {
  const last = String.fromCharCode(65 + ((n - 1) % 26))
  return n <= 26 ? last : prefixNumber(Math.floor((n - 1) / 26)) + last
}
