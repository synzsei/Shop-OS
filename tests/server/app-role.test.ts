import { sql } from 'drizzle-orm'
import { expect, test } from 'vitest'
import { newOwner, serverAt } from './support'

const deps = serverAt('2027-01-15T08:00:00+08:00')

test("the app connects as its own role, which owns nothing", async () => {
  const { rows } = await deps.db.execute(sql`
    select current_user as role, rolsuper, rolbypassrls, rolcreaterole,
      (select count(*)::int from pg_class where relowner = pg_roles.oid) as owned
    from pg_roles where rolname = current_user`)
  expect(rows).toEqual([
    { role: 'shop_os_app', rolsuper: false, rolbypassrls: false, rolcreaterole: false, owned: 0 },
  ])
})

test.each([
  ['switch row-level security off for itself', sql`set local row_security = off`, 'row-level security policy'],
  ['disable it on a table', sql`alter table branch disable row level security`, 'must be owner'],
  ['drop a policy', sql`drop policy store_separation on branch`, 'must be owner'],
  ['give itself the right to bypass it', sql`alter role shop_os_app bypassrls`, 'permission denied'],
  ["become the tables' owner", sql`select set_config('role', tableowner, true) from pg_tables where tablename = 'branch'`, 'permission denied'],
  ['delete a Product', sql`delete from product`, 'permission denied'],
  ['delete a Device', sql`delete from device`, 'permission denied'],
  ['rewrite the price history', sql`update price_change set old_price_centavos = 1`, 'permission denied'],
  ['erase the price history', sql`delete from price_change`, 'permission denied'],
])('the role cannot %s', async (_what, trick, refusal) => {
  await newOwner(deps, 'Aling Nena Store')

  const bypass = deps.db.transaction(async (tx) => {
    await tx.execute(trick)
    return tx.execute(sql`select * from branch`)
  })

  await expect(bypass).rejects.toMatchObject({ cause: { message: expect.stringContaining(refusal) } })
})
