import { sql } from 'drizzle-orm'
import { expect, test } from 'vitest'
import { addProduct, editProduct, findProducts, setProductHidden, viewProduct } from '@/server/operations'
import { addedProduct, newOwner, serverAt } from './support'

const deps = serverAt('2027-01-15T08:00:00+08:00')

const sardines = { name: 'Sardines 155g', category: 'Canned goods', cost: '21.75', price: '25' }

test('an Owner adds a Product, which starts with one Selling Unit', async () => {
  const { actor } = await newOwner(deps, 'Aling Nena Store')

  const productId = await addedProduct(deps, actor, { ...sardines, name: '  Sardines 155g ', category: ' Canned goods ' })
  expect(await viewProduct(deps, actor, { productId })).toEqual({
    id: productId,
    name: 'Sardines 155g',
    category: 'Canned goods',
    costCentavos: 2175,
    hidden: false,
    sellingUnits: [{ id: expect.any(String), size: 1, priceCentavos: 2500 }],
    priceChanges: [],
  })
})

test.each([
  ['25', 2500],
  ['12.5', 1250],
  ['.50', 50],
  ['0', 0],
  ['₱1,250.75', 125075],
  // Each of these comes out a centavo short when multiplied by 100 as floating point and cut off.
  ['0.29', 29],
  ['1.15', 115],
  ['19.99', 1999],
  ['9999999.99', 999999999],
])('an amount typed as %j is kept as exactly %i centavos', async (typed, centavos) => {
  const { actor } = await newOwner(deps, 'Aling Nena Store')

  const productId = await addedProduct(deps, actor, { ...sardines, cost: typed, price: typed })
  expect(await viewProduct(deps, actor, { productId })).toMatchObject({
    costCentavos: centavos,
    sellingUnits: [{ priceCentavos: centavos }],
  })
})

test.each([
  [{ name: '   ' }, 'name-missing'],
  [{ name: 'x'.repeat(101) }, 'name-too-long'],
  [{ category: 'x'.repeat(101) }, 'category-too-long'],
  [{ price: ' ' }, 'price-missing'],
  [{ price: '-5' }, 'price-unreadable'],
  [{ price: '12.505' }, 'price-unreadable'],
  [{ price: '12,50' }, 'price-unreadable'],
  [{ price: '.' }, 'price-unreadable'],
  [{ price: '1e3' }, 'price-unreadable'],
  [{ price: '10000000' }, 'price-unreadable'],
  [{ cost: 'about 20' }, 'cost-unreadable'],
])('a Product with %j is refused', async (wrong, error) => {
  const { actor } = await newOwner(deps, 'Aling Nena Store')

  expect(await addProduct(deps, actor, { ...sardines, ...wrong })).toEqual({ ok: false, error })
})

test('a Product can be saved without a cost or a category, which stay unknown', async () => {
  const { actor } = await newOwner(deps, 'Aling Nena Store')

  const productId = await addedProduct(deps, actor, { ...sardines, cost: '', category: ' ' })
  expect(await viewProduct(deps, actor, { productId })).toMatchObject({
    costCentavos: null,
    category: null,
  })
})

test('every price change keeps the old price, who changed it and when, latest first', async () => {
  const { actor, email } = await newOwner(deps, 'Aling Nena Store')
  const productId = await addedProduct(deps, actor, sardines)

  const nextDay = serverAt('2027-01-16T09:30:00+08:00')
  const nextWeek = serverAt('2027-01-22T17:45:00+08:00')
  expect(await editProduct(nextDay, actor, { ...sardines, productId, shownPriceCentavos: 2500, price: '26.50' })).toEqual({ ok: true })
  expect(await editProduct(nextWeek, actor, { ...sardines, productId, shownPriceCentavos: 2650, price: '24' })).toEqual({ ok: true })

  expect(await viewProduct(deps, actor, { productId })).toMatchObject({
    sellingUnits: [{ priceCentavos: 2400 }],
    priceChanges: [
      {
        oldPriceCentavos: 2650,
        newPriceCentavos: 2400,
        changedBy: email,
        changedAt: new Date('2027-01-22T09:45:00Z'),
      },
      {
        oldPriceCentavos: 2500,
        newPriceCentavos: 2650,
        changedBy: email,
        changedAt: new Date('2027-01-16T01:30:00Z'),
      },
    ],
  })
})

test('editing a Product without changing its price adds nothing to the price history', async () => {
  const { actor } = await newOwner(deps, 'Aling Nena Store')
  const productId = await addedProduct(deps, actor, sardines)

  await editProduct(deps, actor, {
    productId,
    shownPriceCentavos: 2500,
    name: 'Sardines in oil',
    category: 'Fish',
    cost: '',
    price: '25.00',
  })

  expect(await viewProduct(deps, actor, { productId })).toMatchObject({
    name: 'Sardines in oil',
    category: 'Fish',
    costCentavos: null,
    sellingUnits: [{ priceCentavos: 2500 }],
    priceChanges: [],
  })
})

test('saving a form opened before a price change leaves the newer price alone', async () => {
  const { actor } = await newOwner(deps, 'Aling Nena Store')
  const productId = await addedProduct(deps, actor, sardines)
  await editProduct(deps, actor, { ...sardines, productId, shownPriceCentavos: 2500, price: '27' })

  await editProduct(deps, actor, { ...sardines, productId, shownPriceCentavos: 2500, category: 'Fish' })

  expect(await viewProduct(deps, actor, { productId })).toMatchObject({
    category: 'Fish',
    sellingUnits: [{ priceCentavos: 2700 }],
    priceChanges: [{ oldPriceCentavos: 2500, newPriceCentavos: 2700 }],
  })
})

test('a refused edit changes nothing', async () => {
  const { actor } = await newOwner(deps, 'Aling Nena Store')
  const productId = await addedProduct(deps, actor, sardines)
  const before = await viewProduct(deps, actor, { productId })

  const refused = await editProduct(deps, actor, {
    productId,
    shownPriceCentavos: 2500,
    name: 'Changed',
    category: '',
    cost: '',
    price: 'free',
  })

  expect(refused).toEqual({ ok: false, error: 'price-unreadable' })
  expect(await viewProduct(deps, actor, { productId })).toEqual(before)
})

test('two price changes at once both keep the price they really replaced', async () => {
  const { actor } = await newOwner(deps, 'Aling Nena Store')
  const productId = await addedProduct(deps, actor, sardines)
  // Connections opened beforehand, or the first change would finish while the second is still connecting.
  await Promise.all(Array.from({ length: 4 }, () => deps.db.execute(sql`select pg_sleep(0.05)`)))

  await Promise.all([
    editProduct(deps, actor, { ...sardines, productId, shownPriceCentavos: 2500, price: '26' }),
    editProduct(deps, actor, { ...sardines, productId, shownPriceCentavos: 2500, price: '27' }),
  ])

  const product = await viewProduct(deps, actor, { productId })
  const last = product?.sellingUnits[0]?.priceCentavos
  const first = last === 2600 ? 2700 : 2600
  expect(product?.priceChanges).toHaveLength(2)
  expect(product?.priceChanges).toContainEqual(expect.objectContaining({ oldPriceCentavos: 2500, newPriceCentavos: first }))
  expect(product?.priceChanges).toContainEqual(expect.objectContaining({ oldPriceCentavos: first, newPriceCentavos: last }))
})

test.each(['00000000-0000-4000-8000-000000000000', 'not-an-id'])('there is no Product %j to see or change', async (productId) => {
  const { actor } = await newOwner(deps, 'Aling Nena Store')

  expect(await viewProduct(deps, actor, { productId })).toBeNull()
  expect(await editProduct(deps, actor, { ...sardines, productId, shownPriceCentavos: 2500 })).toEqual({ ok: false, error: 'no-such-product' })
  expect(await setProductHidden(deps, actor, { productId, hidden: true })).toEqual({ ok: false, error: 'no-such-product' })
})

test('hiding a Product takes it out of what is sold but keeps it, and it can be shown again', async () => {
  const { actor } = await newOwner(deps, 'Aling Nena Store')
  const productId = await addedProduct(deps, actor, sardines)
  const names = async (hidden: boolean) =>
    (await findProducts(deps, actor, { search: '', hidden })).products.map(({ name }) => name)

  expect(await setProductHidden(deps, actor, { productId, hidden: true })).toEqual({ ok: true })
  expect(await names(false)).toEqual([])
  expect(await names(true)).toEqual(['Sardines 155g'])
  expect(await viewProduct(deps, actor, { productId })).toMatchObject({ name: 'Sardines 155g', hidden: true })

  expect(await setProductHidden(deps, actor, { productId, hidden: false })).toEqual({ ok: true })
  expect(await names(false)).toEqual(['Sardines 155g'])
  expect(await names(true)).toEqual([])
})

test.each([
  ['', ['100% Juice', 'Coke Mismo', 'coke Sakto 200ml', 'Sardines 155g']],
  ['COKE', ['Coke Mismo', 'coke Sakto 200ml']],
  ['  200ml coke ', ['coke Sakto 200ml']],
  ['%', ['100% Juice']],
  ['_', []],
  ['pepsi', []],
])('searching for %j finds %j', async (search, names) => {
  const { actor } = await newOwner(deps, 'Aling Nena Store')
  for (const name of ['Sardines 155g', 'coke Sakto 200ml', 'Coke Mismo', '100% Juice']) {
    await addProduct(deps, actor, { name, category: 'Coke and others', cost: '', price: '15' })
  }

  const found = await findProducts(deps, actor, { search, hidden: false })

  expect(found.products.map(({ name }) => name)).toEqual(names)
  expect(found.more).toBe(false)
})

test('a long list says that there is more to search for', async () => {
  const { actor } = await newOwner(deps, 'Aling Nena Store')
  for (let n = 100; n <= 200; n++) await addProduct(deps, actor, { ...sardines, name: `Product ${n}` })

  const all = await findProducts(deps, actor, { search: '', hidden: false })
  expect(all.products).toHaveLength(100)
  expect(all.products.at(-1)?.name).toBe('Product 199')
  expect(all.more).toBe(true)

  expect(await findProducts(deps, actor, { search: '200', hidden: false })).toEqual({
    products: [
      {
        id: expect.any(String),
        name: 'Product 200',
        category: 'Canned goods',
        sellingUnits: [{ id: expect.any(String), size: 1, priceCentavos: 2500 }],
      },
    ],
    more: false,
  })
})
