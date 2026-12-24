import { describe, expect, test } from 'vitest'
import type { DeviceActor } from '@/server/device'
import * as operations from '@/server/operations'
import { addedProduct, newDevice, newOwner, serverAt } from './support'

const { editProduct, fetchCatalogue, setProductHidden } = operations

const deps = serverAt('2027-01-15T08:00:00+08:00')

const sardines = { name: 'Sardines 155g', category: 'Canned goods', cost: '21.75', price: '25' }
const rice = { name: 'rice', category: '', cost: '', price: '52' }

async function storeWithDevice() {
  const { actor: owner, email } = await newOwner(deps, 'Aling Nena Store')
  const { actor: device } = await newDevice(deps, { email })
  return { owner, device }
}

/** What the Device gets when it has no copy yet. */
async function wholeCatalogue(device: DeviceActor) {
  const fetched = await fetchCatalogue(deps, device, { have: null })
  if (!fetched.changed) throw new Error('A Device with no copy was told nothing has changed')
  return fetched
}

test('a Device gets its Store and what the Store sells, by name', async () => {
  const { owner, device } = await storeWithDevice()
  const sardinesId = await addedProduct(deps, owner, sardines)
  const riceId = await addedProduct(deps, owner, rice)

  expect(await wholeCatalogue(device)).toEqual({
    changed: true,
    version: expect.any(String),
    storeName: 'Aling Nena Store',
    products: [
      {
        id: riceId,
        name: 'rice',
        category: null,
        sellingUnits: [{ id: expect.any(String), size: 1, priceCentavos: 5200 }],
      },
      {
        id: sardinesId,
        name: 'Sardines 155g',
        category: 'Canned goods',
        sellingUnits: [{ id: expect.any(String), size: 1, priceCentavos: 2500 }],
      },
    ],
  })
})

test('a Device gets every Product, however many there are', async () => {
  const { owner, device } = await storeWithDevice()
  for (let n = 1; n <= 101; n++) await addedProduct(deps, owner, { ...rice, name: `Product ${n}` })

  expect((await wholeCatalogue(device)).products).toHaveLength(101)
})

test('a hidden Product is not sent to a Device until it is shown again', async () => {
  const { owner, device } = await storeWithDevice()
  const productId = await addedProduct(deps, owner, sardines)
  await addedProduct(deps, owner, rice)
  const names = async () => (await wholeCatalogue(device)).products.map(({ name }) => name)

  await setProductHidden(deps, owner, { productId, hidden: true })
  expect(await names()).toEqual(['rice'])

  await setProductHidden(deps, owner, { productId, hidden: false })
  expect(await names()).toEqual(['rice', 'Sardines 155g'])
})

describe('a Device that already has a copy', () => {
  test('is sent nothing more until something it sells changes', async () => {
    const { owner, device } = await storeWithDevice()
    const productId = await addedProduct(deps, owner, sardines)
    const { version } = await wholeCatalogue(device)

    expect(await fetchCatalogue(deps, device, { have: version })).toEqual({ changed: false })

    await editProduct(deps, owner, { ...sardines, productId, shownPriceCentavos: 2500, price: '26.50' })
    const fetched = await fetchCatalogue(deps, device, { have: version })
    expect(fetched).toMatchObject({ changed: true, products: [{ sellingUnits: [{ priceCentavos: 2650 }] }] })
  })

  test('cannot tell from it that a cost has changed', async () => {
    const { owner, device } = await storeWithDevice()
    const productId = await addedProduct(deps, owner, sardines)
    const { version } = await wholeCatalogue(device)

    await editProduct(deps, owner, { ...sardines, productId, shownPriceCentavos: 2500, cost: '23' })

    expect(await fetchCatalogue(deps, device, { have: version })).toEqual({ changed: false })
  })
})

type Operations = typeof operations
type ForDevices = {
  [Name in keyof Operations]: DeviceActor extends Parameters<Operations[Name]>[1] ? Name : never
}[keyof Operations]

/**
 * JOIN HERE. Every operation a Device may use has an entry that returns what the Device is sent, and leaving one out
 * is a type error. So is adding one that a Device may not use, which is all but counter work.
 */
const sentToDevice: Record<ForDevices, (device: DeviceActor) => Promise<unknown>> = {
  fetchCatalogue: (device) => fetchCatalogue(deps, device, { have: null }),
}

test.each(Object.entries(sentToDevice))('%s sends a Device no cost', async (_name, send) => {
  const { owner, device } = await storeWithDevice()
  // Digits that are in no price, name or size here.
  await addedProduct(deps, owner, { ...sardines, cost: '7777.77' })

  const sent = JSON.stringify(await send(device))

  expect(sent).toContain('Sardines 155g')
  // The digits could turn up in an ID or a version by chance, so only a whole number counts.
  expect(sent).not.toMatch(/\b7777\.?77\b/)
  expect(sent).not.toMatch(/cost/i)
})
