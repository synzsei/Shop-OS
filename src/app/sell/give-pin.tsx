'use client'

import { type FormEvent, type ReactNode, useState } from 'react'
import { Button } from '@/components/button'
import { FormError, PinField, SubmitButton } from '@/components/form'
import { isPinFor, pinLengthOf } from '@/pin'
import type { DevicePerson } from '@/server/operations'
import type { Text } from '@/text'
import { type Pins, useLocked } from './pins'

type PinsText = Text['pins']

/** Someone who has a PIN, and so has given a name too. */
export type PersonWithPin = DevicePerson & { name: string }

export const withPin = (people: DevicePerson[]) =>
  people.filter((person): person is PersonWithPin => person.name !== null && person.pinHash !== null)

/** Has one of several people pick their name and give their PIN. With only one to pick, that is who is asked. */
export function GivePin({ text, people, pins, firstChosen, onGiven, onBack, whenLocked }: {
  text: PinsText
  people: PersonWithPin[]
  pins: Pins
  /** The ID of someone who had picked their name before, and need not do it again. */
  firstChosen?: string
  onGiven: (person: PersonWithPin) => Promise<void> | void
  onBack?: () => void
  /** What the person can do about a locked PIN. */
  whenLocked: (person: PersonWithPin) => ReactNode
}) {
  const [chosenId, setChosenId] = useState(firstChosen)
  const person = people.length === 1 ? people[0] : people.find(({ id }) => id === chosenId)
  const locked = useLocked(pins, person)
  const back = people.length > 1 && person ? () => setChosenId(undefined) : onBack

  return (
    <>
      {!person && (
        <ul className="space-y-3">
          {people.map(({ id, name }) => (
            <li key={id}>
              <Button look="main" onClick={() => setChosenId(id)}>
                {name}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {person && locked && (
        <>
          <h2 className="text-xl font-bold wrap-anywhere">{text.locked(person.name)}</h2>
          <p className="mt-2 mb-6 text-lg">{text.lockedWhy}</p>
          {whenLocked(person)}
        </>
      )}
      {person && locked === false && (
        <PinForm key={person.id} text={text} person={person} pins={pins} onGiven={onGiven} />
      )}
      {back && (
        <div className="mt-6">
          <Button look="quiet" onClick={back}>
            {back === onBack ? text.back : text.someoneElse}
          </Button>
        </div>
      )}
    </>
  )
}

function PinForm({ text, person, pins, onGiven }: {
  text: PinsText
  person: PersonWithPin
  pins: Pins
  onGiven: (person: PersonWithPin) => Promise<void> | void
}) {
  const [typed, setTyped] = useState('')
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    // A slip of the finger is not a try.
    if (!isPinFor(person.role, typed)) return setError(text.incomplete(pinLengthOf(person.role)))
    setBusy(true)
    setError(undefined)
    try {
      const answer = await pins.tryPin(person, typed)
      if (answer === 'right') return await onGiven(person)
      if (answer !== 'locked') setError(text.wrong(answer.triesLeft))
      setTyped('')
    } catch {
      setError(text.failed)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={send} className="space-y-5">
      <PinField
        label={text.pinOf(person.name)}
        name="pin"
        autoFocus
        maxLength={pinLengthOf(person.role)}
        value={typed}
        onChange={(event) => setTyped(event.target.value)}
      />
      <FormError>{error}</FormError>
      <SubmitButton busy={busy}>{text.submit}</SubmitButton>
    </form>
  )
}
