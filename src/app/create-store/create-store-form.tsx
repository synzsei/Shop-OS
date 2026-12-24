'use client'

import { useActionState, useState } from 'react'
import { Field, FormError, SubmitButton } from '@/components/form'
import { Screen } from '@/components/screen'
import { SignOutButton } from '@/components/sign-out-button'
import { Signboard } from '@/components/signboard'
import type { Text } from '@/text'
import { createStoreAction } from './action'

/** The sign over the form is painted with the name as it is typed. */
export function CreateStoreForm({ text, signOutText }: {
  text: Text['createStore']
  signOutText: Text['signOut']
}) {
  const [error, action, busy] = useActionState(createStoreAction, null)
  const [name, setName] = useState('')
  return (
    <Screen sign={<Signboard faded={!name.trim()}>{name.trim() || text.placeholder}</Signboard>}>
      <h1 className="mb-6 text-2xl font-bold">{text.title}</h1>
      <form action={action} className="space-y-5">
        <Field
          label={text.label}
          name="name"
          autoComplete="organization"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <FormError>{error && text.errors[error]}</FormError>
        <SubmitButton busy={busy}>{text.submit}</SubmitButton>
      </form>
      <div className="mt-10">
        <SignOutButton text={signOutText} />
      </div>
    </Screen>
  )
}
