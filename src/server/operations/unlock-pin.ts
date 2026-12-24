import { randomUUID } from 'node:crypto'
import { and, eq, isNotNull, isNull } from 'drizzle-orm'
import { person, pinEvent } from '@/db/schema'
import { isId } from './is-id'
import { newRound } from './person'
import { ownerOperation } from './store-operation'

export type UnlockPinResult = { ok: true } | { ok: false; error: 'no-such-person' }

/** An Owner who has signed in lets someone try their PIN again. That may be themselves. */
export const unlockPin = ownerOperation(
  async ({ tx, actor, now }, { personId }: { personId: string }): Promise<UnlockPinResult> => {
    const refused = { ok: false, error: 'no-such-person' } as const
    if (!isId(personId)) return refused
    const thisPerson = and(eq(person.id, personId), isNull(person.deactivatedAt))
    const [found] = await tx.select({ id: person.id }).from(person).where(thisPerson)
    if (!found) return refused

    const unlocked = await tx.update(person).set(newRound).where(and(thisPerson, isNotNull(person.pinLockedAt)))
    // Unlocked already, perhaps by an earlier tap.
    if (!unlocked.rowCount) return { ok: true }

    const [you] = await tx.select({ id: person.id }).from(person).where(eq(person.userId, actor.userId))
    await tx.insert(pinEvent).values({
      id: randomUUID(),
      storeId: actor.storeId,
      personId,
      kind: 'unlocked',
      approvedBy: you?.id,
      happenedAt: now,
      arrivedAt: now,
    })
    return { ok: true }
  },
)
