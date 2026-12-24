'use client'

import { mayApprove } from '@/pin'
import type { Approval, DevicePerson } from '@/server/operations'
import type { Text } from '@/text'
import { GivePin, withPin } from './give-pin'
import type { Pins } from './pins'

/**
 * The one way to have something approved at the counter, with or without internet. An Owner or Manager gives their PIN,
 * and what they approved is recorded with the `Approval` this hands over, which the server checks with
 * `isByAnApprover`.
 */
export function AskApproval({ text, what, people, pins, onApproved, onBack }: {
  text: Text['pins']
  /** What they are asked to approve, in words. */
  what: string
  people: DevicePerson[]
  pins: Pins
  onApproved: (approval: Approval) => Promise<void> | void
  onBack: () => void
}) {
  const approvers = withPin(people).filter(({ role }) => mayApprove(role))
  return (
    <>
      <h1 className="text-2xl font-bold">{text.approvalTitle}</h1>
      <p className="mt-2 mb-6 text-lg wrap-anywhere">{what}</p>
      {approvers.length === 0 && <p className="text-lg">{text.noApprover}</p>}
      <GivePin
        text={text}
        people={approvers}
        pins={pins}
        onGiven={({ id }) => onApproved({ approvedBy: id, approvedAt: new Date().toISOString() })}
        onBack={onBack}
        whenLocked={() => <p className="text-lg">{text.toUnlockOwn}</p>}
      />
    </>
  )
}
