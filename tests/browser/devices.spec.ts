import { expect, type Page, test } from '@playwright/test'
import { at, signUpWithStore } from './support'

test.use(at('10.0.0.3'))

async function addProduct(page: Page, product: { name: string; price: string; cost: string }) {
  await page.goto('/products/new')
  await page.getByLabel('Name', { exact: true }).fill(product.name)
  await page.getByLabel('Price').fill(product.price)
  await page.getByLabel('Cost').fill(product.cost)
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page).toHaveURL('/products')
}

async function changePrice(page: Page, name: string, price: string) {
  await page.goto('/products')
  await page.getByRole('link', { name }).click()
  await page.getByLabel('Price').fill(price)
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('link', { name })).toContainText(price)
}

test('an Owner registers a phone, which then sells from its own copy of the catalogue', async ({ page: laptop, browser }) => {
  await signUpWithStore(laptop, { email: 'rosa@example.com', store: 'Aling Rosa Store' })
  await addProduct(laptop, { name: 'Sardines 155g', price: '25', cost: '7777.77' })
  await addProduct(laptop, { name: 'Old soap', price: '18', cost: '7777.77' })
  await laptop.getByRole('link', { name: 'Old soap' }).click()
  await laptop.getByRole('button', { name: 'Hide this product' }).click()
  await expect(laptop).toHaveURL('/products')

  const phoneContext = await browser.newContext(at('10.0.0.4'))
  const phone = await phoneContext.newPage()
  await phone.clock.install()
  await phone.goto('/sign-in')
  await phone.getByLabel('Email').fill('rosa@example.com')
  await phone.getByLabel('Password').fill('correct horse battery')
  await phone.getByRole('button', { name: 'Sign in' }).click()
  // An owner screen with the cost on it, which must not still be there after registering.
  await phone.getByRole('link', { name: 'Products' }).click()
  await phone.getByRole('link', { name: 'Sardines 155g' }).click()
  await expect(phone.getByLabel('Cost')).toHaveValue('7777.77')
  await phone.getByRole('link', { name: 'Back to products' }).click()
  await phone.getByRole('link', { name: 'Back to your store' }).click()
  await phone.getByRole('link', { name: 'Devices' }).click()
  await expect(phone.getByText('You have not registered any devices yet.')).toBeVisible()
  await phone.getByRole('link', { name: 'Register this device' }).click()
  await phone.getByRole('button', { name: 'Register this device' }).click()
  await expect(phone.getByRole('main').getByRole('alert')).toHaveText('Enter a name for this device.')

  const sent: string[] = []
  // A redirect has no body, and waiting for the body of a page already left would never end.
  phone.on('response', (response) => {
    if (!response.url().includes('/_next/static/')) response.text().then((body) => sent.push(body), () => {})
  })
  await phone.getByLabel('Device name').fill('Counter phone')
  await phone.getByRole('button', { name: 'Register this device' }).click()

  await expect(phone).toHaveURL('/sell')
  await expect(phone.getByText('Aling Rosa Store')).toBeVisible()
  await expect(phone.getByText('Device A')).toBeVisible()
  const sardines = phone.getByRole('listitem').filter({ hasText: 'Sardines 155g' })
  await expect(sardines).toContainText('₱25.00')
  await expect(phone.getByText('Old soap')).toBeHidden()

  // The Owner is not left signed in, neither by going back nor by typing an address.
  await phone.goBack()
  await expect(phone.getByLabel('Password')).toBeVisible()
  await phone.goto('/products')
  await expect(phone).toHaveURL('/sign-in')
  await phone.goto('/')
  await expect(phone).toHaveURL('/sell')
  await expect(sardines).toBeVisible()

  await laptop.goto('/')
  await laptop.getByRole('link', { name: 'Devices' }).click()
  await expect(laptop.getByRole('listitem').filter({ hasText: 'Counter phone' })).toContainText('A')

  await changePrice(laptop, 'Sardines 155g', '26.50')
  await phone.clock.fastForward('01:00')
  await expect(sardines).toContainText('₱26.50')

  // Without internet the copy is still there, and it catches up by itself afterwards.
  await phoneContext.setOffline(true)
  await changePrice(laptop, 'Sardines 155g', '27.75')
  await phone.clock.fastForward('01:00')
  await expect(phone.getByText('These prices may be old.')).toBeVisible()
  await expect(sardines).toContainText('₱26.50')
  await phoneContext.setOffline(false)
  await expect(sardines).toContainText('₱27.75')
  await expect(phone.getByText('These prices may be old.')).toBeHidden()

  expect(sent.join('\n')).toContain('Sardines 155g')
  expect(sent.join('\n')).not.toMatch(/7777\.?77/)
})

async function registerAs(page: Page, name: string) {
  await page.goto('/devices/new')
  await page.getByLabel('Device name').fill(name)
  await page.getByRole('button', { name: 'Register this device' }).click()
  await expect(page).toHaveURL('/sell')
}

test('an Owner who signs in on a registered Device is signed out by going back to selling', async ({ browser }) => {
  const phone = await (await browser.newContext(at('10.0.0.5'))).newPage()
  await signUpWithStore(phone, { email: 'luz@example.com', store: 'Aling Luz Store' })
  const oldForm = await phone.context().newPage()
  await oldForm.goto('/devices/new')
  await registerAs(phone, 'Counter phone')

  await phone.getByRole('link', { name: 'Sign in as the owner' }).click()
  await phone.getByLabel('Email').fill('luz@example.com')
  await phone.getByLabel('Password').fill('correct horse battery')
  await phone.getByRole('button', { name: 'Sign in' }).click()
  await expect(phone.getByRole('heading', { name: 'Aling Luz Store' })).toBeVisible()

  // A form left open from before must not make a second Device of the same phone.
  await oldForm.getByLabel('Device name').fill('Counter phone again')
  await oldForm.getByRole('button', { name: 'Register this device' }).click()
  await expect(oldForm).toHaveURL('/')
  await phone.getByRole('link', { name: 'Devices' }).click()
  await expect(phone.getByRole('listitem')).toHaveText(/Counter phone\s*This device/)

  await phone.getByRole('button', { name: 'Sign out and open the selling screen' }).click()
  await expect(phone).toHaveURL('/sell')
  await phone.goto('/devices')
  await expect(phone).toHaveURL('/sign-in')
})

test('a selling screen left open follows the Device to another Store', async ({ browser }) => {
  const phone = await browser.newContext(at('10.0.0.6'))
  const leftOpen = await phone.newPage()
  await leftOpen.clock.install()
  await signUpWithStore(leftOpen, { email: 'cora@example.com', store: 'Aling Cora Store' })
  await addProduct(leftOpen, { name: 'Vinegar', price: '15', cost: '' })
  await registerAs(leftOpen, 'Phone')
  await expect(leftOpen.getByText('Vinegar')).toBeVisible()

  const page = await phone.newPage()
  await signUpWithStore(page, { email: 'dely@example.com', store: 'Aling Dely Store' })
  await addProduct(page, { name: 'Candles', price: '9', cost: '' })
  await registerAs(page, 'Phone')
  await expect(page.getByText('Candles')).toBeVisible()

  const reloaded = leftOpen.waitForEvent('load', { timeout: 5_000 })
  await leftOpen.clock.fastForward('01:00')
  await reloaded
  await expect(leftOpen.getByText('Candles')).toBeVisible()
  await expect(leftOpen.getByText('Vinegar')).toBeHidden()
})
