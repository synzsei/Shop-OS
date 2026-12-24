import { redirect } from 'next/navigation'
import { currentStoreActor } from '@/app/current-store-actor'
import { StoreScreen } from '@/app/store-screen'
import { currentDevice } from '@/server/app-deps'
import { getText } from '@/text'
import { RegisterDeviceForm } from './register-device-form'

export default async function RegisterDevicePage() {
  const { storeId } = await currentStoreActor()
  // Registering it a second time would leave the first registration in the Owner's list with nothing behind it.
  if ((await currentDevice())?.storeId === storeId) redirect('/devices')
  const text = getText()
  return (
    <StoreScreen title={text.registerDevice.title} back={{ href: '/devices', words: text.registerDevice.back }}>
      <RegisterDeviceForm text={text.registerDevice} />
    </StoreScreen>
  )
}
