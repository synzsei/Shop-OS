import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { Client, escapeIdentifier, escapeLiteral } from 'pg'
import { appRole } from './schema'

/**
 * Brings a database up to date as its owner, first making the app's restricted role if it is missing.
 * The role's name and password come from the URL the app will connect with.
 */
export async function migrateDatabase({ ownerUrl, appUrl }: { ownerUrl: string; appUrl: string }) {
  const { username, password } = new URL(appUrl)
  if (username !== appRole.name) {
    throw new Error(`DATABASE_URL must connect as ${appRole.name}, not ${username || 'an unnamed role'}`)
  }

  const client = new Client({ connectionString: ownerUrl })
  await client.connect()
  try {
    const find = () =>
      client.query<{ unrestricted: boolean }>(
        'select rolsuper or rolbypassrls as unrestricted from pg_roles where rolname = $1',
        [appRole.name],
      )
    let [role] = (await find()).rows
    if (!role) {
      await client.query(
        `create role ${escapeIdentifier(appRole.name)} login password ${escapeLiteral(decodeURIComponent(password))}`,
      )
      ;[role] = (await find()).rows
    }
    // Roles made in the Neon console can bypass row-level security, unlike roles made with SQL.
    if (role?.unrestricted) {
      throw new Error(`${appRole.name} can bypass row-level security. Drop it and let this script create it.`)
    }
    await migrate(drizzle(client), { migrationsFolder: 'drizzle' })
  } finally {
    await client.end()
  }
}
