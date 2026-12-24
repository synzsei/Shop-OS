import { randomUUID } from 'node:crypto'
import { expect, test } from 'vitest'
import type { StoreActor } from '@/server/login'
import {
  deactivateCashier,
  editProduct,
  listSales,
  listStaff,
  recordEntries,
  type SaleEntry,
  renameCashier,
  setOwnPin,
  setProductHidden,
  viewStore,
} from '@/server/operations'
import {
  addedCashier,
  addedProduct,
  newDevice,
  newOwner,
  readyForTwoAtOnce,
  saleEntry,
  serverAt,
  unitSoldBy,
} from './support'

const deps = serverAt('2027-01-15T08:00:00+08:00')

const sardines = { name: 'Sardines 155g', category: 'Canned goods', cost: '21.75', price: '25' }
const rice = { name: 'Rice', category: '', cost: '', price: '52' }

/** A Store with one Device, which sells sardines at ₱25.00 and rice at ₱52.00. */
async function sellingStore() {
  const { actor: owner, email } = await newOwner(deps, 'Aling Nena Store')
  const { actor: device } = await newDevice(deps, { email })
  const sardinesId = await addedProduct(deps, owner, sardines)
  const riceId = await addedProduct(deps, owner, rice)
  return {
    owner,
    email,
    device,
    sardinesId,
    sardinesUnit: await unitSoldBy(deps, device, sardinesId),
    riceUnit: await unitSoldBy(deps, device, riceId),
  }
}

const salesOf = async (owner: StoreActor) => (await listSales(deps, owner)).sales
const saleNumbers = async (owner: StoreActor) => (await salesOf(owner)).map(({ saleNumber }) => saleNumber)

/** One Selling Unit sold for ₱25.00 in exact cash. */
const oneOf = (sellingUnitId: string) => ({
  lines: [{ sellingUnitId, count: 1, priceCentavos: 2500 }],
  cashReceivedCentavos: 2500,
})

test('a Sale a Device recorded is in the list the Owner sees, with both times', async () => {
  const { owner, device, sardinesUnit, riceUnit } = await sellingStore()
  const entry = saleEntry({
    number: 123,
    soldAt: '2027-01-15T07:30:00+08:00',
    lines: [
      { sellingUnitId: sardinesUnit, count: 3, priceCentavos: 2500 },
      { sellingUnitId: riceUnit, count: 1, priceCentavos: 5200 },
    ],
    cashReceivedCentavos: 20000,
  })

  const results = await recordEntries(serverAt('2027-01-15T09:15:00+08:00'), device, { entries: [entry] })

  expect(results).toEqual([{ ok: true, arrivedAt: new Date('2027-01-15T01:15:00Z') }])
  const { branches } = await viewStore(deps, owner)
  expect(await listSales(deps, owner)).toEqual({
    more: false,
    sales: [
      {
        id: entry.id,
        saleNumber: 'A-000123',
        branchId: branches[0]?.id,
        shift: { id: entry.shift.id, openedAt: new Date(entry.shift.openedAt) },
        soldAt: new Date('2027-01-14T23:30:00Z'),
        arrivedAt: new Date('2027-01-15T01:15:00Z'),
        soldBy: null,
        totalCentavos: 12700,
        cashReceivedCentavos: 20000,
        lines: [
          { id: expect.any(String), productName: 'Sardines 155g', count: 3, amountCentavos: 7500 },
          { id: expect.any(String), productName: 'Rice', count: 1, amountCentavos: 5200 },
        ],
      },
    ],
  })
})

test('a Sale sent again is recorded once, and gets the result it got the first time', async () => {
  const { owner, device, sardinesUnit } = await sellingStore()
  const entry = saleEntry(oneOf(sardinesUnit))
  const first = await recordEntries(deps, device, { entries: [entry] })
  const recorded = await salesOf(owner)

  const changed = { ...entry, number: 9, lines: [{ sellingUnitId: sardinesUnit, count: 5, priceCentavos: 100 }] }
  const again = await recordEntries(serverAt('2027-01-15T12:00:00+08:00'), device, { entries: [changed, changed] })

  expect(again).toEqual([first[0], first[0]])
  expect(await salesOf(owner)).toEqual(recorded)
})

test('the same Sales sent from two connections at once are recorded once each', async () => {
  const { owner, device, sardinesUnit } = await sellingStore()
  const shift = { id: randomUUID(), openedAt: '2027-01-15T07:00:00+08:00' }
  const entries = [1, 2, 3].map((number) => saleEntry({ ...oneOf(sardinesUnit), number, shift }))
  await readyForTwoAtOnce(deps)

  const [first, second] = await Promise.all([
    recordEntries(serverAt('2027-01-15T09:00:00+08:00'), device, { entries }),
    recordEntries(serverAt('2027-01-15T10:00:00+08:00'), device, { entries: entries.toReversed() }),
  ])

  expect(await saleNumbers(owner)).toEqual(['A-000003', 'A-000002', 'A-000001'])
  expect(first).toHaveLength(3)
  expect(second.toReversed()).toEqual(first)
})

test('a batch sent again after more was added to it, or out of order, records each Sale once in its Shift', async () => {
  const { owner, device, sardinesUnit } = await sellingStore()
  const shift = { id: randomUUID(), openedAt: '2027-01-15T07:00:00+08:00' }
  const [one, two, three] = [1, 2, 3].map((number) =>
    saleEntry({ ...oneOf(sardinesUnit), number, shift, soldAt: `2027-01-15T07:0${number}:00+08:00` }),
  ) as [ReturnType<typeof saleEntry>, ReturnType<typeof saleEntry>, ReturnType<typeof saleEntry>]

  await recordEntries(deps, device, { entries: [two] })
  await recordEntries(deps, device, { entries: [three, one, two] })

  const sales = await salesOf(owner)
  expect(sales.map(({ saleNumber }) => saleNumber)).toEqual(['A-000003', 'A-000002', 'A-000001'])
  for (const sale of sales) {
    expect(sale.shift).toEqual({ id: shift.id, openedAt: new Date('2027-01-14T23:00:00Z') })
  }
})

test('a Sale at an old price, or of a Product hidden since, is recorded as it was made', async () => {
  const { owner, device, sardinesId, sardinesUnit } = await sellingStore()
  await editProduct(deps, owner, { ...sardines, productId: sardinesId, shownPriceCentavos: 2500, price: '26.50' })
  await setProductHidden(deps, owner, { productId: sardinesId, hidden: true })

  const lines = [{ sellingUnitId: sardinesUnit, count: 2, priceCentavos: 2500 }]
  await recordEntries(deps, device, { entries: [saleEntry({ lines, cashReceivedCentavos: 5000 })] })

  expect(await salesOf(owner)).toMatchObject([{ totalCentavos: 5000, lines: [{ count: 2, amountCentavos: 5000 }] }])
})

test('every Sale shows who made it, even after they are renamed or have left', async () => {
  const { owner, email, device, sardinesUnit } = await sellingStore()
  const [you] = await listStaff(deps, owner)
  const ana = await addedCashier(deps, owner, { name: 'Ana', pin: '4071' })
  const ben = await addedCashier(deps, owner, { name: 'Ben', pin: '4071' })
  const sellers = async () => (await salesOf(owner)).map(({ soldBy }) => soldBy)

  const shift = { id: randomUUID(), openedAt: '2027-01-15T07:00:00+08:00' }
  const entries = [ben, ana, you?.id].map((soldBy, index) =>
    saleEntry({ ...oneOf(sardinesUnit), number: index + 1, shift, soldBy }),
  )
  await recordEntries(deps, device, { entries })
  expect(await sellers()).toEqual([email, 'Ana', 'Ben'])

  await setOwnPin(deps, owner, { name: 'Nena', pin: '407182' })
  await renameCashier(deps, owner, { personId: ana, name: 'Ana Cruz' })
  await deactivateCashier(deps, owner, { personId: ben })
  // One that Ben made before the Device heard of it.
  await recordEntries(deps, device, { entries: [saleEntry({ ...oneOf(sardinesUnit), number: 4, shift, soldBy: ben })] })
  expect(await sellers()).toEqual(['Ben', 'Nena', 'Ana Cruz', 'Ben'])
})

test('a Sale from before Devices knew who was selling is recorded without a seller', async () => {
  const { owner, device, sardinesUnit } = await sellingStore()

  expect(await recordEntries(deps, device, { entries: [saleEntry(oneOf(sardinesUnit))] })).toMatchObject([{ ok: true }])

  expect(await salesOf(owner)).toMatchObject([{ soldBy: null }])
})

test('two Sales that a Device gave the same Sale Number are both recorded', async () => {
  const { owner, device, sardinesUnit } = await sellingStore()

  await recordEntries(deps, device, { entries: [saleEntry(oneOf(sardinesUnit)), saleEntry(oneOf(sardinesUnit))] })

  expect(await saleNumbers(owner)).toEqual(['A-000001', 'A-000001'])
})

test.each<[string, (entry: SaleEntry) => unknown]>([
  ['nothing at all', () => null],
  ['a kind nobody knows', (entry) => ({ ...entry, kind: 'gift' })],
  ['no proper ID', (entry) => ({ ...entry, id: 'not-an-id' })],
  ['no proper Shift', (entry) => ({ ...entry, shift: { ...entry.shift, id: 'not-an-id' } })],
  ['no Shift', (entry) => ({ ...entry, shift: undefined })],
  ['a number below one', (entry) => ({ ...entry, number: 0 })],
  ['a number too big to keep', (entry) => ({ ...entry, number: 3_000_000_000 })],
  ['a time that is no time', (entry) => ({ ...entry, soldAt: 'yesterday' })],
  ['a time no clock shows', (entry) => ({ ...entry, soldAt: '0000-01-01T00:00:00Z' })],
  ['a seller who is no proper ID', (entry) => ({ ...entry, soldBy: 'Ana' })],
  ['a seller nobody knows', (entry) => ({ ...entry, soldBy: randomUUID() })],
  ['no lines', (entry) => ({ ...entry, lines: [] })],
  ['a line that is nothing', (entry) => ({ ...entry, lines: [null] })],
  ['part of a Selling Unit', (entry) => ({ ...entry, lines: entry.lines.map((line) => ({ ...line, count: 0.5 })) })],
  ['a count below one', (entry) => ({ ...entry, lines: entry.lines.map((line) => ({ ...line, count: -1 })) })],
  ['too many to keep', (entry) => ({ ...entry, lines: entry.lines.map((line) => ({ ...line, count: 3e9, priceCentavos: 0 })) })],
  ['a price below zero', (entry) => ({ ...entry, lines: entry.lines.map((line) => ({ ...line, priceCentavos: -1 })) })],
  ['a Selling Unit that is not there', (entry) => ({ ...entry, lines: entry.lines.map((line) => ({ ...line, sellingUnitId: randomUUID() })) })],
  ['less cash than it came to', (entry) => ({ ...entry, cashReceivedCentavos: 2499 })],
  ['more cash than can be kept', (entry) => ({ ...entry, cashReceivedCentavos: 3_000_000_000 })],
])('an entry with %s is not recorded, and does not hold up the ones around it', async (_what, spoil) => {
  const { owner, device, sardinesUnit } = await sellingStore()
  const shift = { id: randomUUID(), openedAt: '2027-01-15T07:00:00+08:00' }
  const [before, spoilt, after] = [1, 2, 3].map((number) => saleEntry({ ...oneOf(sardinesUnit), number, shift }))

  const results = await recordEntries(deps, device, { entries: [before, spoil(spoilt as SaleEntry), after] })

  expect(results).toMatchObject([{ ok: true }, { ok: false, error: 'unreadable' }, { ok: true }])
  expect(await saleNumbers(owner)).toEqual(['A-000003', 'A-000001'])
})

test('a long list shows the latest Sales and says that there are more', async () => {
  const { owner, device, sardinesUnit } = await sellingStore()
  const entries = Array.from({ length: 101 }, (_, index) => saleEntry({ ...oneOf(sardinesUnit), number: index + 1 }))
  await recordEntries(deps, device, { entries })

  const { sales, more } = await listSales(deps, owner)

  expect(more).toBe(true)
  expect(sales).toHaveLength(100)
  expect([sales[0]?.saleNumber, sales.at(-1)?.saleNumber]).toEqual(['A-000101', 'A-000002'])
})
