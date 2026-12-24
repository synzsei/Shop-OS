import { expect, type Page, test } from '@playwright/test'
import { addProduct, at, registerAs, signUpWithStore } from './support'

test.use(at('10.0.0.7'))

const salesOn = (laptop: Page) => laptop.getByRole('listitem').filter({ hasText: /A-\d{6}/ })

test('a cash Sale is rung up on a phone and turns up once in the list the Owner sees', async ({ page: laptop, browser }) => {
  await signUpWithStore(laptop, { email: 'mila@example.com', store: 'Aling Mila Store' })
  await addProduct(laptop, { name: 'Sardines 155g', price: '25', cost: '' })
  await addProduct(laptop, { name: 'Coke Mismo', price: '20.50', cost: '' })
  await addProduct(laptop, { name: 'Laundry soap', price: '18', cost: '' })

  const phone = await (await browser.newContext(at('10.0.0.8'))).newPage()
  await phone.clock.install()
  await phone.goto('/sign-in')
  await phone.getByLabel('Email').fill('mila@example.com')
  await phone.getByLabel('Password').fill('correct horse battery')
  await phone.getByRole('button', { name: 'Sign in' }).click()
  await expect(phone.getByRole('heading', { name: 'Aling Mila Store' })).toBeVisible()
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
