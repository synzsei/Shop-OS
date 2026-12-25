import { and, eq, gt } from 'drizzle-orm'
import { enterAsPerson } from '@/db/client'
import { member, session } from '@/db/schema'
import { locksAfter } from '@/idle-lock'
import type { Deps } from './deps'
import { isFromDevice } from './device'

/** An Owner or Manager who has signed in, whether or not they have a Store yet. */
export type Login = {
  userId: string
  sessionId: string
  /** On a Device a login ends once nobody is using it (ADR-0003), whether a PIN or a password began it. */
  locksWhenIdle: boolean
  storeActor: StoreActor | null
}

/** A person acting in the Store their session is in. Only this and a `DeviceActor` can say which Store is current. */
export type StoreActor = {
  userId: string
  sessionId: string
  storeId: string
  role: (typeof member.$inferSelect)['role']
}

/** Works out who is asking from their session cookie alone. Nothing else in a request can name a Store. */
export async function loginFrom({ auth, db, now }: Deps, headers: Headers): Promise<Login | null> {
  const found = await auth.api.getSession({ headers })
  if (!found) return null

  const { id: sessionId, userId, activeOrganizationId: chosenStoreId, locksAt } = found.session
  // One without a time to lock is from before this browser became a Device.
  if (locksAt ? locksAt <= now() : isFromDevice(headers)) return null
  const memberships = await db.transaction(async (tx) => {
    await enterAsPerson(tx, userId)
    return tx
      .select({ storeId: member.storeId, role: member.role })
      .from(member)
      .where(eq(member.userId, userId))
      .orderBy(member.createdAt)
  })
  // A session that has not chosen a Store, or has lost its place there, is in the first one the person joined.
  const membership = memberships.find(({ storeId }) => storeId === chosenStoreId) ?? memberships[0]

  return {
    userId,
    sessionId,
    locksWhenIdle: Boolean(locksAt),
    storeActor: membership ? { userId, sessionId, ...membership } : null,
  }
}

/** Puts off the locking of a login, because the person is still there. Returns false if it was already too late. */
export async function keepOpen({ db, now }: Deps, { sessionId, locksWhenIdle }: Login): Promise<boolean> {
  if (!locksWhenIdle) return true
  const time = now()
  const kept = await db
    .update(session)
    .set({ locksAt: locksAfter(time) })
    .where(and(eq(session.id, sessionId), gt(session.locksAt, time)))
  return Boolean(kept.rowCount)
}
