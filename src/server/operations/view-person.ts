import { and, desc, eq, isNull } from 'drizzle-orm'
import { person, pinEvent } from '@/db/schema'
import { isId } from './is-id'
import { chosenName, nameToOwner, roleOf, withLogin } from './person'
import { storeOperation } from './store-operation'

/** One person who may act in the Store, or null if there is no such person or they have been deactivated. */
export const viewPerson = storeOperation(async ({ tx, actor }, { personId }: { personId: string }) => {
  if (!isId(personId)) return null
  const found = await tx.query.person.findFirst({
    with: withLogin,
    where: and(eq(person.id, personId), isNull(person.deactivatedAt)),
  })
  if (!found) return null
  const unlocks = await tx.query.pinEvent.findMany({
    columns: { id: true, happenedAt: true },
    with: { approver: { columns: { name: true }, with: { login: withLogin.login } } },
    where: and(eq(pinEvent.personId, personId), eq(pinEvent.kind, 'unlocked')),
    orderBy: desc(pinEvent.happenedAt),
  })
  return {
    id: found.id,
    name: nameToOwner(found),
    chosenName: chosenName(found),
    role: roleOf(found),
    isYou: found.userId === actor.userId,
    hasPin: found.pinHash !== null,
    locked: found.pinLockedAt !== null,
    unlocks: unlocks.map(({ id, happenedAt, approver }) => ({
      id,
      approvedBy: approver ? nameToOwner(approver) : '',
      approvedAt: happenedAt,
    })),
  }
})
