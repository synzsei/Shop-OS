'use client'

import { type FormEvent, useState } from 'react'
import { Field, FormError, SubmitButton } from '@/components/form'
import { forgetScreen } from '@/app/kept-screens'
import { DeviceDatabase } from '@/app/sell/device-database'
import { startAfreshAt } from '@/components/start-afresh'
import type { RegisterDeviceError } from '@/server/operations'
import type { Text } from '@/text'

type RegisterDeviceText = Text['registerDevice']
type Problem = RegisterDeviceError | 'already-registered' | 'sales-waiting' | 'unknown'

/** Asks the server to register this browser. Returns null when it worked, or what went wrong. */
async function registerThisDevice(
  name: FormDataEntryValue | null,
  earlierDeviceId: string | undefined,
): Promise<Problem | null> {
  try {
    // Registering replaces the earlier credential, and nothing else could send what that Device recorded.
    if (earlierDeviceId && !(await new DeviceDatabase(earlierDeviceId).stopRecording())) return 'sales-waiting'
    const response = await fetch('/api/devices', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name }),
    })
    if (response.ok) {
      // The selling screen kept for opening offline is the earlier Device's.
      await forgetScreen('/sell')
      return null
    }
    return ((await response.json()) as { error: Problem }).error
  } catch {
    return 'unknown'
  }
}

export function RegisterDeviceForm({ text, earlierDeviceId }: {
  text: RegisterDeviceText
  /** What this browser is registered as now, for another Store. */
  earlierDeviceId?: string
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<keyof RegisterDeviceText['errors']>()

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = new FormData(event.currentTarget).get('name')
    setBusy(true)
    setError(undefined)
    const problem = await registerThisDevice(name, earlierDeviceId)
    if (problem === null) return startAfreshAt('/sell')
    // Registered since this form was opened, or by an earlier tap. The first screen knows where to go next.
    if (problem === 'signed-out' || problem === 'already-registered') return startAfreshAt('/')
    setError(problem)
    setBusy(false)
  }

  return (
    <form method="post" onSubmit={send} className="space-y-5">
      <p className="text-ink-soft text-lg">{text.note}</p>
      <Field label={text.name} hint={text.nameHint} name="name" autoComplete="off" />
      <FormError>{error && text.errors[error]}</FormError>
      <SubmitButton busy={busy}>{text.submit}</SubmitButton>
    </form>
  )
}
