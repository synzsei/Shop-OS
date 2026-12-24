import { randomUUID } from 'node:crypto'
import { expect, test } from 'vitest'
import type { StoreActor } from '@/server/login'
import {
  deactivateCashier,
  listStaff,
  recordEntries,
  resetCashierPin,
  setOwnPin,
  unlockPin,
  viewPerson,
} from '@/server/operations'
import { addedCashier, newDevice, newOwner, pinLockedEntry, pinOn, pinUnlockedEntry, serverAt } from './support'

const deps = serverAt('2027-01-15T08:00:00+08:00')

/** A Store with two Devices, whose Owner is Nena and whose Cashiers are Ana and Ben. */
async function staffedStore() {
  const { actor: owner, email } = await newOwner(deps, 'Aling Nena Store')
  await setOwnPin(deps, owner, { name: 'Nena', pin: '407182' })
  const [nena] = await listStaff(deps, owner)
  return {
    owner,
    nena: nena?.id ?? '',
    ana: await addedCashier(deps, owner, { name: 'Ana', pin: '4071' }),
    ben: await addedCashier(deps, owner, { name: 'Ben', pin: '9258' }),
    phone: (await newDevice(deps, { email })).actor,
    tablet: (await newDevice(deps, { email })).actor,
  }
}

const recorded = { ok: true, arrivedAt: new Date('2027-01-15T00:00:00Z') }
const unreadable = { ok: false, error: 'unreadable' }

async function lockedNames(owner: StoreActor) {
  return (await listStaff(deps, owner)).filter(({ locked }) => locked).map(({ name }) => name)
}

test('a PIN locked on one Device is locked on every other, and the Owner sees it', async () => {
  const { owner, ana, phone, tablet } = await staffedStore()
  const pin = await pinOn(deps, phone, ana)

  expect(await recordEntries(deps, phone, { entries: [pinLockedEntry(pin)] })).toEqual([recorded])

  expect(await pinOn(deps, tablet, ana)).toMatchObject({ round: 0, locked: true })
  expect(await lockedNames(owner)).toEqual(['Ana'])
})

test('an Owner unlocks a Cashier from their own screen, which keeps who did it', async () => {
  const { owner, ana, phone } = await staffedStore()
  const pin = await pinOn(deps, phone, ana)
  await recordEntries(deps, phone, { entries: [pinLockedEntry(pin)] })

  expect(await unlockPin(deps, owner, { personId: ana })).toEqual({ ok: true })
  // A second tap.
  expect(await unlockPin(deps, owner, { personId: ana })).toEqual({ ok: true })

  // A new round, so that what a Device had counted no longer matters.
  expect(await pinOn(deps, phone, ana)).toMatchObject({ round: 1, locked: false })
  expect(await viewPerson(deps, owner, { personId: ana })).toMatchObject({
    locked: false,
    unlocks: [{ approvedBy: 'Nena', approvedAt: new Date('2027-01-15T00:00:00Z') }],
  })
})

test('an Owner whose own PIN is locked unlocks it once they have signed in', async () => {
  const { owner, nena, phone } = await staffedStore()
  const nenaPin = await pinOn(deps, phone, nena)
  await recordEntries(deps, phone, { entries: [pinLockedEntry(nenaPin)] })
  expect(await lockedNames(owner)).toEqual(['Nena'])

  expect(await unlockPin(deps, owner, { personId: nena })).toEqual({ ok: true })

  expect(await lockedNames(owner)).toEqual([])
})

test('a new PIN is not locked, for a Cashier or for the Owner', async () => {
  const { owner, ana, nena, phone } = await staffedStore()
  const nenaPin = await pinOn(deps, phone, nena)
  const anaPin = await pinOn(deps, phone, ana)
  await recordEntries(deps, phone, { entries: [pinLockedEntry(anaPin), pinLockedEntry(nenaPin)] })
  expect(await lockedNames(owner)).toEqual(['Nena', 'Ana'])

  await resetCashierPin(deps, owner, { personId: ana, pin: '1234' })
  await setOwnPin(deps, owner, { name: 'Nena', pin: '123456' })

  expect(await lockedNames(owner)).toEqual([])
})

test('a PIN unlocked at the counter is unlocked everywhere, and keeps who approved and when', async () => {
  const { owner, ana, nena, phone, tablet } = await staffedStore()
  const pin = await pinOn(deps, phone, ana)
  const approval = { approvedBy: nena, approvedAt: '2027-01-15T07:45:00+08:00' }

  const entries = [pinLockedEntry(pin), pinUnlockedEntry(pin, approval)]
  expect(await recordEntries(deps, phone, { entries })).toEqual([recorded, recorded])

  expect(await pinOn(deps, tablet, ana)).toMatchObject({ round: 1, locked: false })
  expect(await viewPerson(deps, owner, { personId: ana })).toMatchObject({
    unlocks: [{ approvedBy: 'Nena', approvedAt: new Date('2027-01-14T23:45:00Z') }],
  })
})

test('what a Device sends again changes nothing, even once the PIN has been locked again', async () => {
  const { owner, ana, nena, phone } = await staffedStore()
  const pin = await pinOn(deps, phone, ana)
  const locked = pinLockedEntry(pin)
  const unlocked = pinUnlockedEntry(pin, { approvedBy: nena, approvedAt: '2027-01-15T07:45:00+08:00' })
  await recordEntries(deps, phone, { entries: [locked, unlocked, pinLockedEntry({ ...pin, round: 1 })] })

  const later = serverAt('2027-01-15T12:00:00+08:00')
  expect(await recordEntries(later, phone, { entries: [locked, unlocked] })).toEqual([recorded, recorded])

  expect(await lockedNames(owner)).toEqual(['Ana'])
  expect(await viewPerson(deps, owner, { personId: ana })).toMatchObject({ unlocks: [{ approvedBy: 'Nena' }] })
})

test('what happened to an old PIN while a Device was offline does nothing to the new one', async () => {
  const { owner, ana, nena, phone, tablet } = await staffedStore()
  const old = await pinOn(deps, phone, ana)
  await resetCashierPin(deps, owner, { personId: ana, pin: '1234' })
  const approval = { approvedBy: nena, approvedAt: '2027-01-15T07:45:00+08:00' }

  // Locked, unlocked at the counter, and locked again.
  const entries = [pinLockedEntry(old), pinUnlockedEntry(old, approval), pinLockedEntry({ ...old, round: 1 })]
  expect(await recordEntries(deps, phone, { entries })).toEqual([recorded, recorded, recorded])
  expect(await lockedNames(owner)).toEqual([])

  // The new one is locked on another Device, and an unlocking of the old one arrives late.
  await recordEntries(deps, tablet, { entries: [pinLockedEntry(await pinOn(deps, tablet, ana))] })
  await recordEntries(deps, phone, { entries: [0, 1, 2].map((round) => pinUnlockedEntry({ ...old, round }, approval)) })
  expect(await lockedNames(owner)).toEqual(['Ana'])
})

test('a Cashier cannot approve, whatever a Device says', async () => {
  const { owner, ana, ben, phone } = await staffedStore()
  const pin = await pinOn(deps, phone, ana)
  const approvedAt = '2027-01-15T07:45:00+08:00'

  const entries = [ben, ana, randomUUID(), 'Nena'].map((approvedBy) =>
    pinUnlockedEntry(pin, { approvedBy, approvedAt }),
  )
  const results = await recordEntries(deps, phone, { entries: [pinLockedEntry(pin), ...entries] })

  expect(results).toEqual([recorded, unreadable, unreadable, unreadable, unreadable])
  expect(await lockedNames(owner)).toEqual(['Ana'])
  expect(await viewPerson(deps, owner, { personId: ana })).toMatchObject({ unlocks: [] })
})

test.each([
  ['no proper person', { personId: 'ana' }],
  ['a person nobody knows', { personId: randomUUID() }],
  ['no proper PIN', { pinId: null }],
  ['no round', { round: undefined }],
  ['no time', { lockedAt: 'yesterday' }],
  ['no proper ID', { id: '1' }],
])('a lock with %s is not recorded', async (_what, spoilt) => {
  const { owner, ana, phone } = await staffedStore()
  const pin = await pinOn(deps, phone, ana)

  expect(await recordEntries(deps, phone, { entries: [{ ...pinLockedEntry(pin), ...spoilt }] })).toEqual([unreadable])

  expect(await lockedNames(owner)).toEqual([])
})

test('only an Owner unlocks from the owner screens, and only someone who is there', async () => {
  const { owner, ana, ben, phone } = await staffedStore()
  const pin = await pinOn(deps, phone, ana)
  await recordEntries(deps, phone, { entries: [pinLockedEntry(pin), pinLockedEntry(await pinOn(deps, phone, ben))] })
  await deactivateCashier(deps, owner, { personId: ben })

  const manager = { ...owner, role: 'manager' as const }
  expect(await unlockPin(deps, manager, { personId: ana })).toEqual({ ok: false, error: 'not-the-owner' })
  expect(await unlockPin(deps, owner, { personId: ben })).toEqual({ ok: false, error: 'no-such-person' })
  expect(await unlockPin(deps, owner, { personId: 'ana' })).toEqual({ ok: false, error: 'no-such-person' })

  expect(await lockedNames(owner)).toEqual(['Ana'])
})
