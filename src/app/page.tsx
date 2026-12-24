import { redirect } from 'next/navigation'
import { Signboard } from '@/components/signboard'
import { SignOutButton } from '@/components/sign-out-button'
import { appDeps, currentLogin } from '@/server/app-deps'
import { viewStore } from '@/server/operations'
import { getText } from '@/text'

export default async function OwnerScreen() {
  const login = await currentLogin()
  if (!login) redirect('/sign-in')
  if (!login.storeActor) redirect('/create-store')

  const store = await viewStore(appDeps(), login.storeActor)
  const text = getText().ownerScreen
  return (
    <>
      <Signboard as="h1">{store.name}</Signboard>
      <main className="mx-auto max-w-md px-5 py-8">
        <h2 className="text-2xl font-bold">{text.emptyTitle}</h2>
        <p className="text-ink-soft mt-2 text-lg">{text.emptyBody}</p>
        <SignOutButton text={text} />
      </main>
    </>
  )
}
