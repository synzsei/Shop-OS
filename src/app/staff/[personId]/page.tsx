import { notFound } from 'next/navigation'
import { currentStoreActor } from '@/app/current-store-actor'
import { StoreScreen } from '@/app/store-screen'
import { Button } from '@/components/button'
import { mostWrongTries, pinLengthOf } from '@/pin'
import { appDeps } from '@/server/app-deps'
import { viewPerson } from '@/server/operations'
import { getText, timeToRead } from '@/text'
import {
  deactivateCashierAction,
  renameCashierAction,
  resetCashierPinAction,
  setOwnPinAction,
  unlockPinAction,
} from '../actions'
import { StaffForm } from '../staff-form'

export default async function PersonPage({ params }: PageProps<'/staff/[personId]'>) {
  const { personId } = await params
  const actor = await currentStoreActor()
  const person = await viewPerson(appDeps(), actor, { personId })
  if (!person) notFound()

  const { person: text, staffForm } = getText()
  const mayManage = actor.role === 'owner'
  const digits = pinLengthOf(person.role)
  return (
    <StoreScreen title={person.name} back={{ href: '/staff', words: text.back }}>
      {person.locked && mayManage && (
        <form action={unlockPinAction.bind(null, person.id)} className="mb-8 space-y-3">
          <p className="border-wrong border-l-4 pl-3">{text.lockedNote(mostWrongTries)}</p>
          <Button look="quiet" type="submit">
            {text.unlock}
          </Button>
        </form>
      )}
      {person.isYou && (
        <StaffForm
          text={staffForm}
          action={setOwnPinAction}
          submit={text.saveYours}
          name={{ label: text.yourName, saved: person.chosenName ?? '' }}
          pin={{ label: text.yourPin, hint: text.yourPinHint(digits), digits, invalid: text.pinInvalid(digits) }}
        />
      )}
      {person.role === 'cashier' && mayManage && (
        <>
          <StaffForm
            text={staffForm}
            action={renameCashierAction.bind(null, person.id)}
            submit={text.rename}
            name={{ label: text.name, saved: person.name }}
          />
          <div className="mt-10">
            <StaffForm
              text={staffForm}
              action={resetCashierPinAction.bind(null, person.id)}
              submit={text.resetPin}
              pin={{ label: text.newPin, hint: text.pinHint(digits), digits, invalid: text.pinInvalid(digits) }}
            />
          </div>
          <form action={deactivateCashierAction.bind(null, person.id)} className="mt-10 space-y-3">
            <p className="text-ink-soft">{text.deactivateNote}</p>
            <Button look="quiet" type="submit">
              {text.deactivate}
            </Button>
          </form>
        </>
      )}
      {person.unlocks.length > 0 && (
        <>
          <h2 className="mt-10 text-xl font-bold">{text.unlocks}</h2>
          <ul className="divide-line/40 mt-2 divide-y">
            {person.unlocks.map(({ id, approvedBy, approvedAt }) => (
              <li key={id} className="py-3 wrap-anywhere">
                {text.unlockedBy(approvedBy, timeToRead(approvedAt))}
              </li>
            ))}
          </ul>
        </>
      )}
    </StoreScreen>
  )
}
