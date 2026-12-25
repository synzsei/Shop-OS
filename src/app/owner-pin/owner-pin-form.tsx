'use client'

import { useState } from 'react'
import { LockedPin, PickPerson, PinForm } from '@/components/pin-form'
import { startAfreshAt } from '@/components/start-afresh'
import type { PinAnswer } from '@/pin'
import type { Approver } from '@/server/operations'
import { getText } from '@/text'

/** Asks the server whether a PIN is right, and has it sign that person in if so. Fails if there is no answer. */
async function tryPin(personId: string, pin: string): Promise<PinAnswer> {
  const response = await fetch('/api/owner-screens', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ personId, pin }),
  })
  // This page is out of date. The browser may be another Store's Device by now.
  if (response.status === 401 || response.status === 409) startAfreshAt('/')
  if (!response.ok) throw new Error(`The server answered ${response.status}`)
  return ((await response.json()) as { answer: PinAnswer }).answer
}

export function OwnerPinForm({ approvers }: { approvers: Approver[] }) {
  return (
    <PickPerson text={getText().pins} people={approvers}>
      {(approver) => <OwnerPin key={approver.id} approver={approver} />}
    </PickPerson>
  )
}

function OwnerPin({ approver }: { approver: Approver }) {
  const { ownerPin: text, pins: pinsText } = getText()
  const [locked, setLocked] = useState(approver.locked)
  if (locked) {
    return (
      <LockedPin text={pinsText} name={approver.name}>
        <p className="text-lg">{text.toUnlock}</p>
      </LockedPin>
    )
  }
  return (
    <PinForm
      text={pinsText}
      person={approver}
      failed={text.failed}
      tryPin={async (typed) => {
        const answer = await tryPin(approver.id, typed)
        if (answer === 'locked') setLocked(true)
        return answer
      }}
      onRight={() => startAfreshAt('/')}
    />
  )
}
