import { type NextRequest, NextResponse } from 'next/server'
import { appDeps, currentDevice } from '@/server/app-deps'
import type { Deps } from '@/server/deps'
import { type DeviceActor, deviceCookieName } from '@/server/device'
import { keepDeviceCredential } from './device-cookie'

/**
 * Answers a selling screen. The page says which Device it was opened as, because the browser may have been registered
 * for another Store since. That is only checked, and never decides whose Store it is.
 */
export async function answerDevice(
  request: NextRequest,
  answer: (deps: Deps, device: DeviceActor) => Promise<object>,
): Promise<NextResponse> {
  const device = await currentDevice()
  const credential = request.cookies.get(deviceCookieName)?.value
  if (!device || !credential) return new NextResponse(null, { status: 401 })
  if (request.nextUrl.searchParams.get('device') !== device.deviceId) return new NextResponse(null, { status: 409 })

  const response = NextResponse.json(await answer(appDeps(), device), { headers: { 'cache-control': 'no-store' } })
  // Renewed while the Device is in use, so that it is never forgotten halfway through a day.
  keepDeviceCredential(response, credential)
  return response
}
