import type { ReactNode } from 'react'
import { currentStoreActor } from '@/app/current-store-actor'
import { Screen } from '@/components/screen'
import { Signboard } from '@/components/signboard'
import { TextLink } from '@/components/text-link'
import { appDeps } from '@/server/app-deps'
import { viewStore } from '@/server/operations'
import { LockedWhenIdle } from './locked-when-idle'

/** What every owner screen past the first one has: the Store's name, a way back and a title. */
export async function StoreScreen({ title, back, children }: {
  title: string
  back: { href: '/' | '/products' | '/staff' | '/devices'; words: string }
  children: ReactNode
}) {
  const store = await viewStore(appDeps(), await currentStoreActor())
  return (
    <LockedWhenIdle>
      <Screen sign={<Signboard>{store.name}</Signboard>}>
        <TextLink href={back.href}>{back.words}</TextLink>
        <h1 className="mt-2 mb-6 text-2xl font-bold wrap-anywhere">{title}</h1>
        {children}
      </Screen>
    </LockedWhenIdle>
  )
}
