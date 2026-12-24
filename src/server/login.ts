import { eq } from 'drizzle-orm'
import { enterAsPerson } from '@/db/client'
import { member } from '@/db/schema'
import type { Deps } from './deps'

/** An Owner or Manager who has signed in, whether or not they have a Store yet. */
export type Login = {
  userId: string
  sessionId: string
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
export async function loginFrom({ auth, db }: Pick<Deps, 'auth' | 'db'>, headers: Headers): Promise<Login | null> {
  const found = await auth.api.getSession({ headers })
  if (!found) return null

  const { id: sessionId, userId, activeOrganizationId: chosenStoreId } = found.session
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

  return { userId, sessionId, storeActor: membership ? { userId, sessionId, ...membership } : null }
}
