'use client'

import { useActionState } from 'react'
import { SelectField, SubmitButton } from '@/components/form'
import { longestOfflineDays } from '@/offline-limit'
import type { Text } from '@/text'
import { setOfflineLimitAction } from './actions'

const choices = Array.from({ length: longestOfflineDays }, (_, index) => index + 1)

export function OfflineLimitForm({ text, days }: { text: Text['offlineLimit']; days: number }) {
  const [state, send, busy] = useActionState(setOfflineLimitAction, null)
  return (
    <form action={send} className="mt-10 space-y-5">
      <h2 className="text-xl font-bold">{text.title}</h2>
      {/* React would put a list back to what it was first given, so it is made anew when the limit changes. */}
      <SelectField key={days} label={text.days} hint={text.hint} name="days" defaultValue={days}>
        {choices.map((choice) => (
          <option key={choice}>{choice}</option>
        ))}
      </SelectField>
      <p role="status" className="font-semibold empty:hidden">
        {state === 'saved' && !busy && text.saved}
      </p>
      <SubmitButton busy={busy}>{text.submit}</SubmitButton>
    </form>
  )
}
