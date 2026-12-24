'use client'

import { useActionState, useState } from 'react'
import { Field, FormError, SubmitButton } from '@/components/form'
import { Signboard } from '@/components/signboard'
import type { Text } from '@/text'
import { createStoreAction } from './action'

/** The sign over the form is painted with the name as it is typed. */
export function CreateStoreForm({ text }: { text: Text['createStore'] }) {
  const [error, action, busy] = useActionState(createStoreAction, null)
  const [name, setName] = useState('')
  return (
    <>
      <Signboard faded={!name.trim()}>{name.trim() || text.placeholder}</Signboard>
      <main className="mx-auto max-w-md px-5 py-8">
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
      </main>
    </>
  )
}
