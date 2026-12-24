import { eq } from 'drizzle-orm'
import { person, user } from '@/db/schema'
import { isPinFor } from '@/pin'
import { type NameError, parseName } from './name-input'
import { withNewPin } from './person'
import { storeOperation } from './store-operation'

export type SetOwnPinResult = { ok: true } | { ok: false; error: SetOwnPinError }
export type SetOwnPinError = NameError | 'pin-invalid'

/** An Owner or Manager chooses the PIN they use at a Device, and the name that a Device shows for them. */
export const setOwnPin = storeOperation(
  async ({ tx, actor, now }, input: { name: string; pin: string }): Promise<SetOwnPinResult> => {
    const named = parseName(input.name)
    if (!named.ok) return named
    if (!isPinFor(actor.role, input.pin)) return { ok: false, error: 'pin-invalid' }

    await tx.update(user).set({ name: named.name, updatedAt: now }).where(eq(user.id, actor.userId))
    await tx.update(person).set(await withNewPin(input.pin)).where(eq(person.userId, actor.userId))
    return { ok: true }
  },
)
