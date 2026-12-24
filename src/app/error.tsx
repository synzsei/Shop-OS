'use client'

import { Button } from '@/components/button'
import { Screen } from '@/components/screen'
import { Signboard } from '@/components/signboard'
import { getText } from '@/text'
import { NeedsInternet } from './offline/needs-internet'
import { useHasNetwork } from './sell/connection'

export default function Failure() {
  const text = getText()
  const hasNetwork = useHasNetwork()
  // Such as when something is saved without internet.
  if (!hasNetwork) {
    return (
      <Screen sign={<Signboard>{text.appName}</Signboard>}>
        <NeedsInternet text={text.needsInternet} />
      </Screen>
    )
  }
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
