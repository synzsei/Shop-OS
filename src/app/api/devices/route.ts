import { NextResponse } from 'next/server'
import { keepDeviceCredential } from '@/app/device-cookie'
import { appDeps, currentLogin } from '@/server/app-deps'
import { registerDevice } from '@/server/operations'

/** Registers the browser that asks. This is not a form action, because those keep owner screens in the browser. */
export async function POST(request: Request) {
  const actor = (await currentLogin())?.storeActor
  if (!actor) return NextResponse.json({ error: 'signed-out' }, { status: 401 })

  const body = (await request.json().catch(() => null)) as { name?: unknown } | null
  const name = typeof body?.name === 'string' ? body.name : ''
  const registered = await registerDevice(appDeps(), actor, { name })
  if (!registered.ok) return NextResponse.json({ error: registered.error }, { status: 400 })

  const response = NextResponse.json({})
  keepDeviceCredential(response, registered.credential)
  // The login has already ended. This clears what it left in the browser.
  const signedOut = await appDeps().auth.api.signOut({ headers: request.headers, returnHeaders: true })
  for (const cookie of signedOut.headers.getSetCookie()) response.headers.append('set-cookie', cookie)
  return response
}
