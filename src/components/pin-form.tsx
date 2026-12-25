'use client'

import { type FormEvent, type ReactNode, useState } from 'react'
import { isPinFor, mostWrongTries, type PinAnswer, pinLengthOf, type Role } from '@/pin'
import type { Text } from '@/text'
import { Button } from './button'
import { FormError, PinField, SubmitButton } from './form'

type PinsText = Text['pins']

/** Has one of several people pick their name. With only one to pick, that is who it is. */
export function PickPerson<Person extends { id: string; name: string }>({ text, people, firstChosen, onBack, children }: {
  text: PinsText
  people: Person[]
  /** The ID of someone who had picked their name before, and need not do it again. */
  firstChosen?: string
  onBack?: () => void
  /** What to show once it is known who it is. */
  children: (person: Person) => ReactNode
}) {
  const [chosenId, setChosenId] = useState(firstChosen)
  const person = people.length === 1 ? people[0] : people.find(({ id }) => id === chosenId)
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
      {person && children(person)}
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

/** Says that a PIN is locked. What the person can do about it goes under that. */
export function LockedPin({ text, name, children }: { text: PinsText; name: string; children: ReactNode }) {
  return (
    <>
      <h2 className="text-xl font-bold wrap-anywhere">{text.locked(name)}</h2>
      <p className="mt-2 mb-6 text-lg">{text.lockedWhy(mostWrongTries)}</p>
      {children}
    </>
  )
}

/** Asks one person for their PIN, until it is right or locked. */
export function PinForm({ text, person, failed, tryPin, onRight }: {
  text: PinsText
  person: { name: string; role: Role }
  /** What to say when the PIN could not be tried at all. */
  failed: string
  tryPin: (typed: string) => Promise<PinAnswer>
  onRight: () => Promise<void> | void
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
      const answer = await tryPin(typed)
      if (answer === 'right') return await onRight()
      if (answer !== 'locked') setError(text.wrong(answer.triesLeft))
      setTyped('')
    } catch {
      setError(failed)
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
