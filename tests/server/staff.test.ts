import { describe, expect, test } from 'vitest'
import { pinMatches } from '@/pin'
import type { DeviceActor } from '@/server/device'
import type { StoreActor } from '@/server/login'
import {
  addCashier,
  deactivateCashier,
  fetchCatalogue,
  listStaff,
  renameCashier,
  resetCashierPin,
  setOwnPin,
  viewPerson,
} from '@/server/operations'
import { addedCashier, newDevice, newOwner, serverAt } from './support'

const deps = serverAt('2027-01-15T08:00:00+08:00')

async function storeWithDevice() {
  const { actor: owner, email } = await newOwner(deps, 'Aling Nena Store')
  const { actor: device } = await newDevice(deps, { email })
  return { owner, device, email }
}

/** Who may sell, as a Device is told. */
async function peopleOn(device: DeviceActor) {
  const fetched = await fetchCatalogue(deps, device, { have: null })
  if (!fetched.changed) throw new Error('A Device with no copy was told nothing has changed')
  return fetched.people
}

const staffNames = async (owner: StoreActor) => (await listStaff(deps, owner)).map(({ name }) => name)

test('an Owner adds a Cashier with a name and a PIN, which a Device is only given hashed', async () => {
  const { owner, device } = await storeWithDevice()

  expect(await addCashier(deps, owner, { name: '  Ana ', pin: '4071' })).toMatchObject({ ok: true })

  expect(await listStaff(deps, owner)).toMatchObject([
    { role: 'owner', hasPin: false },
    { name: 'Ana', role: 'cashier', hasPin: true, locked: false },
  ])
  const people = await peopleOn(device)
  expect(people).toMatchObject([{ role: 'owner', pinHash: null }, { name: 'Ana', role: 'cashier' }])
  const pinHash = people[1]?.pinHash ?? ''
  expect(pinHash).not.toContain('4071')
  expect(await pinMatches('4071', pinHash)).toBe(true)
  expect(await pinMatches('4072', pinHash)).toBe(false)
})

test.each([
  [{ name: ' ', pin: '4071' }, 'name-missing'],
  [{ name: 'x'.repeat(101), pin: '4071' }, 'name-too-long'],
  [{ name: 'Ana', pin: '407' }, 'pin-invalid'],
  [{ name: 'Ana', pin: '40711' }, 'pin-invalid'],
  [{ name: 'Ana', pin: '40a1' }, 'pin-invalid'],
])('a Cashier typed as %j is refused', async (typed, error) => {
  const { owner } = await storeWithDevice()

  expect(await addCashier(deps, owner, typed)).toEqual({ ok: false, error })

  expect(await listStaff(deps, owner)).toHaveLength(1)
})

test('an Owner renames a Cashier', async () => {
  const { owner, device, email } = await storeWithDevice()
  const personId = await addedCashier(deps, owner, { name: 'Ana', pin: '4071' })

  expect(await renameCashier(deps, owner, { personId, name: ' ' })).toEqual({ ok: false, error: 'name-missing' })
  expect(await renameCashier(deps, owner, { personId, name: 'Ana Cruz' })).toEqual({ ok: true })

  expect(await staffNames(owner)).toEqual([email, 'Ana Cruz'])
  expect(await peopleOn(device)).toMatchObject([{}, { name: 'Ana Cruz' }])
})

test("a Cashier's new PIN replaces the old one", async () => {
  const { owner, device } = await storeWithDevice()
  const personId = await addedCashier(deps, owner, { name: 'Ana', pin: '4071' })

  expect(await resetCashierPin(deps, owner, { personId, pin: '12345' })).toEqual({ ok: false, error: 'pin-invalid' })
  expect(await resetCashierPin(deps, owner, { personId, pin: '9258' })).toEqual({ ok: true })

  const pinHash = (await peopleOn(device))[1]?.pinHash ?? ''
  expect(await pinMatches('9258', pinHash)).toBe(true)
  expect(await pinMatches('4071', pinHash)).toBe(false)
})

test('a deactivated Cashier is gone from the Device and from what the Owner can manage', async () => {
  const { owner, device, email } = await storeWithDevice()
  const personId = await addedCashier(deps, owner, { name: 'Ana', pin: '4071' })

  expect(await deactivateCashier(deps, owner, { personId })).toEqual({ ok: true })

  expect(await staffNames(owner)).toEqual([email])
  expect(await peopleOn(device)).toHaveLength(1)
  expect(await viewPerson(deps, owner, { personId })).toBeNull()
  const refused = { ok: false, error: 'no-such-person' }
  expect(await renameCashier(deps, owner, { personId, name: 'Ana Cruz' })).toEqual(refused)
  expect(await resetCashierPin(deps, owner, { personId, pin: '9258' })).toEqual(refused)
  expect(await deactivateCashier(deps, owner, { personId })).toEqual(refused)
})

test('an Owner chooses their own 6-digit PIN, and gives a name to go with it', async () => {
  const { owner, device } = await storeWithDevice()
  // An email is private, and anyone can pick up a Device.
  expect(await peopleOn(device)).toMatchObject([{ name: null, pinHash: null }])

  expect(await setOwnPin(deps, owner, { name: '', pin: '407182' })).toEqual({ ok: false, error: 'name-missing' })
  expect(await setOwnPin(deps, owner, { name: 'Nena', pin: '4071' })).toEqual({ ok: false, error: 'pin-invalid' })
  expect(await setOwnPin(deps, owner, { name: 'Nena', pin: '407182' })).toEqual({ ok: true })

  const [nena] = await peopleOn(device)
  expect(nena).toMatchObject({ name: 'Nena', role: 'owner' })
  expect(await pinMatches('407182', nena?.pinHash ?? '')).toBe(true)
  expect(await listStaff(deps, owner)).toMatchObject([{ name: 'Nena', hasPin: true }])
})

test('an Owner is no Cashier, so cannot be renamed, given 4 digits or deactivated as one', async () => {
  const { owner } = await storeWithDevice()
  const [you] = await listStaff(deps, owner)
  const personId = you?.id ?? ''

  const refused = { ok: false, error: 'no-such-person' }
  expect(await renameCashier(deps, owner, { personId, name: 'Ana' })).toEqual(refused)
  expect(await resetCashierPin(deps, owner, { personId, pin: '4071' })).toEqual(refused)
  expect(await deactivateCashier(deps, owner, { personId })).toEqual(refused)

  expect(await viewPerson(deps, owner, { personId })).toMatchObject({ role: 'owner', isYou: true, hasPin: false })
})

test('an address that is no ID is nobody', async () => {
  const { owner } = await storeWithDevice()

  expect(await viewPerson(deps, owner, { personId: 'ana' })).toBeNull()
  expect(await deactivateCashier(deps, owner, { personId: 'ana' })).toEqual({ ok: false, error: 'no-such-person' })
})

describe('managing staff is refused by the server to', () => {
  test.each<[string, (owner: StoreActor, device: DeviceActor) => StoreActor]>([
    ['a Manager', (owner) => ({ ...owner, role: 'manager' })],
    // What a Cashier has is a Device, and no type stops a request at run time.
    ['a Cashier at a Device', (_owner, device) => device as unknown as StoreActor],
  ])('%s', async (_who, actorFrom) => {
    const { owner, device } = await storeWithDevice()
    const personId = await addedCashier(deps, owner, { name: 'Ana', pin: '4071' })
    const before = await peopleOn(device)
    const actor = actorFrom(owner, device)

    const refused = { ok: false, error: 'not-the-owner' }
    expect(await addCashier(deps, actor, { name: 'Ben', pin: '1111' })).toEqual(refused)
    expect(await renameCashier(deps, actor, { personId, name: 'Ben' })).toEqual(refused)
    expect(await resetCashierPin(deps, actor, { personId, pin: '1111' })).toEqual(refused)
    expect(await deactivateCashier(deps, actor, { personId })).toEqual(refused)

    expect(await peopleOn(device)).toEqual(before)
  })
})
