import { redirect } from 'next/navigation'
import { Screen } from '@/components/screen'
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
  const text = getText()
  return (
    <Screen sign={<Signboard as="h1">{store.name}</Signboard>}>
      <h2 className="text-2xl font-bold">{text.ownerScreen.emptyTitle}</h2>
      <p className="text-ink-soft mt-2 text-lg">{text.ownerScreen.emptyBody}</p>
      <SignOutButton text={text.signOut} />
    </Screen>
  )
}
