'use client'

import { Button } from '@/components/button'
import { Screen } from '@/components/screen'
import { Signboard } from '@/components/signboard'
import { getText } from '@/text'

export default function Failure() {
  const text = getText()
  return (
    <Screen sign={<Signboard>{text.appName}</Signboard>}>
      <h1 className="text-2xl font-bold">{text.failure.title}</h1>
      <p className="text-ink-soft mt-2 mb-8 text-lg">{text.failure.body}</p>
      <Button look="main" onClick={() => window.location.reload()}>
        {text.failure.retry}
      </Button>
    </Screen>
  )
}
