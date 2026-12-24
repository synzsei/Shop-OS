import Link from 'next/link'
import { currentStoreActor } from '@/app/current-store-actor'
import { StoreScreen } from '@/app/store-screen'
import { ButtonLink } from '@/components/button'
import { appDeps } from '@/server/app-deps'
import { listStaff } from '@/server/operations'
import { getText } from '@/text'

export default async function StaffPage() {
  const actor = await currentStoreActor()
  const staff = await listStaff(appDeps(), actor)
  const text = getText().staff
  return (
    <StoreScreen title={text.title} back={{ href: '/', words: text.back }}>
      {actor.role === 'owner' && (
        <ButtonLink look="main" href="/staff/new">
          {text.add}
        </ButtonLink>
      )}
      <p className="text-ink-soft mt-4">{text.note}</p>
      <ul className="divide-line/40 mt-4 divide-y">
        {staff.map(({ id, name, role, hasPin, locked }) => (
          <li key={id}>
            <Link href={`/staff/${id}`} className="flex items-baseline justify-between gap-4 py-3">
              <span className="wrap-anywhere">
                <span className="block text-lg font-semibold">{name}</span>
                <span className="text-ink-soft text-sm">{text.roles[role]}</span>
              </span>
              {locked && <span className="text-wrong shrink-0 font-semibold">{text.locked}</span>}
              {!hasPin && <span className="text-ink-soft shrink-0">{text.noPin}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </StoreScreen>
  )
}
