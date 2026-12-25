'use client'

import { type FormEvent, useState } from 'react'
import type { Text } from '@/text'
import { authRequest } from './auth-request'
import { Field, FormError, SubmitButton } from './form'
import { markActive } from './last-active'
import { startAfreshAt } from './start-afresh'

type LoginText = Text['loginForm']

const errorNames: Record<string, keyof LoginText['errors']> = {
  INVALID_EMAIL: 'invalidEmail',
  INVALID_EMAIL_OR_PASSWORD: 'noMatch',
  PASSWORD_TOO_LONG: 'passwordTooLong',
  PASSWORD_TOO_SHORT: 'passwordTooShort',
  TOO_MANY_REQUESTS: 'tooManyTries',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'emailTaken',
}

export function LoginForm({ mode, submit, text }: { mode: 'sign-up' | 'sign-in'; submit: string; text: LoginText }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const login = { email: form.get('email'), password: form.get('password') }
    setBusy(true)
    setError(undefined)
    // A person's name is asked for when they first need one, not here.
    const code = await (mode === 'sign-up'
      ? authRequest('/sign-up/email', { ...login, name: '' })
      : authRequest('/sign-in/email', login))
    if (code) {
      setError(text.errors[errorNames[code] ?? 'unknown'])
      setBusy(false)
    } else {
      markActive()
      startAfreshAt('/')
    }
  }

  return (
    <form method="post" onSubmit={send} noValidate className="space-y-5">
      <Field label={text.email} name="email" type="email" autoComplete="email" required />
      <Field
        label={text.password}
        name="password"
        type="password"
        autoComplete={mode === 'sign-up' ? 'new-password' : 'current-password'}
        hint={mode === 'sign-up' ? text.passwordHint : undefined}
        required
      />
      <FormError>{error}</FormError>
      <SubmitButton busy={busy}>{submit}</SubmitButton>
    </form>
  )
}
