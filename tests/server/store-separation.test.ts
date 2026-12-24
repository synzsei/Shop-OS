import { eq, getTableName, is, sql } from 'drizzle-orm'
import { PgTable } from 'drizzle-orm/pg-core'
import { describe, expect, test } from 'vitest'
import { inStore, type Tx } from '@/db/client'
import * as schema from '@/db/schema'
import type { Deps } from '@/server/deps'
import type { StoreActor } from '@/server/login'
import * as operations from '@/server/operations'
import { type Browser, browserOn, newEmail, newOwner, serverAt, signedInLogin } from './support'

/**
 * JOIN HERE. Every operation has an entry, and leaving one out is a type error. An entry has Store A do its best
 * to reach Store B: it sends B's IDs wherever the operation takes input, even input the types do not allow.
 * It returns what A got back.
 */
const attempts: Record<keyof typeof operations, (a: Owner, b: Owner) => Promise<unknown>> = {
  createStore: async (_a, b) => {
    const browser = browserOn(deps)
    await browser.signUp(newEmail())
    const input = { name: 'Another Store', id: b.actor.storeId, storeId: b.actor.storeId }
    return operations.createStore(deps, await signedInLogin(browser), input)
  },
  viewStore: (a, b) => {
    const viewStore = operations.viewStore as (...args: [Deps, StoreActor, ...unknown[]]) => Promise<unknown>
    return viewStore(deps, a.actor, { storeId: b.actor.storeId })
  },
}

/** Tables about a person's login, not about a Store. Everything else must be separated by Store. */
const loginTables = ['user', 'session', 'account', 'verification']

type Owner = { browser: Browser; actor: StoreActor }

const deps = serverAt('2027-01-15T08:00:00+08:00')

const twoStores = async () => ({
  a: await newOwner(deps, 'Store A'),
  b: await newOwner(deps, 'Store B with a secret name'),
})

const storeTables = Object.values(schema)
  .filter((value) => is(value, PgTable))
  .map(getTableName)
  .filter((name) => !loginTables.includes(name))

const storeColumn = (table: string) => sql.identifier(table === 'store' ? 'id' : 'store_id')

async function rowsOf(tx: Tx, table: string, storeId: string) {
  const { rows } = await tx.execute(
    sql`select * from ${sql.identifier(table)} where ${storeColumn(table)} = ${storeId} order by id`,
  )
  return rows
}

function insertCopy(tx: Tx, table: string, row: unknown) {
  const copy = JSON.stringify({ ...(row as object), id: crypto.randomUUID() })
  const name = sql.identifier(table)
  return tx.execute(sql`insert into ${name} select * from json_populate_record(null::${name}, ${copy}::json)`)
}

const refusedBy = (table: string) => ({
  cause: { message: `new row violates row-level security policy for table "${table}"` },
})

async function appMay(right: string, table: string) {
  const { rows } = await deps.db.execute(sql`select has_table_privilege(quote_ident(${table}), ${right}) as allowed`)
  return rows[0]?.allowed === true
}

/** Everything a Store holds, as that Store sees it. */
async function everythingIn(storeId: string) {
  const everything: Record<string, unknown[]> = {}
  for (const table of storeTables) {
    if (await appMay('select', table)) {
      everything[table] = await inStore(deps.db, storeId, (tx) => rowsOf(tx, table, storeId))
    }
  }
  return everything
}

describe('operations', () => {
  test.each(Object.entries(attempts))("%s cannot read or change another Store's data", async (_name, attempt) => {
    const { a, b } = await twoStores()
    const before = await everythingIn(b.actor.storeId)

    const seen = JSON.stringify(await attempt(a, b))

    for (const row of Object.values(before).flat() as { id: string }[]) expect(seen).not.toContain(row.id)
    expect(seen).not.toContain('Store B')
    expect(await everythingIn(b.actor.storeId)).toEqual(before)
  })
})

describe('the session', () => {
  test('a Store ID sent while signing in is ignored', async () => {
    const { a, b } = await twoStores()
    const { email } = await newOwner(deps, 'Store C')
    const stolen = { activeStoreId: b.actor.storeId, activeOrganizationId: b.actor.storeId, storeId: b.actor.storeId }

    const signingUp = browserOn(deps)
    await signingUp.signUp(newEmail(), stolen)
    expect((await signedInLogin(signingUp)).storeActor).toBeNull()

    const signingIn = browserOn(deps)
    await signingIn.signIn(email, undefined, stolen)
    const { storeActor } = await signedInLogin(signingIn)
    expect(storeActor).not.toBeNull()
    expect([a.actor.storeId, b.actor.storeId]).not.toContain(storeActor?.storeId)
  })
})

describe('the session naming a Store', () => {
  test('gives nothing when the person does not belong to it', async () => {
    const { a, b } = await twoStores()

    await deps.db.update(schema.session).set({ activeStoreId: b.actor.storeId }).where(eq(schema.session.userId, a.actor.userId))

    expect((await signedInLogin(a.browser)).storeActor).toEqual(a.actor)
  })
})

describe('tables', () => {
  test.each(storeTables)('%s is separated by row-level security', async (table) => {
    const { rows } = await deps.db.execute(sql`
      select relrowsecurity as enabled from pg_class where oid = quote_ident(${table})::regclass`)
    expect(rows).toEqual([{ enabled: true }])
  })

  test.each(storeTables)("%s hides another Store's rows and refuses to change them", async (table) => {
    if (!(await appMay('select', table))) return
    const { a, b } = await twoStores()
    const before = await everythingIn(b.actor.storeId)
    // A new table needs a row here to prove anything, so have `newOwner` make one.
    expect(before[table]).not.toEqual([])

    const asA = <T>(work: (tx: Tx) => Promise<T>) => inStore(deps.db, a.actor.storeId, work)
    const name = sql.identifier(table)
    const column = storeColumn(table)
    const storeB = b.actor.storeId

    expect(await asA((tx) => rowsOf(tx, table, storeB))).toEqual([])
    if (await appMay('update', table)) {
      const changed = await asA((tx) => tx.execute(sql`update ${name} set id = id where ${column} = ${storeB}`))
      expect(changed.rowCount).toBe(0)
    }
    if (await appMay('delete', table)) {
      const deleted = await asA((tx) => tx.execute(sql`delete from ${name} where ${column} = ${storeB}`))
      expect(deleted.rowCount).toBe(0)
    }
    if (await appMay('insert', table)) {
      await expect(asA((tx) => insertCopy(tx, table, before[table]?.[0]))).rejects.toMatchObject(refusedBy(table))
    }
    expect(await everythingIn(storeB)).toEqual(before)
  })

  test.each(storeTables)('%s is closed when an operation forgets to set the Store', async (table) => {
    if (!(await appMay('select', table))) return
    const { actor } = await newOwner(deps, 'Store A')
    const row = (await everythingIn(actor.storeId))[table]?.[0]

    expect(await deps.db.transaction((tx) => rowsOf(tx, table, actor.storeId))).toEqual([])
    expect(await inStore(deps.db, '', (tx) => rowsOf(tx, table, actor.storeId))).toEqual([])
    if (await appMay('insert', table)) {
      const insert = deps.db.transaction((tx) => insertCopy(tx, table, row))
      await expect(insert).rejects.toMatchObject(refusedBy(table))
    }
  })
})
