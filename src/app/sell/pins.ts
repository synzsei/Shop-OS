import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { mostWrongTries, pinMatches } from '@/pin'
import type { Approval, DevicePerson } from '@/server/operations'
import type { DeviceDatabase, PinTries } from './device-database'
import { recordWith } from './outgoing-queue'

/** Someone who has a PIN, and so has given a name too. */
export type PersonWithPin = DevicePerson & { name: string; pinId: string; pinHash: string }

export const withPin = (people: DevicePerson[]) =>
  people.filter(
    (person): person is PersonWithPin => person.name !== null && person.pinId !== null && person.pinHash !== null,
  )

/** What came of trying a PIN. */
export type PinAnswer = 'right' | 'locked' | { triesLeft: number }

/**
 * How a PIN stands on this Device. Whoever unlocks it starts a new round, here or on the server, and whatever is known
 * from an earlier round, or of an earlier PIN, no longer counts.
 */
function standingOf({ pinId, pinRound, pinLocked }: PersonWithPin, kept: PinTries | undefined) {
  const tries = kept?.pinId === pinId ? kept : { round: 0, wrong: 0 }
  const round = Math.max(pinRound, tries.round)
  const wrong = tries.round === round ? tries.wrong : 0
  return { round, wrong, locked: (pinLocked && pinRound === round) || wrong >= mostWrongTries }
}

async function tryPin(database: DeviceDatabase, person: PersonWithPin, typed: string): Promise<PinAnswer> {
  // Before the transaction, which would not wait for it.
  const right = await pinMatches(typed, person.pinHash)
  return recordWith(database, [database.pinTries], async (_leftOff, record): Promise<PinAnswer> => {
    const { round, wrong, locked } = standingOf(person, await database.pinTries.get(person.id))
    if (locked) return 'locked'
    const pin = { personId: person.id, pinId: person.pinId, round }
    const nowWrong = right ? 0 : wrong + 1
    await database.pinTries.put({ ...pin, wrong: nowWrong })
    if (right) return 'right'
    if (nowWrong < mostWrongTries) return { triesLeft: mostWrongTries - nowWrong }
    await record({ kind: 'pin-locked', ...pin, lockedAt: new Date().toISOString() })
    return 'locked'
  })
}

const unlock = (database: DeviceDatabase, person: PersonWithPin, approval: Approval) =>
  recordWith(database, [database.pinTries], async (_leftOff, record) => {
    const { round } = standingOf(person, await database.pinTries.get(person.id))
    const pin = { personId: person.id, pinId: person.pinId }
    await database.pinTries.put({ ...pin, round: round + 1, wrong: 0 })
    await record({ kind: 'pin-unlocked', ...pin, round, approval })
  })

/**
 * Checks PINs on the Device itself, online too, so that there is one way and it always works (ADR-0003). Only a lock or
 * an unlocking is sent to the server, which tells every other Device.
 */
export function usePins(
  database: DeviceDatabase,
  { sendNow, checkNow }: { sendNow: () => Promise<void>; checkNow: () => Promise<unknown> },
) {
  return useMemo(
    () => ({
      database,
      async tryPin(person: PersonWithPin, typed: string) {
        const answer = await tryPin(database, person, typed)
        if (answer !== 'right') {
          void sendNow()
          // The PIN may be a new one that this Device has not heard of.
          void checkNow()
        }
        return answer
      },
      async unlock(person: PersonWithPin, approval: Approval) {
        await unlock(database, person, approval)
        void sendNow()
      },
    }),
    [database, sendNow, checkNow],
  )
}

export type Pins = ReturnType<typeof usePins>

/** Whether a PIN is locked, or undefined for the moment before that is known. */
export function useLocked({ database }: Pins, person: PersonWithPin | undefined): boolean | undefined {
  const kept = useLiveQuery(
    async () => ({ personId: person?.id, tries: person && (await database.pinTries.get(person.id)) }),
    [database, person?.id],
  )
  // For a moment after another person is chosen, this is still about the one before.
  return person && kept?.personId === person.id ? standingOf(person, kept.tries).locked : undefined
}
