import { randomUUID } from 'node:crypto'
import { and, eq, isNull, lte, sql } from 'drizzle-orm'
import { person, pinEvent, session } from '@/db/schema'
import { locksAfter } from '@/idle-lock'
import { isPinFor, mayApprove, mostWrongTries, pinMatches } from '@/pin'
import { newCredential } from '../device'
import { isId } from './is-id'
import { roleOf, withLogin } from './person'
import { deviceOperation } from './store-operation'

export type OpenOwnerScreensResult =
  | { ok: true; sessionToken: string }
  | { ok: false; error: 'no-such-person' | 'pin-invalid' | 'pin-locked' }
  | { ok: false; error: 'pin-wrong'; triesLeft: number }

/**
 * Signs an Owner or Manager in on a Device by their PIN, until they leave it alone (ADR-0003). It is checked here and
 * not by the Device, whose word would open everything to whoever holds it.
 */
export const openOwnerScreens = deviceOperation(
  async ({ tx, actor, now }, { personId, pin }: { personId: string; pin: string }): Promise<OpenOwnerScreensResult> => {
    const refused = { ok: false, error: 'no-such-person' } as const
    if (!isId(personId)) return refused
    const thisPerson = eq(person.id, personId)
    // Tries at one PIN take turns, or many at once would all be counted as the first.
    await tx.select({ id: person.id }).from(person).where(thisPerson).for('update')
    const found = await tx.query.person.findFirst({
      with: withLogin,
      where: and(thisPerson, isNull(person.deactivatedAt)),
    })
    if (!found?.userId || !found.pinHash || !mayApprove(roleOf(found))) return refused
    if (found.pinLockedAt) return { ok: false, error: 'pin-locked' }
    if (!isPinFor(roleOf(found), pin)) return { ok: false, error: 'pin-invalid' }

    if (!(await pinMatches(pin, found.pinHash))) {
      const pinWrongTries = found.pinWrongTries + 1
      const triesLeft = mostWrongTries - pinWrongTries
      await tx.update(person).set({ pinWrongTries, pinLockedAt: triesLeft > 0 ? null : now }).where(thisPerson)
      if (triesLeft > 0) return { ok: false, error: 'pin-wrong', triesLeft }
      const { storeId, deviceId } = actor
      const lock = { id: randomUUID(), storeId, deviceId, personId, kind: 'locked' } as const
      await tx.insert(pinEvent).values({ ...lock, happenedAt: now, arrivedAt: now })
      return { ok: false, error: 'pin-locked' }
    }

    await tx.update(person).set({ pinWrongTries: 0 }).where(thisPerson)
    // Nothing else clears away the logins that locked by themselves.
    await tx.delete(session).where(and(eq(session.userId, found.userId), lte(session.locksAt, now)))
    const sessionToken = newCredential()
    await tx.insert(session).values({
      userId: found.userId,
      token: sessionToken,
      activeStoreId: actor.storeId,
      locksAt: locksAfter(now),
      // Only Better Auth reads this, and it goes by the real time.
      expiresAt: sql`now() + interval '7 days'`,
    })
    return { ok: true, sessionToken }
  },
)
