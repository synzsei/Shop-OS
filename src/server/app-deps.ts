import { headers } from 'next/headers'
import { cache } from 'react'
import { connect } from '@/db/client'
import { createAuth } from './auth'
import type { Deps } from './deps'
import { deviceFrom } from './device'
import { loginFrom } from './login'

function fromEnv(name: string) {
  const value = process.env[name]
  if (!value) throw new Error(`${name} is not set. See .env.example.`)
  return value
}

// Kept on globalThis so that reloading code in development does not open another pool of connections.
const shared = globalThis as { shopOsDeps?: Deps }

/** The running app's own dependencies. Built on first use, because a build has no database. */
export function appDeps(): Deps {
  if (!shared.shopOsDeps) {
    const db = connect(fromEnv('DATABASE_URL'))
    const now = () => new Date()
    const auth = createAuth({ db, baseUrl: fromEnv('BETTER_AUTH_URL'), secret: fromEnv('BETTER_AUTH_SECRET'), now })
    shared.shopOsDeps = { db, auth, now }
  }
  return shared.shopOsDeps
}

export const currentLogin = cache(async () => loginFrom(appDeps(), await headers()))
export const currentDevice = cache(async () => deviceFrom(appDeps(), await headers()))
