import { sql } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import * as schema from './schema'

export function connect(url: string) {
  // A plain TCP pool, because setting the current Store needs interactive transactions.
  return drizzle(new Pool({ connectionString: url }), { schema, casing: 'snake_case' })
}

export type Db = ReturnType<typeof connect>
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]

/** Makes a Store current until the transaction ends. From here, row-level security hides every other Store. */
export async function enterStore(tx: Tx, storeId: string) {
  await tx.execute(sql`select set_config('app.store_id', ${storeId}, true)`)
}

/** Until a Store is entered, lets a transaction see which Stores this person belongs to, and nothing more. */
export async function enterAsPerson(tx: Tx, userId: string) {
  await tx.execute(sql`select set_config('app.user_id', ${userId}, true)`)
}

/** Until a Store is entered, lets a transaction see the one Device that holds this credential, and nothing more. */
export async function enterAsDevice(tx: Tx, credentialHash: string) {
  await tx.execute(sql`select set_config('app.device_credential_hash', ${credentialHash}, true)`)
}

export function inStore<T>(db: Db, storeId: string, work: (tx: Tx) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await enterStore(tx, storeId)
    return work(tx)
  })
}
