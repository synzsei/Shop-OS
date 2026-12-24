'use client'

import { useEffect, useState } from 'react'
import { isKept } from '@/app/kept-screens'
import { Button } from '@/components/button'
import { startAfreshAt } from '@/components/start-afresh'
import type { Text } from '@/text'

export function NeedsInternet({ text }: { text: Text['needsInternet'] }) {
  const [canSell, setCanSell] = useState(false)
  useEffect(() => {
    isKept('/sell').then(setCanSell, () => {})
  }, [])

  return (
    <>
      <h1 className="text-2xl font-bold">{text.title}</h1>
      <p className="text-ink-soft mt-2 mb-8 text-lg">{text.body}</p>
      <div className="space-y-3">
        <Button look="main" onClick={() => window.location.reload()}>
          {text.retry}
        </Button>
        {canSell && (
          <Button look="quiet" onClick={() => startAfreshAt('/sell')}>
            {text.toSelling}
          </Button>
        )}
      </div>
    </>
  )
}
