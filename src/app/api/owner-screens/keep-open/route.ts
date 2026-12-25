import { NextResponse } from 'next/server'
import { appDeps, currentLogin } from '@/server/app-deps'
import { keepOpen } from '@/server/login'

/** Hears from an owner screen on a Device that somebody is using it. */
export async function POST() {
  const login = await currentLogin()
  const open = login !== null && (await keepOpen(appDeps(), login))
  return new NextResponse(null, { status: open ? 204 : 401 })
}
