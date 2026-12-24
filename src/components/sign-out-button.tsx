'use client'

import { useState } from 'react'
import type { Text } from '@/text'
import { authRequest } from './auth-request'
import { Button, type Look } from './button'
import { FormError } from './form'
import { startAfreshAt } from './start-afresh'

export function SignOutButton({ text, look = 'quiet' }: { text: Text['signOut'] } & Partial<Look>) {
  const [failed, setFailed] = useState(false)

  async function signOut() {
    setFailed(false)
    if (await authRequest('/sign-out')) setFailed(true)
    // From there a registered Device goes to its selling screen, and anything else to signing in.
    else startAfreshAt('/')
  }

  return (
    <div className="space-y-3">
      <Button look={look} onClick={signOut}>
        {text.submit}
      </Button>
      <FormError>{failed && text.failed}</FormError>
    </div>
  )
}
