'use client'

import { useState } from 'react'
import { Button } from '@/components/button'
import { mayApprove } from '@/pin'
import type { DevicePerson } from '@/server/operations'
import type { Text } from '@/text'
import { AskApproval } from './ask-approval'
import { GivePin } from './give-pin'
import { type PersonWithPin, type Pins, withPin } from './pins'

/** Asks who is selling. A Cashier whose PIN is locked can have it unlocked here by someone who may approve that. */
export function SwitchPerson({ text, people, pins, onSwitched, onBack }: {
  text: Text['pins']
  people: DevicePerson[]
  pins: Pins
  onSwitched: (person: DevicePerson) => void
  /** Missing when nobody is selling yet. */
  onBack?: () => void
}) {
  const [locked, setLocked] = useState<PersonWithPin>()
  const [approving, setApproving] = useState(false)

  if (locked && approving) {
    return (
      <AskApproval
        text={text}
        what={text.approveUnlock(locked.name)}
        people={people}
        pins={pins}
        onApproved={async (approval) => {
          await pins.unlock(locked, approval)
          setApproving(false)
        }}
        onBack={() => setApproving(false)}
      />
    )
  }
  return (
    <>
      <h1 className="mb-6 text-2xl font-bold">{text.who}</h1>
      <GivePin
        text={text}
        people={withPin(people)}
        pins={pins}
        firstChosen={locked?.id}
        onGiven={onSwitched}
        onBack={onBack}
        whenLocked={(person) =>
          mayApprove(person.role) ? (
            <p className="text-lg">{text.toUnlockOwn}</p>
          ) : (
            <Button
              look="main"
              onClick={() => {
                setLocked(person)
                setApproving(true)
              }}
            >
              {text.askToUnlock}
            </Button>
          )
        }
      />
      {/* Or an Owner who sold alone until now would not know why their name is missing. */}
      {!withPin(people).some(({ role }) => mayApprove(role)) && <p className="mt-6 text-lg">{text.noApprover}</p>}
    </>
  )
}
