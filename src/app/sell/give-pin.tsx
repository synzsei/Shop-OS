'use client'

import type { ReactNode } from 'react'
import { LockedPin, PickPerson, PinForm } from '@/components/pin-form'
import type { Text } from '@/text'
import { type PersonWithPin, type Pins, useLocked } from './pins'

type Giving = {
  text: Text['pins']
  pins: Pins
  onGiven: (person: PersonWithPin) => Promise<void> | void
  /** What the person can do about a locked PIN. */
  whenLocked: (person: PersonWithPin) => ReactNode
}

/** Has one of several people pick their name and give their PIN, which this Device checks. */
export function GivePin({ people, firstChosen, onBack, ...giving }: Giving & {
  people: PersonWithPin[]
  /** The ID of someone who had picked their name before, and need not do it again. */
  firstChosen?: string
  onBack?: () => void
}) {
  return (
    <PickPerson text={giving.text} people={people} firstChosen={firstChosen} onBack={onBack}>
      {(person) => <GiveOwnPin key={person.id} person={person} {...giving} />}
    </PickPerson>
  )
}

function GiveOwnPin({ text, person, pins, onGiven, whenLocked }: Giving & { person: PersonWithPin }) {
  const locked = useLocked(pins, person)
  if (locked === undefined) return null
  if (locked) {
    return (
      <LockedPin text={text} name={person.name}>
        {whenLocked(person)}
      </LockedPin>
    )
  }
  return (
    <PinForm
      text={text}
      person={person}
      failed={text.failed}
      tryPin={(typed) => pins.tryPin(person, typed)}
      onRight={() => onGiven(person)}
    />
  )
}
