import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { makeSignature } from 'better-auth/crypto'
import { organization } from 'better-auth/plugins'
import type { Db } from '@/db/client'
import * as schema from '@/db/schema'
import { locksAfter } from '@/idle-lock'
import { isFromDevice } from './device'

export type Auth = ReturnType<typeof createAuth>

/** Logins for Owners and Managers (ADR-0003). A Better Auth organization is a Store (ADR-0001). */
export function createAuth({ db, baseUrl, secret, now }: {
  db: Db
  baseUrl: string
  secret: string
  now: () => Date
}) {
  return betterAuth({
    baseURL: baseUrl,
    secret,
    database: drizzleAdapter(db, { provider: 'pg', schema, transaction: true }),
    advanced: { database: { generateId: 'uuid' } },
    emailAndPassword: { enabled: true },
    session: { additionalFields: { locksAt: { type: 'date', required: false, input: false } } },
    databaseHooks: {
      session: {
        create: {
          // Whoever signs in on a Device is not left signed in on it (ADR-0003). A made-up credential only does
          // the same to its own login, so there is no need to look it up.
          before: async (session, context) => ({
            data: { ...session, locksAt: isFromDevice(context?.headers) ? locksAfter(now()) : null },
          }),
        },
      },
    },
    plugins: [
      organization({
        schema: {
          session: { fields: { activeOrganizationId: 'activeStoreId' } },
          organization: { modelName: 'store' },
          member: { fields: { organizationId: 'storeId' } },
          invitation: { fields: { organizationId: 'storeId' } },
        },
      }),
    ],
  })
}

/** What a browser keeps for a session that an operation of ours has begun, in the way that Better Auth reads it. */
export async function sessionCookie(auth: Auth, token: string) {
  const { authCookies, secret } = await auth.$context
  const { name, attributes } = authCookies.sessionToken
  return { name, value: `${token}.${await makeSignature(token, secret)}`, attributes }
}

/** Better Auth's routes that browsers may call. Its others could change a Store without going through our operations. */
const openRoutes = new Set(['/api/auth/sign-up/email', '/api/auth/sign-in/email', '/api/auth/sign-out'])

export async function handleAuthRequest(auth: Auth, request: Request): Promise<Response> {
  if (!openRoutes.has(new URL(request.url).pathname)) return new Response(null, { status: 404 })
  return auth.handler(request)
}
