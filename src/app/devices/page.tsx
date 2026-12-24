import { currentStoreActor } from '@/app/current-store-actor'
import { StoreScreen } from '@/app/store-screen'
import { ButtonLink } from '@/components/button'
import { appDeps, currentDevice } from '@/server/app-deps'
import { listDevices } from '@/server/operations'
import { getText, timeToRead } from '@/text'

export default async function DevicesPage() {
  const devices = await listDevices(appDeps(), await currentStoreActor())
  const thisDevice = await currentDevice()
  const registered = devices.some(({ id }) => id === thisDevice?.deviceId)
  const text = getText().devices
  return (
    <StoreScreen title={text.title} back={{ href: '/', words: text.back }}>
      <ButtonLink look="main" href={registered ? '/sell' : '/devices/new'}>
        {registered ? text.toSell : text.register}
      </ButtonLink>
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
    </StoreScreen>
  )
}
