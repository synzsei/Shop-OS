import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { mostWrongTries, pinMatches } from '@/pin'
import type { Approval, DevicePerson, PinLockedEntry, PinUnlockedEntry } from '@/server/operations'
import { type DeviceDatabase, onlyOne, type PinTries } from './device-database'

/** What came of trying a PIN. */
export type PinAnswer = 'right' | 'locked' | { triesLeft: number }

/**
 * How a PIN stands on this Device. Whoever unlocks it or replaces it starts a new round, here or on the server, and
 * whatever is known from an earlier round no longer counts.
 */
function standingOf(person: DevicePerson, kept: PinTries | undefined) {
  const round = Math.max(person.pinRound, kept?.round ?? 0)
  const wrong = kept?.round === round ? kept.wrong : 0
  const lockedElsewhere = person.pinLocked && person.pinRound === round
  return { round, wrong, locked: lockedElsewhere || wrong >= mostWrongTries }
}

type NewPinEntry = Omit<PinLockedEntry, 'id'> | Omit<PinUnlockedEntry, 'id'>

/** Changes what is kept about a PIN together with the queue, so that the server always hears of a lock. */
function changeTries<T>(
  database: DeviceDatabase,
  person: DevicePerson,
  change: (standing: ReturnType<typeof standingOf>, record: (entry: NewPinEntry) => Promise<unknown>) => Promise<T>,
): Promise<T> {
  return database.transaction('rw', database.leftOff, database.pinTries, database.queue, async () => {
    // Once this browser is another Device, nothing would send what is recorded here.
    if (!(await database.leftOff.get(onlyOne))) throw new Error('This Device has stopped recording')
    return change(standingOf(person, await database.pinTries.get(person.id)), (entry) =>
      database.queue.add({ entry: { ...entry, id: crypto.randomUUID() } }),
    )
  })
}

async function tryPin(database: DeviceDatabase, person: DevicePerson, typed: string): Promise<PinAnswer> {
  // Before the transaction, which would not wait for it.
  const right = person.pinHash !== null && (await pinMatches(typed, person.pinHash))
  return changeTries(database, person, async ({ round, wrong, locked }, record): Promise<PinAnswer> => {
    const personId = person.id
    if (locked) return 'locked'
    const nowWrong = right ? 0 : wrong + 1
    await database.pinTries.put({ personId, round, wrong: nowWrong })
    if (right) return 'right'
    if (nowWrong < mostWrongTries) return { triesLeft: mostWrongTries - nowWrong }
    await record({ kind: 'pin-locked', personId, round, lockedAt: new Date().toISOString() })
    return 'locked'
  })
}

const unlock = (database: DeviceDatabase, person: DevicePerson, approval: Approval) =>
  changeTries(database, person, async ({ round }, record) => {
    await database.pinTries.put({ personId: person.id, round: round + 1, wrong: 0 })
    await record({ kind: 'pin-unlocked', personId: person.id, round, approval })
  })

/**
 * Checks PINs on the Device itself, online too, so that there is one way and it always works (ADR-0002). Only a lock or
 * an unlocking is sent to the server, which tells every other Device.
 */
export function usePins(
  database: DeviceDatabase,
  { sendNow, checkNow }: { sendNow: () => Promise<void>; checkNow: () => Promise<unknown> },
) {
  return useMemo(
    () => ({
      database,
      async tryPin(person: DevicePerson, typed: string) {
        const answer = await tryPin(database, person, typed)
        if (answer !== 'right') {
          void sendNow()
          // The PIN may be a new one that this Device has not heard of.
          void checkNow()
        }
        return answer
      },
      async unlock(person: DevicePerson, approval: Approval) {
        await unlock(database, person, approval)
        void sendNow()
      },
    }),
    [database, sendNow, checkNow],
  )
}

export type Pins = ReturnType<typeof usePins>

/** Whether a PIN is locked, or undefined for the moment before that is known. */
export function useLocked({ database }: Pins, person: DevicePerson | undefined): boolean | undefined {
  const kept = useLiveQuery(
    async () => ({ personId: person?.id, tries: person && (await database.pinTries.get(person.id)) }),
    [database, person?.id],
  )
  // For a moment after another person is chosen, this is still about the one before.
  return person && kept?.personId === person.id ? standingOf(person, kept.tries).locked : undefined
}
