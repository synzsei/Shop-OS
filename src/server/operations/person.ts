import { randomUUID } from 'node:crypto'
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { PgUpdateSetSource } from 'drizzle-orm/pg-core'
import type { Tx } from '@/db/client'
import { person } from '@/db/schema'
import { hashPin, type Role } from '@/pin'
import { isId } from './is-id'

/** What to ask for with a person, so that the functions below can say who they are. */
export const withLogin = {
  login: { columns: { name: true, email: true } },
  membership: { columns: { role: true } },
} as const

type Named = { name: string | null; login: { name: string; email: string } | null }

/** The name a person goes by, or null for an Owner or Manager who has not given one. */
export const chosenName = ({ name, login }: Named): string | null => name ?? (login?.name || null)

/** What to call a person on an owner screen, where the email may be all there is. */
export const nameToOwner = (person: Named): string => chosenName(person) ?? person.login?.email ?? ''

export const roleOf = ({ membership }: { membership: { role: Role } | null }): Role => membership?.role ?? 'cashier'

/** Everyone who may act in the Store now. Those with a login come first, then Cashiers in the order they were added. */
export const activeStaff = (tx: Tx) =>
  tx.query.person.findMany({
    with: withLogin,
    where: isNull(person.deactivatedAt),
    orderBy: [isNull(person.userId), person.createdAt, person.id],
  })

/** Whether the Store has, or once had, this person. */
export async function isPersonHere(tx: Tx, personId: string): Promise<boolean> {
  const [found] = await tx.select({ id: person.id }).from(person).where(eq(person.id, personId))
  return found !== undefined
}

/** Whether this is an Owner or Manager. */
export async function hasLogin(tx: Tx, personId: string): Promise<boolean> {
  const [found] = await tx.select({ userId: person.userId }).from(person).where(eq(person.id, personId))
  return Boolean(found?.userId)
}

/** A PIN that nobody has tried yet. */
export const newPin = async (pin: string) => ({
  pinId: randomUUID(),
  pinHash: await hashPin(pin),
  pinRound: 0,
  pinWrongTries: 0,
  pinLockedAt: null,
})

/** Ends a lock, whatever Devices have counted so far. */
export const newRound = { pinRound: sql`${person.pinRound} + 1`, pinWrongTries: 0, pinLockedAt: null }

export type ChangeCashierResult = { ok: true } | { ok: false; error: 'no-such-person' }

/** Changes a Cashier who has not been deactivated. Nobody with a login is ever changed by it. */
export async function changeCashier(
  tx: Tx,
  personId: string,
  change: PgUpdateSetSource<typeof person>,
): Promise<ChangeCashierResult> {
  if (!isId(personId)) return { ok: false, error: 'no-such-person' }
  const changed = await tx
    .update(person)
    .set(change)
    .where(and(eq(person.id, personId), isNull(person.userId), isNull(person.deactivatedAt)))
  return changed.rowCount ? { ok: true } : { ok: false, error: 'no-such-person' }
}
