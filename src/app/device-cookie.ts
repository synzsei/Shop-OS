import type { NextResponse } from 'next/server'
import { appDeps } from '@/server/app-deps'
import { deviceCookieName } from '@/server/device'

/** The longest that Chrome keeps any cookie. */
const longestSeconds = 400 * 24 * 60 * 60

/** Has the browser keep its Device's credential where no script can read it. */
export function keepDeviceCredential(response: NextResponse, credential: string) {
  response.cookies.set(deviceCookieName, credential, {
    httpOnly: true,
    secure: appDeps().auth.options.baseURL.startsWith('https:'),
    sameSite: 'lax',
    path: '/',
    maxAge: longestSeconds,
  })
}
