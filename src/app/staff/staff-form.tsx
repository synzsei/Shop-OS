'use client'

import { useActionState } from 'react'
import { Field, FormError, SubmitButton } from '@/components/form'
import type { Text } from '@/text'
import type { StaffFormState } from './actions'

/** Asks for a person's name, their PIN, or both. The PIN is in plain sight, for an Owner to read out or check. */
export function StaffForm({ text, action, submit, name, pin }: {
  text: Text['staffForm']
  action: (previous: StaffFormState, form: FormData) => Promise<StaffFormState>
  submit: string
  name?: { label: string; saved: string }
  pin?: { label: string; hint: string; digits: number; invalid: string }
}) {
  const [state, send, busy] = useActionState(action, null)
  const refused = state === 'saved' ? null : state

  return (
    <form action={send} className="space-y-5">
      {name && (
        // React puts a form back to its default values after an action, so what was typed becomes the default.
        <Field label={name.label} name="name" autoComplete="off" defaultValue={refused?.name ?? name.saved} />
      )}
      {pin && (
        <Field
          label={pin.label}
          hint={pin.hint}
          name="pin"
          inputMode="numeric"
          autoComplete="off"
          maxLength={pin.digits}
        />
      )}
      <FormError>{refused && (refused.error === 'pin-invalid' ? pin?.invalid : text.errors[refused.error])}</FormError>
      <p role="status" className="font-semibold empty:hidden">
        {state === 'saved' && !busy && text.saved}
      </p>
      <SubmitButton busy={busy}>{submit}</SubmitButton>
    </form>
  )
}
