import { sql } from 'drizzle-orm'
import { expect, test } from 'vitest'
import { listDevices, registerDevice } from '@/server/operations'
import { browserOn, newDevice, newOwner, serverAt, storeActor } from './support'

const deps = serverAt('2027-01-15T08:00:00+08:00')

test('an Owner registers a Device, which is then known by its own credential and not by their login', async () => {
  const { actor, email } = await newOwner(deps, 'Aling Nena Store')
  const phone = browserOn(deps)
  await phone.signIn(email)
  const copiedLogin = phone.copy()

  expect(await phone.registerDevice('  Counter phone ')).toMatchObject({ ok: true })

  expect(await phone.currentDevice()).toMatchObject({ storeId: actor.storeId, prefix: 'A' })
  expect(await phone.currentLogin()).toBeNull()
  expect(await copiedLogin.currentLogin()).toBeNull()
  expect(await listDevices(deps, actor)).toEqual([
    { id: expect.any(String), name: 'Counter phone', prefix: 'A', registeredAt: new Date('2027-01-15T00:00:00Z') },
  ])
})

test('each Device in a Store gets the next prefix, and another Store starts from A again', async () => {
  const { actor, email } = await newOwner(deps, 'Aling Nena Store')
  const other = await newOwner(deps, 'Mang Jun Store')

  for (let n = 1; n <= 28; n++) await newDevice(deps, { email })
  await newDevice(deps, { email: other.email })

  const prefixes = (await listDevices(deps, actor)).map(({ prefix }) => prefix)
  expect(prefixes.toSorted((a, b) => a.length - b.length || a.localeCompare(b))).toEqual([
    ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    'AA',
    'AB',
  ])
  expect(await listDevices(deps, other.actor)).toMatchObject([{ prefix: 'A' }])
})

/** Opens connections beforehand, or the first of two calls would finish while the second is still connecting. */
const readyForTwoAtOnce = () => Promise.all(Array.from({ length: 4 }, () => deps.db.execute(sql`select pg_sleep(0.05)`)))

test('two Devices registered at once get different prefixes', async () => {
  const { actor, email } = await newOwner(deps, 'Aling Nena Store')
  const [phone, tablet] = [browserOn(deps), browserOn(deps)]
  await Promise.all([phone.signIn(email), tablet.signIn(email)])
  await readyForTwoAtOnce()

  const registered = await Promise.all([phone.registerDevice('Phone'), tablet.registerDevice('Tablet')])

  expect(registered).toMatchObject([{ ok: true }, { ok: true }])
  expect((await listDevices(deps, actor)).map(({ prefix }) => prefix).toSorted()).toEqual(['A', 'B'])
})

test('tapping twice registers one Device', async () => {
  const { browser, email } = await newOwner(deps, 'Aling Nena Store')
  const actor = await storeActor(browser)
  await readyForTwoAtOnce()

  const results = await Promise.all([
    registerDevice(deps, actor, { name: 'Phone' }),
    registerDevice(deps, actor, { name: 'Phone' }),
  ])

  expect(results).toContainEqual({ ok: true, credential: expect.any(String) })
  expect(results).toContainEqual({ ok: false, error: 'signed-out' })
  await browser.signIn(email)
  expect(await listDevices(deps, await storeActor(browser))).toHaveLength(1)
})

test.each([
  ['  ', 'name-missing'],
  ['x'.repeat(101), 'name-too-long'],
])('a Device named %j is refused, and the Owner stays signed in to try again', async (name, error) => {
  const { browser, actor } = await newOwner(deps, 'Aling Nena Store')

  expect(await browser.registerDevice(name)).toEqual({ ok: false, error })

  expect(await browser.currentDevice()).toBeNull()
  expect(await browser.currentLogin()).not.toBeNull()
  expect(await listDevices(deps, actor)).toEqual([])
})

test('registering ends only the login it was done with', async () => {
  const { browser: laptop, email } = await newOwner(deps, 'Aling Nena Store')

  await newDevice(deps, { email })

  expect(await laptop.currentLogin()).not.toBeNull()
})

test('a made-up credential is no Device', async () => {
  const { email } = await newOwner(deps, 'Aling Nena Store')
  await newDevice(deps, { email })

  const thief = browserOn(deps, new Map([['shop-os.device', 'x'.repeat(43)]]))

  expect(await thief.currentDevice()).toBeNull()
  expect(await browserOn(deps).currentDevice()).toBeNull()
})
