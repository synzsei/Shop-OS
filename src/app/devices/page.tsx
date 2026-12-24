import { currentStoreActor } from '@/app/current-store-actor'
import { StoreScreen } from '@/app/store-screen'
import { ButtonLink } from '@/components/button'
import { SignOutButton } from '@/components/sign-out-button'
import { appDeps, currentDevice } from '@/server/app-deps'
import { listDevices, viewStore } from '@/server/operations'
import { getText, timeToRead } from '@/text'
import { OfflineLimitForm } from './offline-limit-form'

export default async function DevicesPage() {
  const actor = await currentStoreActor()
  const devices = await listDevices(appDeps(), actor)
  const { offlineLimitDays } = await viewStore(appDeps(), actor)
  const thisDevice = await currentDevice()
  const registered = devices.some(({ id }) => id === thisDevice?.deviceId)
  const { devices: text, offlineLimit, signOut } = getText()
  return (
    <StoreScreen title={text.title} back={{ href: '/', words: text.back }}>
      {registered ? (
        // Whoever sells next must not find the Owner still signed in (ADR-0003).
        <SignOutButton look="main" text={{ ...signOut, submit: text.toSell }} />
      ) : (
        <ButtonLink look="main" href="/devices/new">
          {text.register}
        </ButtonLink>
      )}
      {devices.length === 0 && <p className="text-ink-soft mt-6 text-lg">{text.none}</p>}
      <ul className="divide-line/40 mt-4 divide-y">
        {devices.map((device) => (
          <li key={device.id} className="flex items-center gap-4 py-3">
            <span className="bg-board text-lettering font-sign flex h-12 min-w-12 items-center justify-center rounded-md px-2 text-2xl">
              {device.prefix}
            </span>
            <span className="wrap-anywhere">
              <span className="block text-lg font-semibold">{device.name}</span>
              <span className="text-ink-soft text-sm">
                {device.id === thisDevice?.deviceId ? text.thisDevice : text.registered(timeToRead(device.registeredAt))}
              </span>
            </span>
          </li>
        ))}
      </ul>
      {devices.length > 0 && <p className="text-ink-soft mt-4">{text.prefixNote}</p>}
      {actor.role === 'owner' && <OfflineLimitForm text={offlineLimit} days={offlineLimitDays} />}
    </StoreScreen>
  )
}
