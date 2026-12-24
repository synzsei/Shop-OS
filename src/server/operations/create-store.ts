import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { enterAsPerson, enterStore } from '@/db/client'
import { branch, member, person, session, store, user } from '@/db/schema'
import type { Deps } from '../deps'
import type { Login } from '../login'
import { type NameError, parseName } from './name-input'

export type CreateStoreResult = { ok: true } | { ok: false; error: CreateStoreError }
export type CreateStoreError = NameError | 'already-has-store'

/** Creates a Store with its first Branch, makes the person its Owner and puts their session in it. */
export async function createStore(
  { db, now }: Deps,
  login: Login,
  input: { name: string },
): Promise<CreateStoreResult> {
  const named = parseName(input.name)
  if (!named.ok) return named
  const { name } = named

  const storeId = randomUUID()
  const createdAt = now()

  return db.transaction(async (tx) => {
    // Holding the person's row makes a second tap wait here, and then find the Store the first one made.
    await tx.select({ id: user.id }).from(user).where(eq(user.id, login.userId)).for('update')
    await enterAsPerson(tx, login.userId)
    const [existing] = await tx.select({ id: member.id }).from(member).where(eq(member.userId, login.userId)).limit(1)
    if (existing) return { ok: false, error: 'already-has-store' }

    await enterStore(tx, storeId)
    await tx.insert(store).values({ id: storeId, name, slug: storeId, createdAt })
    await tx.insert(member).values({ storeId, userId: login.userId, role: 'owner', createdAt })
    await tx.insert(person).values({ storeId, userId: login.userId, createdAt })
    await tx.insert(branch).values({ storeId, createdAt })
    await tx.update(session).set({ activeStoreId: storeId }).where(eq(session.id, login.sessionId))
    return { ok: true }
  })
}
