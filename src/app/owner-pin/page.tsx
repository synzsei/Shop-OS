import { redirect } from 'next/navigation'
import { ButtonLink } from '@/components/button'
import { Screen } from '@/components/screen'
import { Signboard } from '@/components/signboard'
import { TextLink } from '@/components/text-link'
import { longestIdleMinutes } from '@/idle-lock'
import { appDeps, currentDevice, currentLogin } from '@/server/app-deps'
import { listOwnerScreenPeople } from '@/server/operations'
import { getText } from '@/text'
import { OwnerPinForm } from './owner-pin-form'

/** Stands in front of every owner screen on a Device, even one that asks nobody for a PIN to sell (ADR-0003). */
export default async function OwnerPinPage() {
  const device = await currentDevice()
  if (!device || (await currentLogin())) redirect('/')
  const people = await listOwnerScreenPeople(appDeps(), device)
  const { appName, ownerPin: text, pins } = getText()
  return (
    <Screen sign={<Signboard>{appName}</Signboard>}>
      <h1 className="text-2xl font-bold">{text.title}</h1>
      {people.length > 0 ? (
        <>
          <p className="text-ink-soft mt-2 mb-6 text-lg">{text.note(longestIdleMinutes)}</p>
          <OwnerPinForm people={people} />
          <p className="mt-10">
            <TextLink href="/sign-in">{text.signIn}</TextLink>
          </p>
        </>
      ) : (
        <>
          <p className="mt-2 mb-8 text-lg">{pins.noApprover}</p>
          <ButtonLink look="main" href="/sign-in">
            {text.signIn}
          </ButtonLink>
        </>
      )}
      <p className="mt-2">
        <TextLink href="/sell">{text.toSelling}</TextLink>
      </p>
    </Screen>
  )
}
