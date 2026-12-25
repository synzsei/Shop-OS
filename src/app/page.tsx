import { redirect } from 'next/navigation'
import { ButtonLink } from '@/components/button'
import { Screen } from '@/components/screen'
import { Signboard } from '@/components/signboard'
import { SignOutButton } from '@/components/sign-out-button'
import { ToSellingButton } from '@/components/to-selling-button'
import { appDeps, currentDevice, currentLogin } from '@/server/app-deps'
import { viewStore } from '@/server/operations'
import { getText } from '@/text'
import { currentStoreActor } from './current-store-actor'
import { LockedWhenIdle } from './locked-when-idle'

export default async function OwnerScreen() {
  const device = await currentDevice()
  if (!(await currentLogin()) && device) redirect('/sell')
  const store = await viewStore(appDeps(), await currentStoreActor())
  const text = getText()
  return (
    <LockedWhenIdle>
      <Screen sign={<Signboard as="h1">{store.name}</Signboard>}>
        <h2 className="text-2xl font-bold">{text.ownerScreen.emptyTitle}</h2>
        <p className="text-ink-soft mt-2 mb-8 text-lg">{text.ownerScreen.emptyBody}</p>
        <div className="space-y-3">
          <ButtonLink look="main" href="/products">
            {text.ownerScreen.products}
          </ButtonLink>
          <ButtonLink look="quiet" href="/sales">
            {text.ownerScreen.sales}
          </ButtonLink>
          <ButtonLink look="quiet" href="/staff">
            {text.ownerScreen.staff}
          </ButtonLink>
          <ButtonLink look="quiet" href="/devices">
            {text.ownerScreen.devices}
          </ButtonLink>
        </div>
        <div className="mt-10">
          {device ? <ToSellingButton /> : <SignOutButton text={text.signOut} />}
        </div>
      </Screen>
    </LockedWhenIdle>
  )
}
