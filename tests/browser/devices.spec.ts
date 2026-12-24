import { expect, type Page, test } from '@playwright/test'
import { at } from './address'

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
  await laptop.goto('/sign-up')
  await laptop.getByLabel('Email').fill('rosa@example.com')
  await laptop.getByLabel('Password').fill('correct horse battery')
  await laptop.getByRole('button', { name: 'Create account' }).click()
  await laptop.getByLabel('Store name').fill('Aling Rosa Store')
  await laptop.getByRole('button', { name: 'Create store' }).click()
  await expect(laptop.getByRole('heading', { name: 'Aling Rosa Store' })).toBeVisible()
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

  await expect.poll(() => sent.join('\n')).toContain('"priceCentavos":2775')
  expect(sent.join('\n')).not.toMatch(/7777\.?77/)
})
