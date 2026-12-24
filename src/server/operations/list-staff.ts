import { activeStaff, nameToOwner, roleOf } from './person'
import { storeOperation } from './store-operation'

/** Everyone who may act in the Store, and whether they can use their PIN. */
export const listStaff = storeOperation(async ({ tx }) =>
  (await activeStaff(tx)).map((person) => ({
    id: person.id,
    name: nameToOwner(person),
    role: roleOf(person),
    hasPin: person.pinHash !== null,
    locked: person.pinLockedAt !== null,
  })),
)
