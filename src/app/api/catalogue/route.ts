import { type NextRequest, NextResponse } from 'next/server'
import { keepDeviceCredential } from '@/app/device-cookie'
import { appDeps, currentDevice } from '@/server/app-deps'
import { deviceCookieName } from '@/server/device'
import { fetchCatalogue } from '@/server/operations'

/**
 * Sends the Device what it sells. The page says which Device it was opened as, because the browser may have been
 * registered for another Store since. That is only checked, and never decides whose catalogue is sent.
 */
export async function GET(request: NextRequest) {
  const device = await currentDevice()
  const credential = request.cookies.get(deviceCookieName)?.value
  if (!device || !credential) return new NextResponse(null, { status: 401 })

  const { searchParams } = request.nextUrl
  if (searchParams.get('device') !== device.deviceId) return new NextResponse(null, { status: 409 })

  const fetched = await fetchCatalogue(appDeps(), device, { have: searchParams.get('have') })
  const response = NextResponse.json(fetched, { headers: { 'cache-control': 'no-store' } })
  // Renewed while the Device is in use, so that it is never forgotten halfway through a day.
  keepDeviceCredential(response, credential)
  return response
}
