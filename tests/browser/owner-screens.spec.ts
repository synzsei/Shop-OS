import { type Browser, expect, type Page, test } from '@playwright/test'
import { addProduct, alert, at, enterPin, registerAs, setOwnPin, signIn, signUpWithStore } from './support'

/** The phone of an Owner, Nena, who works alone and has a PIN. It is registered and on its selling screen. */
async function phoneOfOneSeller(browser: Browser, { email, address }: { email: string; address: string }) {
  const context = await browser.newContext({ ...test.info().project.use, ...at(address) })
  await context.clock.install()
  const phone = await context.newPage()
  await signUpWithStore(phone, { email, store: 'Aling Nena Store' })
  await addProduct(phone, { name: 'Vinegar', price: '15', cost: '11.25' })
  await setOwnPin(phone, { email, name: 'Nena', pin: '407182' })
  await registerAs(phone, 'Counter phone')
  // Selling asks someone alone for no PIN.
  await expect(phone.getByRole('button', { name: 'Vinegar' })).toBeVisible()
  return { context, phone }
}

const pinField = (phone: Page) => phone.getByLabel('PIN for Nena')

/** Opens the owner screens from the selling screen. */
async function openOwnerScreens(phone: Page) {
  await phone.getByRole('link', { name: 'Open the owner screens' }).click()
  await enterPin(phone, '407182')
  await expect(phone.getByRole('heading', { name: 'Aling Nena Store' })).toBeVisible()
}

/** Someone touches the screen, and the server hears of it. */
async function touch(phone: Page) {
  const heard = phone.waitForResponse((response) => response.url().endsWith('/api/owner-screens/keep-open'))
  await phone.getByRole('main').click({ position: { x: 2, y: 2 } })
  expect((await heard).ok()).toBe(true)
}

test('every owner screen on a Device asks for the PIN, even where one person sells without giving it', async ({ browser }) => {
  const { phone } = await phoneOfOneSeller(browser, { email: 'nena.alone@example.com', address: '10.0.2.1' })

  for (const address of ['/products', '/products/new', '/sales', '/staff', '/staff/new', '/devices', '/devices/new']) {
    await phone.goto(address)
    await expect(pinField(phone)).toBeVisible()
  }
  await phone.getByRole('link', { name: 'Back to selling' }).click()
  await expect(phone).toHaveURL('/sell')

  await openOwnerScreens(phone)
  await phone.getByRole('link', { name: 'Products' }).click()
  await phone.getByRole('link', { name: 'Vinegar' }).click()
  await expect(phone.getByLabel('Cost')).toHaveValue('11.25')

  // Going back to selling on purpose locks them at once.
  await phone.goto('/')
  await phone.getByRole('button', { name: 'Sign out and open the selling screen' }).click()
  await expect(phone).toHaveURL('/sell')
  await phone.goto('/products')
  await expect(pinField(phone)).toBeVisible()
})

test('owner screens left alone for 5 minutes go back to the selling screen, and ask for the PIN again', async ({ browser }) => {
  const { context, phone } = await phoneOfOneSeller(browser, { email: 'nena.idle@example.com', address: '10.0.2.2' })
  await openOwnerScreens(phone)
  await phone.getByRole('link', { name: 'Products' }).click()
  const product = phone.getByRole('link', { name: 'Vinegar' })
  await expect(product).toBeVisible()

  // Using them keeps them open.
  await phone.clock.fastForward('04:00')
  await touch(phone)
  await phone.clock.fastForward('04:00')
  await expect(product).toBeVisible()

  await phone.clock.fastForward('01:00')
  await expect(phone).toHaveURL('/sell')
  await expect(phone.getByRole('button', { name: 'Vinegar' })).toBeVisible()
  await phone.goto('/products')
  await expect(pinField(phone)).toBeVisible()

  // Without internet they still go away.
  await enterPin(phone, '407182')
  await phone.getByRole('link', { name: 'Products' }).click()
  await expect(product).toBeVisible()
  await phone.evaluate(async () => void (await navigator.serviceWorker.ready))
  await context.setOffline(true)
  await phone.clock.fastForward('05:00')
  await expect(phone).toHaveURL('/sell')
  await expect(phone.getByRole('button', { name: 'Vinegar' })).toBeVisible()
})

test('using one tab keeps another open', async ({ browser }) => {
  const { context, phone } = await phoneOfOneSeller(browser, { email: 'nena.tabs@example.com', address: '10.0.2.3' })
  await openOwnerScreens(phone)
  const other = await context.newPage()
  await other.goto('/sales')
  await expect(other.getByText('There are no sales yet.')).toBeVisible()

  await context.clock.fastForward('04:00')
  await touch(other)
  await context.clock.fastForward('04:00')

  await expect(phone.getByRole('heading', { name: 'Aling Nena Store' })).toBeVisible()
  await expect(other.getByText('There are no sales yet.')).toBeVisible()

  // Signing out in one leaves nothing to read in the other.
  await phone.getByRole('button', { name: 'Sign out and open the selling screen' }).click()
  await expect(phone).toHaveURL('/sell')
  await expect(other).toHaveURL('/sell')
})

test('going forward does not bring back an owner screen that should have locked meanwhile', async ({ browser }) => {
  const { context, phone } = await phoneOfOneSeller(browser, { email: 'nena.forward@example.com', address: '10.0.2.5' })
  await openOwnerScreens(phone)
  // Opened from the selling screen while the login still counts, so that all of it is one page to the browser.
  await phone.goto('/sell')
  await phone.getByRole('link', { name: 'Open the owner screens' }).click()
  await phone.getByRole('link', { name: 'Sales' }).click()
  const sales = phone.getByText('There are no sales yet.')
  await expect(sales).toBeVisible()
  await phone.goBack()
  await phone.goBack()
  await expect(phone.getByRole('button', { name: 'Vinegar' })).toBeVisible()
  await phone.evaluate(async () => void (await navigator.serviceWorker.ready))

  await context.setOffline(true)
  await phone.clock.fastForward('05:00')
  await phone.evaluate(() => history.go(2))

  await expect(phone.getByRole('button', { name: 'Vinegar' })).toBeVisible()
  await expect(phone).toHaveURL('/sell')
  await expect(sales).toBeHidden()
})

test('a wrong PIN opens nothing, and after 5 the Owner has to sign in with their password', async ({ browser }) => {
  const { phone } = await phoneOfOneSeller(browser, { email: 'nena.wrong@example.com', address: '10.0.2.4' })
  await phone.getByRole('link', { name: 'Open the owner screens' }).click()
  await enterPin(phone, '4071')
  await expect(alert(phone)).toHaveText('Enter all 6 digits.')
  for (const left of ['4 tries', '3 tries', '2 tries', '1 try']) {
    await enterPin(phone, '000000')
    await expect(alert(phone)).toHaveText(`That is not the right PIN. You have ${left} left.`)
  }
  await phone.goto('/products')
  await enterPin(phone, '000000')
  const locked = phone.getByRole('heading', { name: "Nena's PIN is locked" })
  await expect(locked).toBeVisible()
  await phone.reload()
  await expect(locked).toBeVisible()

  await phone.getByRole('link', { name: 'Sign in with email and password' }).click()
  await signIn(phone, 'nena.wrong@example.com')
  await phone.getByRole('link', { name: 'Staff' }).click()
  await expect(phone.getByRole('link', { name: 'Nena' })).toContainText('PIN is locked')

  // A password leaves nobody signed in either.
  await phone.clock.fastForward('05:00')
  await expect(phone).toHaveURL('/sell')
  await phone.goto('/staff')
  await expect(locked).toBeVisible()
})
