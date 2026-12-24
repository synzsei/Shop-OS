'use client'

import { useState } from 'react'
import type { Text } from '@/text'
import { authRequest, startAfreshAt } from './auth-request'
import { FormError } from './form'

export function SignOutButton({ text }: { text: Pick<Text['ownerScreen'], 'signOut' | 'signOutFailed'> }) {
  const [failed, setFailed] = useState(false)

  async function signOut() {
    setFailed(false)
    if (await authRequest('/sign-out')) setFailed(true)
    else startAfreshAt('/sign-in')
  }

  return (
    <div className="mt-10 space-y-3">
      <button
        type="button"
        onClick={signOut}
        className="border-board text-board h-12 rounded-md border-2 bg-white px-5 font-semibold"
      >
        {text.signOut}
      </button>
      <FormError>{failed && text.signOutFailed}</FormError>
    </div>
  )
}
