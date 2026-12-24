import { randomUUID } from 'node:crypto'
import { person } from '@/db/schema'
import { hashPin, isPinFor } from '@/pin'
import { type NameError, parseName } from './name-input'
import { ownerOperation } from './store-operation'

export type AddCashierResult = { ok: true; personId: string } | { ok: false; error: AddCashierError }
export type AddCashierError = NameError | 'pin-invalid'

export const addCashier = ownerOperation(
  async ({ tx, actor, now }, input: { name: string; pin: string }): Promise<AddCashierResult> => {
    const named = parseName(input.name)
    if (!named.ok) return named
    if (!isPinFor('cashier', input.pin)) return { ok: false, error: 'pin-invalid' }

    const personId = randomUUID()
    const pinHash = await hashPin(input.pin)
    await tx.insert(person).values({ id: personId, storeId: actor.storeId, name: named.name, pinHash, createdAt: now })
    return { ok: true, personId }
  },
)
