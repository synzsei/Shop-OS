import { expect, test } from 'vitest'
import { deviceCookieName } from '@/server/device'
import {
  listOwnerScreenPeople,
  listStaff,
  openOwnerScreens,
  recordEntries,
  setOwnPin,
  unlockPin,
  viewStore,
} from '@/server/operations'
import {
  addedCashier,
  browserOn,
  newDevice,
  newOwner,
  pinLockedEntry,
  pinOn,
  pinUnlockedEntry,
  readyForTwoAtOnce,
  serverAt,
  storeActor,
} from './support'

const deps = serverAt('2027-01-15T08:00:00+08:00')

/** A Store with a Device, whose Owner is Nena and works alone. */
async function storeWithPhone() {
  const { actor: owner, browser: laptop, email } = await newOwner(deps, 'Aling Nena Store')
  await setOwnPin(deps, owner, { name: 'Nena', pin: '407182' })
  const [nena] = await listStaff(deps, owner)
  const { browser: phone, actor: device } = await newDevice(deps, { email })
  return { owner, laptop, email, nena: nena?.id ?? '', phone, device }
}

test('an Owner who works alone opens the owner screens on a Device with their PIN', async () => {
  const { owner, nena, phone } = await storeWithPhone()
  expect(await phone.currentLogin()).toBeNull()

  expect(await phone.openOwnerScreens({ personId: nena, pin: '407182' })).toMatchObject({ ok: true })

  const actor = await storeActor(phone)
  expect(actor).toMatchObject({ storeId: owner.storeId, userId: owner.userId, role: 'owner' })
  expect((await viewStore(deps, actor)).name).toBe('Aling Nena Store')
})

const wrong = (triesLeft: number) => ({ ok: false, error: 'pin-wrong', triesLeft })
const locked = { ok: false, error: 'pin-locked' }

test('a wrong PIN opens nothing, and the fifth in a row locks it on every Device', async () => {
  const { owner, email, nena, phone, device } = await storeWithPhone()
  const { actor: tablet } = await newDevice(deps, { email })

  for (const triesLeft of [4, 3, 2, 1]) {
    expect(await phone.openOwnerScreens({ personId: nena, pin: '000000' })).toEqual(wrong(triesLeft))
  }
  // A slip of the finger is not a try.
  expect(await phone.openOwnerScreens({ personId: nena, pin: '40718' })).toEqual({ ok: false, error: 'pin-invalid' })
  expect((await pinOn(deps, device, nena)).locked).toBe(false)
  // Tries on another Device count too.
  expect(await openOwnerScreens(deps, tablet, { personId: nena, pin: '000000' })).toEqual(locked)

  expect(await phone.openOwnerScreens({ personId: nena, pin: '407182' })).toEqual(locked)
  expect(await phone.currentLogin()).toBeNull()
  expect((await pinOn(deps, device, nena)).locked).toBe(true)
  expect(await listStaff(deps, owner)).toMatchObject([{ name: 'Nena', locked: true }])
})

test('the right PIN, or unlocking it, gives back all the tries', async () => {
  const { owner, nena, phone, device } = await storeWithPhone()
  for (let tries = 0; tries < 4; tries++) await phone.openOwnerScreens({ personId: nena, pin: '000000' })
  await phone.openOwnerScreens({ personId: nena, pin: '407182' })
  expect(await phone.openOwnerScreens({ personId: nena, pin: '000000' })).toEqual(wrong(4))

  await recordEntries(deps, device, { entries: [pinLockedEntry(await pinOn(deps, device, nena))] })
  expect(await phone.openOwnerScreens({ personId: nena, pin: '407182' })).toEqual(locked)
  await unlockPin(deps, owner, { personId: nena })
  expect(await phone.openOwnerScreens({ personId: nena, pin: '000000' })).toEqual(wrong(4))

  await setOwnPin(deps, owner, { name: 'Nena', pin: '123456' })
  expect(await phone.openOwnerScreens({ personId: nena, pin: '407182' })).toEqual(wrong(4))
  expect(await phone.openOwnerScreens({ personId: nena, pin: '123456' })).toMatchObject({ ok: true })
})

test("a Device cannot give an Owner's tries back, or end their lock, by saying that they approved it", async () => {
  const { owner, nena, phone, device } = await storeWithPhone()
  const approval = { approvedBy: nena, approvedAt: '2027-01-15T07:45:00+08:00' }
  const unlock = async () =>
    recordEntries(deps, device, { entries: [pinUnlockedEntry(await pinOn(deps, device, nena), approval)] })
  for (let tries = 0; tries < 4; tries++) await phone.openOwnerScreens({ personId: nena, pin: '000000' })

  expect(await unlock()).toEqual([{ ok: false, error: 'unreadable' }])
  expect(await phone.openOwnerScreens({ personId: nena, pin: '000000' })).toEqual(locked)
  await unlock()

  expect(await listStaff(deps, owner)).toMatchObject([{ locked: true }])
})

test('tries sent all at once are each counted', async () => {
  const { nena, device } = await storeWithPhone()
  await readyForTwoAtOnce(deps)

  const guesses = Array.from({ length: 4 }, () => openOwnerScreens(deps, device, { personId: nena, pin: '000000' }))

  const triesLeft = (await Promise.all(guesses)).map((answer) => 'triesLeft' in answer && answer.triesLeft)
  expect(triesLeft.toSorted()).toEqual([1, 2, 3, 4])
})

test('nobody but an Owner or Manager with a PIN opens the owner screens', async () => {
  const { owner, phone, device } = await storeWithPhone()
  const ana = await addedCashier(deps, owner, { name: 'Ana', pin: '4071' })
  const other = await newOwner(deps, 'Mang Jun Store')
  await setOwnPin(deps, other.actor, { name: 'Jun', pin: '407182' })
  const [jun] = await listStaff(deps, other.actor)

  for (const personId of [ana, jun?.id ?? '', 'Nena']) {
    for (const pin of ['4071', '407182']) {
      expect(await phone.openOwnerScreens({ personId, pin })).toEqual({ ok: false, error: 'no-such-person' })
    }
  }
  // An Owner who has not chosen a PIN.
  const { actor: newOwnersPhone } = await newDevice(deps, { email: (await newOwner(deps, 'Aling Luz Store')).email })
  const [luz] = await listOwnerScreenPeople(deps, newOwnersPhone)
  expect(luz).toBeUndefined()

  expect(await phone.currentLogin()).toBeNull()
  expect(await listOwnerScreenPeople(deps, device)).toEqual([{ id: expect.any(String), name: 'Nena', role: 'owner', locked: false }])
})

test('owner screens on a Device lock 5 minutes after the server last heard that someone was there', async () => {
  const { nena, phone } = await storeWithPhone()
  await phone.openOwnerScreens({ personId: nena, pin: '407182' })

  // Only being there counts, and not that a page asked for something.
  expect(await phone.at('2027-01-15T08:04:59+08:00').currentLogin()).not.toBeNull()
  expect(await phone.at('2027-01-15T08:04:00+08:00').keepOpen()).toBe(true)
  expect(await phone.at('2027-01-15T08:08:59+08:00').currentLogin()).not.toBeNull()

  const tooLate = phone.at('2027-01-15T08:09:00+08:00')
  expect(await tooLate.currentLogin()).toBeNull()
  expect(await tooLate.keepOpen()).toBe(false)
  expect(await phone.at('2027-01-15T08:08:00+08:00').currentLogin()).not.toBeNull()
})

test('a password opens them on a Device too, and they lock in the same way', async () => {
  const { email, phone } = await storeWithPhone()

  await phone.signIn(email)

  expect(await phone.at('2027-01-15T08:04:59+08:00').currentLogin()).not.toBeNull()
  expect(await phone.at('2027-01-15T08:05:00+08:00').currentLogin()).toBeNull()
})

test('a login from before its browser became a Device is no use there', async () => {
  const { email } = await storeWithPhone()
  const cookies = new Map<string, string>()
  const phone = browserOn(deps, cookies)
  await phone.signIn(email)
  expect(await phone.currentLogin()).not.toBeNull()

  cookies.set(deviceCookieName, (await newDevice(deps, { email })).credential)

  expect(await phone.currentLogin()).toBeNull()
})

test("an Owner's own phone or laptop, which is no Device, does not lock", async () => {
  const { laptop } = await storeWithPhone()

  const nextDay = laptop.at('2027-01-16T08:00:00+08:00')

  expect(await nextDay.currentLogin()).not.toBeNull()
  expect(await nextDay.keepOpen()).toBe(true)
  expect(await nextDay.currentLogin()).not.toBeNull()
})

test('signing out on a Device ends what the PIN opened, for anyone who copied it too', async () => {
  const { nena, phone } = await storeWithPhone()
  await phone.openOwnerScreens({ personId: nena, pin: '407182' })
  const copied = phone.copy()

  await phone.signOut()

  expect(await phone.currentLogin()).toBeNull()
  expect(await copied.currentLogin()).toBeNull()
  expect(await phone.currentDevice()).not.toBeNull()
})
