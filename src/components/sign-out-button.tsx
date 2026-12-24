'use client'

import { useState } from 'react'
import type { Text } from '@/text'
import { authRequest, startAfreshAt } from './auth-request'
import { Button } from './button'
import { FormError } from './form'

export function SignOutButton({ text }: { text: Text['signOut'] }) {
  const [failed, setFailed] = useState(false)

  async function signOut() {
    setFailed(false)
    if (await authRequest('/sign-out')) setFailed(true)
    else startAfreshAt('/sign-in')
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
