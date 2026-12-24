import { expect, test } from 'vitest'
import { fetchCatalogue, setOfflineLimit, viewStore } from '@/server/operations'
import { newDevice, newOwner, serverAt } from './support'

const deps = serverAt('2027-01-15T08:00:00+08:00')

async function storeWithDevice() {
  const { actor: owner, email } = await newOwner(deps, 'Aling Nena Store')
  const { actor: device } = await newDevice(deps, { email })
  return { owner, device }
}

test('a Device may sell offline for 7 days until the Owner shortens that', async () => {
  const { owner, device } = await storeWithDevice()
  const before = await fetchCatalogue(deps, device, { have: null })
  expect(before).toMatchObject({ offlineLimitDays: 7 })
  expect(await viewStore(deps, owner)).toMatchObject({ offlineLimitDays: 7 })

  expect(await setOfflineLimit(deps, owner, { days: 2 })).toEqual({ ok: true })

  expect(await viewStore(deps, owner)).toMatchObject({ offlineLimitDays: 2 })
  // A Device whose catalogue is otherwise still right has to hear of it too.
  const have = before.changed ? before.version : null
  expect(await fetchCatalogue(deps, device, { have })).toMatchObject({ changed: true, offlineLimitDays: 2 })
})

test.each([0, 8, 2.5, Number.NaN])('a limit of %s days is refused, and the one before stays', async (days) => {
  const { owner } = await storeWithDevice()
  await setOfflineLimit(deps, owner, { days: 3 })

  expect(await setOfflineLimit(deps, owner, { days })).toEqual({ ok: false, error: 'days-out-of-range' })

  expect(await viewStore(deps, owner)).toMatchObject({ offlineLimitDays: 3 })
})

test('a Manager cannot change the limit', async () => {
  const { owner } = await storeWithDevice()

  const changed = await setOfflineLimit(deps, { ...owner, role: 'manager' }, { days: 1 })

  expect(changed).toEqual({ ok: false, error: 'not-the-owner' })
  expect(await viewStore(deps, owner)).toMatchObject({ offlineLimitDays: 7 })
})
