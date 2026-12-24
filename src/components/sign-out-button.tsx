'use client'

import { useState } from 'react'
import type { Text } from '@/text'
import { authRequest } from './auth-request'
import { Button } from './button'
import { FormError } from './form'
import { startAfreshAt } from './start-afresh'

export function SignOutButton({ text }: { text: Text['signOut'] }) {
  const [failed, setFailed] = useState(false)

  async function signOut() {
    setFailed(false)
    if (await authRequest('/sign-out')) setFailed(true)
    // From there a registered Device goes to its selling screen, and anything else to signing in.
    else startAfreshAt('/')
  }

  return (
    <div className="mt-10 space-y-3">
      <Button look="quiet" onClick={signOut}>
        {text.submit}
      </Button>
      <FormError>{failed && text.failed}</FormError>
    </div>
  )
}
