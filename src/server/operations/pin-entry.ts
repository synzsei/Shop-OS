import { and, eq } from 'drizzle-orm'
import { person, pinEvent } from '@/db/schema'
import { type Approval, isApproval, isByAnApprover } from './approval'
import { isIdText, isTime, isWhole, type Loose, mostWhole } from './entry-values'
import { hasLogin, isPersonHere, newRound } from './person'
import type { DeviceContext } from './store-operation'

/** Which PIN it is, and the round of tries it happened in. It may have been unlocked or replaced before this arrives. */
type OfPin = { id: string; personId: string; pinId: string; round: number }

/** Too many wrong tries at a Device. */
export type PinLockedEntry = OfPin & { kind: 'pin-locked'; lockedAt: string }

/** An approver let the person try again. */
export type PinUnlockedEntry = OfPin & { kind: 'pin-unlocked'; approval: Approval }

export type PinEntry = PinLockedEntry | PinUnlockedEntry

/** Reads what claims to be about a PIN, or gives null for what no Device of ours would send. */
export function parsePinEntry(sent: unknown): PinEntry | null {
  const entry = sent as Loose<OfPin & { kind: string; lockedAt: string; approval: Approval }>
  const readable =
    isIdText(entry?.id) &&
    isIdText(entry?.personId) &&
    isIdText(entry?.pinId) &&
    isWhole(entry?.round, 0, mostWhole) &&
    ((entry?.kind === 'pin-locked' && isTime(entry.lockedAt)) ||
      (entry?.kind === 'pin-unlocked' && isApproval(entry.approval)))
  return readable ? (entry as PinEntry) : null
}

/** Records it once, and gives when it first arrived. Gives null for a person or an approver there cannot be. */
export async function recordPinEvent({ tx, actor, now }: DeviceContext, entry: PinEntry): Promise<Date | null> {
  const { id, personId, pinId, round } = entry
  const [recorded] = await tx.select({ arrivedAt: pinEvent.arrivedAt }).from(pinEvent).where(eq(pinEvent.id, id))
  if (recorded) return recorded.arrivedAt

  if (!(await isPersonHere(tx, personId))) return null
  if (entry.kind === 'pin-unlocked') {
    // Whoever has a login unlocks their PIN with that. Otherwise a Device could give itself endless tries at a PIN
    // that opens the owner screens.
    if (await hasLogin(tx, personId)) return null
    if (!(await isByAnApprover(tx, entry.approval))) return null
  }

  const about = { id, storeId: actor.storeId, deviceId: actor.deviceId, personId, arrivedAt: now }
  if (entry.kind === 'pin-locked') {
    await tx.insert(pinEvent).values({ ...about, kind: 'locked', happenedAt: new Date(entry.lockedAt) })
  } else {
    const { approvedBy, approvedAt } = entry.approval
    await tx.insert(pinEvent).values({ ...about, kind: 'unlocked', approvedBy, happenedAt: new Date(approvedAt) })
  }
  await tx
    .update(person)
    .set(entry.kind === 'pin-locked' ? { pinLockedAt: now } : newRound)
    .where(and(eq(person.id, personId), eq(person.pinId, pinId), eq(person.pinRound, round)))
  return now
}
