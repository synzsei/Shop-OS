import { redirect } from 'next/navigation'
import { currentDevice } from '@/server/app-deps'
import { SellingScreen } from './selling-screen'

export default async function SellPage() {
  const device = await currentDevice()
  if (!device) redirect('/')
  return <SellingScreen deviceId={device.deviceId} prefix={device.prefix} />
}
