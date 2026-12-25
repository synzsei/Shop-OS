import { type BrowserContext, expect, type Page } from '@playwright/test'

/**
 * Has a browser come from an internet address of its own. Signing in is limited to a few tries for each address, and
 * tests that shared one would use up each other's.
 */
export const at = (address: string) => ({ extraHTTPHeaders: { 'x-forwarded-for': address } })

/** Signs up on this page and creates a Store, which ends on the Owner's first screen. */
export async function signUpWithStore(page: Page, { email, store }: { email: string; store: string }) {
  await page.goto('/sign-up')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill('correct horse battery')
  await page.getByRole('button', { name: 'Create account' }).click()
  await page.getByLabel('Store name').fill(store)
  await page.getByRole('button', { name: 'Create store' }).click()
  await expect(page.getByRole('heading', { name: store })).toBeVisible()
}

/** Signs in on this page as an Owner who has a Store. */
export async function signIn(page: Page, email: string) {
  await page.goto('/sign-in')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill('correct horse battery')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL('/')
}

/** Adds a Product as the Owner signed in on this page. */
export async function addProduct(page: Page, product: { name: string; price: string; cost: string }) {
  await page.goto('/products/new')
  await page.getByLabel('Name', { exact: true }).fill(product.name)
  await page.getByLabel('Price').fill(product.price)
  await page.getByLabel('Cost').fill(product.cost)
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page).toHaveURL('/products')
}

/** Has the Owner signed in on this page choose a name and a PIN. */
export async function setOwnPin(laptop: Page, { email, name, pin }: { email: string; name: string; pin: string }) {
  await laptop.goto('/staff')
  await laptop.getByRole('link', { name: email }).click()
  await laptop.getByLabel('Your name').fill(name)
  await laptop.getByLabel('Your PIN').fill(pin)
  await laptop.getByRole('button', { name: 'Save' }).click()
  await expect(laptop.getByText('Saved.')).toBeVisible()
}

/** Registers this browser as a Device, which ends on its selling screen. */
export async function registerAs(page: Page, name: string) {
  await page.goto('/devices/new')
  await page.getByLabel('Device name').fill(name)
  await page.getByRole('button', { name: 'Register this device' }).click()
  await expect(page).toHaveURL('/sell')
}

export async function enterPin(phone: Page, pin: string) {
  await phone.getByLabel(/PIN/).fill(pin)
  await phone.getByRole('button', { name: 'Continue' }).click()
}

/** What a form says is wrong. */
export const alert = (page: Page) => page.getByRole('main').getByRole('alert')

/** Sells one of a Product for exact cash, from the list on the selling screen back to it. */
export async function sellOne(phone: Page, { name, price, saleNumber }: { name: string; price: string; saleNumber: string }) {
  await phone.getByRole('button', { name }).click()
  await phone.getByRole('button', { name: `Take payment for ₱${price}` }).click()
  await phone.getByLabel('Cash received').fill(price)
  await phone.getByRole('button', { name: 'Finish sale' }).click()
  await expect(phone.getByText(`Sale ${saleNumber} is recorded.`)).toBeVisible()
  await phone.getByRole('button', { name: 'Next sale' }).click()
}

/** The Sales in the list on the Owner's screen, for a Store with one Device. */
export const salesOn = (laptop: Page) => laptop.getByRole('listitem').filter({ hasText: /A-\d{6}/ })

/** Has the server record the next batch without the Device hearing of it. Returns how to ask how often that happened. */
export async function loseNextAnswer(phone: BrowserContext) {
  let lost = 0
  await phone.route('**/api/entries*', async (route) => {
    await route.fetch()
    lost += 1
    await route.abort()
  }, { times: 1 })
  return () => lost
}
