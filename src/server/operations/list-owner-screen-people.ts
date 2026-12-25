import { mayApprove, type Role } from '@/pin'
import { activeStaff, chosenName, roleOf } from './person'
import { deviceOperation } from './store-operation'

/** Someone who can open the owner screens on a Device with their PIN. */
export type OwnerScreenPerson = { id: string; name: string; role: Role; locked: boolean }

/** Every Owner or Manager with a PIN, for a Device to ask which of them it is. */
export const listOwnerScreenPeople = deviceOperation(async ({ tx }): Promise<OwnerScreenPerson[]> =>
  (await activeStaff(tx)).flatMap((person) => {
    const role = roleOf(person)
    const name = chosenName(person)
    if (!mayApprove(role) || !person.pinHash || name === null) return []
    return [{ id: person.id, name, role, locked: person.pinLockedAt !== null }]
  }),
)
