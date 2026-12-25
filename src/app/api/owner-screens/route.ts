import { NextResponse } from 'next/server'
import type { PinAnswer } from '@/pin'
import { appDeps, currentDevice } from '@/server/app-deps'
import { sessionCookie } from '@/server/auth'
import { openOwnerScreens } from '@/server/operations'

const answerWith = (answer: PinAnswer) => NextResponse.json({ answer })

/** Opens the owner screens on the Device that asks, if the PIN is right. This is not a form action, as in api/devices. */
export async function POST(request: Request) {
  const device = await currentDevice()
  if (!device) return new NextResponse(null, { status: 401 })

  const body = (await request.json().catch(() => null)) as { personId?: unknown; pin?: unknown } | null
  if (typeof body?.personId !== 'string' || typeof body.pin !== 'string') return new NextResponse(null, { status: 400 })
  const opened = await openOwnerScreens(appDeps(), device, { personId: body.personId, pin: body.pin })
  if (opened.ok) {
    const response = answerWith('right')
    const { name, value, attributes } = await sessionCookie(appDeps().auth, opened.sessionToken)
    response.cookies.set(name, value, { ...attributes, sameSite: 'lax' })
    return response
  }
  switch (opened.error) {
    case 'pin-locked':
      return answerWith('locked')
    case 'pin-wrong':
      return answerWith({ triesLeft: opened.triesLeft })
    case 'pin-invalid':
      return new NextResponse(null, { status: 400 })
    case 'no-such-person':
      return new NextResponse(null, { status: 409 })
  }
}
