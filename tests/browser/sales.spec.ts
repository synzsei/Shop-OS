import { expect, type Page, test } from '@playwright/test'
import { addProduct, at, registerAs, signIn, signUpWithStore } from './support'

test.use(at('10.0.0.7'))

const salesOn = (laptop: Page) => laptop.getByRole('listitem').filter({ hasText: /A-\d{6}/ })

test('a cash Sale is rung up on a phone and turns up once in the list the Owner sees', async ({ page: laptop, browser }) => {
  await signUpWithStore(laptop, { email: 'mila@example.com', store: 'Aling Mila Store' })
  await addProduct(laptop, { name: 'Sardines 155g', price: '25', cost: '' })
  await addProduct(laptop, { name: 'Coke Mismo', price: '20.50', cost: '' })
  await addProduct(laptop, { name: 'Laundry soap', price: '18', cost: '' })

  const phone = await (await browser.newContext(at('10.0.0.8'))).newPage()
  await phone.clock.install()
  await signIn(phone, 'mila@example.com')
  await registerAs(phone, 'Counter phone')
  await expect(phone.getByRole('button', { name: 'Sardines 155g' })).toBeVisible()
  await phone.waitForLoadState('networkidle')

  // From here until the Sale is finished, the phone asks the server for nothing.
  const asked: string[] = []
  phone.on('request', (request) => asked.push(request.url()))
  await phone.getByLabel('Search by name').fill('155G sard')
  await expect(phone.getByRole('button', { name: 'Coke Mismo' })).toBeHidden()
  await phone.getByRole('button', { name: 'Sardines 155g' }).click()
  await phone.getByLabel('Search by name').fill('')
  await phone.getByRole('button', { name: 'Coke Mismo' }).click()
  await phone.getByRole('button', { name: 'Coke Mismo' }).click()
  await phone.getByRole('button', { name: 'Laundry soap' }).click()
  await phone.getByRole('button', { name: 'Take payment for ₱84.00' }).click()

  await phone.getByRole('button', { name: 'Remove Laundry soap' }).click()
  await phone.getByLabel('How many Sardines 155g').fill('12')
  await phone.getByRole('button', { name: 'One more Sardines 155g' }).click()
  await phone.getByRole('button', { name: 'One less Coke Mismo' }).click()
  await expect(phone.getByText('Total ₱345.50')).toBeVisible()

  await phone.getByLabel('Cash received').fill('345')
  await expect(phone.getByText('Short by ₱0.50')).toBeVisible()
  await phone.getByRole('button', { name: 'Finish sale' }).click()
  await expect(phone.getByRole('main').getByRole('alert')).toHaveText('The cash received does not cover the total.')
  await phone.getByLabel('Cash received').fill('500')
  await expect(phone.getByText('Change ₱154.50')).toBeVisible()
  expect(asked).toEqual([])
  await phone.getByRole('button', { name: 'Finish sale' }).click()

  await expect(phone.getByText('Sale A-000001 is recorded.')).toBeVisible()
  await expect(phone.getByText('Change ₱154.50')).toBeVisible()
  await laptop.goto('/')
  await laptop.getByRole('link', { name: 'Sales' }).click()
  await expect(laptop).toHaveURL('/sales')
  await expect(async () => {
    await laptop.reload()
    await expect(salesOn(laptop)).toHaveCount(1, { timeout: 500 })
  }).toPass({ timeout: 10_000 })
  await expect(salesOn(laptop)).toContainText('A-000001')
  await expect(salesOn(laptop)).toContainText('₱345.50')
  await expect(salesOn(laptop)).toContainText('13 × Sardines 155g')
  await expect(salesOn(laptop)).toContainText('1 × Coke Mismo')

  // The server records the second Sale, but its answer is lost, so the phone sends it again.
  let lost = 0
  await phone.route('**/api/entries*', async (route) => {
    await route.fetch()
    lost += 1
    await route.abort()
  }, { times: 1 })
  await phone.getByRole('button', { name: 'Next sale' }).click()
  await phone.getByRole('button', { name: 'Laundry soap' }).click()
  await phone.getByRole('button', { name: 'Take payment for ₱18.00' }).click()
  await phone.getByLabel('Cash received').fill('18')
  await phone.getByRole('button', { name: 'Finish sale' }).click()
  await expect(phone.getByText('Sale A-000002 is recorded.')).toBeVisible()
  await expect.poll(() => lost).toBe(1)
  const sentAgain = phone.waitForResponse((response) => response.url().includes('/api/entries') && response.ok())
  await phone.clock.fastForward('01:00')
  await sentAgain
  await laptop.reload()
  await expect(salesOn(laptop)).toHaveText([/A-000002/, /A-000001/])

  // The browser clears what the phone kept. It is still the same Device, so its numbers go on.
  await phone.evaluate(async () => {
    for (const { name } of await indexedDB.databases()) {
      if (!name) continue
      const deleting = indexedDB.deleteDatabase(name)
      await new Promise((resolve, reject) => {
        deleting.onsuccess = resolve
        deleting.onerror = reject
      })
    }
  })
  await phone.reload()
  await phone.getByRole('button', { name: 'Laundry soap' }).click()
  await phone.getByRole('button', { name: 'Take payment for ₱18.00' }).click()
  await phone.getByLabel('Cash received').fill('20')
  await phone.getByRole('button', { name: 'Finish sale' }).click()
  await expect(phone.getByText('Sale A-000003 is recorded.')).toBeVisible()
})

test('a Device cannot be registered for another Store while it has a Sale to send, nor sell for the first one after', async ({ browser }) => {
  const phone = await browser.newContext(at('10.0.0.11'))
  const selling = await phone.newPage()
  await selling.clock.install()
  await signUpWithStore(selling, { email: 'fely@example.com', store: 'Aling Fely Store' })
  await addProduct(selling, { name: 'Vinegar', price: '15', cost: '' })
  await registerAs(selling, 'Phone')

  await phone.route('**/api/entries*', (route) => route.abort())
  await selling.getByRole('button', { name: 'Vinegar' }).click()
  await selling.getByRole('button', { name: 'Take payment for ₱15.00' }).click()
  await selling.getByLabel('Cash received').fill('15')
  await selling.getByRole('button', { name: 'Finish sale' }).click()
  await expect(selling.getByText('Sale A-000001 is recorded.')).toBeVisible()

  const owner = await phone.newPage()
  await signUpWithStore(owner, { email: 'gina@example.com', store: 'Aling Gina Store' })
  await owner.goto('/devices/new')
  await owner.getByLabel('Device name').fill('Phone')
  await owner.getByRole('button', { name: 'Register this device' }).click()
  await expect(owner.getByRole('main').getByRole('alert')).toContainText('This device still has sales to send')

  await phone.unroute('**/api/entries*')
  const sent = selling.waitForResponse((response) => response.url().includes('/api/entries') && response.ok())
  await selling.clock.fastForward('01:00')
  await sent
  await selling.getByRole('button', { name: 'Next sale' }).click()
  await selling.getByRole('button', { name: 'Vinegar' }).click()
  await selling.getByRole('button', { name: 'Take payment for ₱15.00' }).click()
  await selling.getByLabel('Cash received').fill('15')
  await expect(async () => {
    await owner.getByRole('button', { name: 'Register this device' }).click({ timeout: 500 })
    await expect(owner).toHaveURL('/sell', { timeout: 500 })
  }).toPass({ timeout: 10_000 })

  // Nothing could ever send this one, so the screen must not say that it is recorded.
  await selling.getByRole('button', { name: 'Finish sale' }).click()
  await expect(selling.getByRole('main').getByRole('alert')).toContainText('it is not recorded')
})

test('a cart can still be paid for when the Owner hides everything in the meantime', async ({ browser }) => {
  const laptop = await (await browser.newContext(at('10.0.0.12'))).newPage()
  await signUpWithStore(laptop, { email: 'hilda@example.com', store: 'Aling Hilda Store' })
  await addProduct(laptop, { name: 'Candles', price: '9', cost: '' })
  const phone = await (await browser.newContext(at('10.0.0.13'))).newPage()
  await phone.clock.install()
  await signIn(phone, 'hilda@example.com')
  await registerAs(phone, 'Phone')
  await phone.getByRole('button', { name: 'Candles' }).click()

  await laptop.getByRole('link', { name: 'Candles' }).click()
  await laptop.getByRole('button', { name: 'Hide this product' }).click()
  await expect(laptop).toHaveURL('/products')
  await phone.clock.fastForward('01:00')
  await expect(phone.getByText('There are no products to sell yet.')).toBeVisible()

  await phone.getByRole('button', { name: 'Take payment for ₱9.00' }).click()
  await expect(phone.getByText('Total ₱9.00')).toBeVisible()
})
