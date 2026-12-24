import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { organization } from 'better-auth/plugins'
import type { Db } from '@/db/client'
import * as schema from '@/db/schema'

export type Auth = ReturnType<typeof createAuth>

/** Logins for Owners and Managers (ADR-0003). A Better Auth organization is a Store (ADR-0001). */
export function createAuth({ db, baseUrl, secret }: { db: Db; baseUrl: string; secret: string }) {
  return betterAuth({
    baseURL: baseUrl,
    secret,
    database: drizzleAdapter(db, { provider: 'pg', schema, transaction: true }),
    advanced: { database: { generateId: 'uuid' } },
    emailAndPassword: { enabled: true },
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

/** Better Auth's routes that browsers may call. Its others could change a Store without going through our operations. */
const openRoutes = new Set(['/api/auth/sign-up/email', '/api/auth/sign-in/email', '/api/auth/sign-out'])

export async function handleAuthRequest(auth: Auth, request: Request): Promise<Response> {
  if (!openRoutes.has(new URL(request.url).pathname)) return new Response(null, { status: 404 })
  return auth.handler(request)
}
