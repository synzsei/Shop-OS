import Link from 'next/link'
import type { ReactNode } from 'react'
import { currentStoreActor } from '@/app/current-store-actor'
import { Screen } from '@/components/screen'
import { Signboard } from '@/components/signboard'
import { appDeps } from '@/server/app-deps'
import { viewStore } from '@/server/operations'

/** What every screen about Products has: the Store's name, a way back and a title. */
export async function ProductScreen({ title, back, children }: {
  title: string
  back: { href: '/' | '/products'; words: string }
  children: ReactNode
}) {
  const store = await viewStore(appDeps(), await currentStoreActor())
  return (
    <Screen sign={<Signboard>{store.name}</Signboard>}>
      <Link href={back.href} className="text-board inline-block py-2 font-semibold underline">
        {back.words}
      </Link>
      <h1 className="mt-2 mb-6 text-2xl font-bold wrap-anywhere">{title}</h1>
      {children}
    </Screen>
  )
}
