import { ButtonLink } from '@/components/button'
import { Screen } from '@/components/screen'
import { Signboard } from '@/components/signboard'
import { SignOutButton } from '@/components/sign-out-button'
import { appDeps } from '@/server/app-deps'
import { viewStore } from '@/server/operations'
import { getText } from '@/text'
import { currentStoreActor } from './current-store-actor'

export default async function OwnerScreen() {
  const store = await viewStore(appDeps(), await currentStoreActor())
  const text = getText()
  return (
    <Screen sign={<Signboard as="h1">{store.name}</Signboard>}>
      <h2 className="text-2xl font-bold">{text.ownerScreen.emptyTitle}</h2>
      <p className="text-ink-soft mt-2 mb-8 text-lg">{text.ownerScreen.emptyBody}</p>
      <ButtonLink look="main" href="/products">
        {text.ownerScreen.products}
      </ButtonLink>
      <SignOutButton text={text.signOut} />
    </Screen>
  )
}
