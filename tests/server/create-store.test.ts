import { sql } from 'drizzle-orm'
import { expect, test } from 'vitest'
import { createStore, viewStore } from '@/server/operations'
import { browserOn, newEmail, serverAt, signedInLogin, storeActor } from './support'

test('an Owner signs up, creates a Store and finds it has exactly one Branch', async () => {
  const deps = serverAt('2027-01-15T08:00:00+08:00')
  const browser = browserOn(deps)
  await browser.signUp(newEmail())

  const created = await createStore(deps, await signedInLogin(browser), { name: '  Aling Nena Store ' })

  expect(created).toEqual({ ok: true })
  const actor = await storeActor(browser)
  expect(actor.role).toBe('owner')
  const store = await viewStore(deps, actor)
  expect(store.name).toBe('Aling Nena Store')
  expect(store.createdAt).toEqual(new Date('2027-01-15T00:00:00Z'))
  expect(store.branches).toHaveLength(1)
})

test.each([
  ['', 'name-missing'],
  ['   ', 'name-missing'],
  ['x'.repeat(101), 'name-too-long'],
])('a Store named %j is refused', async (name, error) => {
  const deps = serverAt('2027-01-15T08:00:00+08:00')
  const browser = browserOn(deps)
  await browser.signUp(newEmail())

  expect(await createStore(deps, await signedInLogin(browser), { name })).toEqual({ ok: false, error })
  expect((await signedInLogin(browser)).storeActor).toBeNull()
})

test('tapping twice creates one Store', async () => {
  const deps = serverAt('2027-01-15T08:00:00+08:00')
  const browser = browserOn(deps)
  await browser.signUp(newEmail())
  const login = await signedInLogin(browser)
  // Connections opened beforehand, or the first tap would finish while the second is still connecting.
  await Promise.all(Array.from({ length: 4 }, () => deps.db.execute(sql`select pg_sleep(0.05)`)))

  const results = await Promise.all([
    createStore(deps, login, { name: 'Aling Nena Store' }),
    createStore(deps, login, { name: 'Aling Nena Store' }),
  ])

  expect(results).toContainEqual({ ok: true })
  expect(results).toContainEqual({ ok: false, error: 'already-has-store' })
})

test('a Store created in one browser is there in another that was already signed in', async () => {
  const deps = serverAt('2027-01-15T08:00:00+08:00')
  const email = newEmail()
  const phone = browserOn(deps)
  await phone.signUp(email)
  const laptop = browserOn(deps)
  await laptop.signIn(email)

  await createStore(deps, await signedInLogin(phone), { name: 'Aling Nena Store' })

  expect((await viewStore(deps, await storeActor(laptop))).name).toBe('Aling Nena Store')
})
