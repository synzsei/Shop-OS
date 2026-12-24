import { type Browser, expect, type Page, test } from '@playwright/test'
import { addProduct, at, registerAs, salesOn, sellOne, signIn, signUpWithStore } from './support'

async function addCashier(laptop: Page, { name, pin }: { name: string; pin: string }) {
  await laptop.goto('/staff')
  await laptop.getByRole('link', { name: 'Add a cashier' }).click()
  await laptop.getByLabel('Name').fill(name)
  await laptop.getByLabel('PIN', { exact: true }).fill(pin)
  await laptop.getByRole('button', { name: 'Add cashier' }).click()
  await expect(laptop).toHaveURL('/staff')
  await expect(laptop.getByRole('link', { name })).toBeVisible()
}

async function setOwnPin(laptop: Page, { email, name, pin }: { email: string; name: string; pin: string }) {
  await laptop.goto('/staff')
  await laptop.getByRole('link', { name: email }).click()
  await laptop.getByLabel('Your name').fill(name)
  await laptop.getByLabel('Your PIN').fill(pin)
  await laptop.getByRole('button', { name: 'Save' }).click()
  await expect(laptop.getByText('Saved.')).toBeVisible()
}

/** An Owner on a laptop who has a PIN and one Cashier, Ana, and a phone registered in their Store. */
async function staffedStore(
  { laptop, browser }: { laptop: Page; browser: Browser },
  { email, store, addresses }: { email: string; store: string; addresses: [string, string] },
) {
  await laptop.setExtraHTTPHeaders(at(addresses[0]).extraHTTPHeaders)
  await signUpWithStore(laptop, { email, store })
  await addProduct(laptop, { name: 'Vinegar', price: '15', cost: '' })
  await setOwnPin(laptop, { email, name: 'Nena', pin: '407182' })
  await addCashier(laptop, { name: 'Ana', pin: '4071' })

  const context = await browser.newContext({ ...test.info().project.use, ...at(addresses[1]) })
  await context.clock.install()
  const phone = await context.newPage()
  await signIn(phone, email)
  await registerAs(phone, 'Counter phone')
  await expect(phone.getByRole('heading', { name: 'Who is selling?' })).toBeVisible()
  await phone.evaluate(async () => void (await navigator.serviceWorker.ready))
  await phone.waitForLoadState('networkidle')
  return { context, phone }
}

async function enterPin(phone: Page, pin: string) {
  await phone.getByLabel(/PIN/).fill(pin)
  await phone.getByRole('button', { name: 'Continue' }).click()
}

async function switchTo(phone: Page, name: string, pin: string) {
  await phone.getByRole('button', { name, exact: true }).click()
  await enterPin(phone, pin)
  await expect(phone.getByText(`${name} is selling`)).toBeVisible()
}

/** Has the phone ask the server for what has changed, as it does every minute. */
async function catchUp(phone: Page) {
  const heard = phone.waitForResponse((response) => response.url().includes('/api/catalogue') && response.ok())
  await phone.clock.fastForward('01:00')
  await heard
}

const alert = (page: Page) => page.getByRole('main').getByRole('alert')

test('people switch by PIN on one phone, online and offline, and each Sale shows who made it', async ({ page: laptop, browser }) => {
  const { context, phone } = await staffedStore(
    { laptop, browser },
    { email: 'nena.staff@example.com', store: 'Aling Nena Staff', addresses: ['10.0.1.1', '10.0.1.2'] },
  )
  await expect(phone.getByRole('button', { name: 'Vinegar' })).toBeHidden()
  await switchTo(phone, 'Ana', '4071')
  await sellOne(phone, { name: 'Vinegar', price: '15.00', saleNumber: 'A-000001' })

  await addCashier(laptop, { name: 'Ben', pin: '9258' })
  await catchUp(phone)
  await context.setOffline(true)
  // What is in the cart stays there for whoever is next.
  await phone.getByRole('button', { name: 'Vinegar' }).click()
  await phone.getByRole('button', { name: 'Switch person' }).click()
  await switchTo(phone, 'Ben', '9258')
  await expect(phone.getByRole('button', { name: 'Take payment for ₱15.00' })).toBeVisible()
  await phone.getByRole('button', { name: 'Take payment for ₱15.00' }).click()
  await phone.getByLabel('Cash received').fill('15')
  await phone.getByRole('button', { name: 'Finish sale' }).click()
  await expect(phone.getByText('Sale A-000002 is recorded.')).toBeVisible()

  // Whoever opens it next is asked again.
  await phone.reload()
  await switchTo(phone, 'Nena', '407182')
  await sellOne(phone, { name: 'Vinegar', price: '15.00', saleNumber: 'A-000003' })
  await context.setOffline(false)
  await expect(phone.getByText('Everything is synced.')).toBeVisible()

  await laptop.goto('/sales')
  await expect(salesOn(laptop)).toHaveText([/A-000003.*Nena/, /A-000002.*Ben/, /A-000001.*Ana/])

  // Someone with a new PIN has to use it, and someone who has left cannot sell.
  await phone.getByRole('button', { name: 'Switch person' }).click()
  await switchTo(phone, 'Ana', '4071')
  await laptop.goto('/staff')
  await laptop.getByRole('link', { name: 'Ana' }).click()
  await laptop.getByLabel('New PIN').fill('123')
  await laptop.getByRole('button', { name: 'Give new PIN' }).click()
  await expect(alert(laptop)).toHaveText('Use exactly 4 digits.')
  await laptop.getByLabel('New PIN').fill('1234')
  await laptop.getByRole('button', { name: 'Give new PIN' }).click()
  await expect(laptop.getByText('Saved.')).toBeVisible()
  await laptop.getByLabel('Name').fill('Ana Cruz')
  await laptop.getByRole('button', { name: 'Rename' }).click()
  await expect(laptop.getByRole('heading', { name: 'Ana Cruz' })).toBeVisible()
  await expect(laptop.getByLabel('Name')).toHaveValue('Ana Cruz')
  await catchUp(phone)
  await expect(phone.getByRole('heading', { name: 'Who is selling?' })).toBeVisible()
  await switchTo(phone, 'Ana Cruz', '1234')

  await laptop.getByRole('button', { name: 'Deactivate this cashier' }).click()
  await expect(laptop).toHaveURL('/staff')
  await expect(laptop.getByRole('link', { name: 'Ana Cruz' })).toBeHidden()
  await catchUp(phone)
  await expect(phone.getByRole('heading', { name: 'Who is selling?' })).toBeVisible()
  await expect(phone.getByRole('button', { name: 'Ana Cruz' })).toBeHidden()
})

test("a PIN locks after 5 wrong tries offline, and the Owner approves unlocking it on the Cashier's phone", async ({ page: laptop, browser }) => {
  const { context, phone } = await staffedStore(
    { laptop, browser },
    { email: 'lita@example.com', store: 'Aling Lita Store', addresses: ['10.0.1.3', '10.0.1.4'] },
  )
  const locked = phone.getByRole('heading', { name: "Ana's PIN is locked" })

  await context.setOffline(true)
  await phone.getByRole('button', { name: 'Ana', exact: true }).click()
  await enterPin(phone, '12')
  await expect(alert(phone)).toHaveText('Enter all 4 digits.')
  for (const left of ['4 tries', '3 tries', '2 tries']) {
    await enterPin(phone, '0000')
    await expect(alert(phone)).toHaveText(`That is not the right PIN. You have ${left} left.`)
  }
  // Opening the app again gives no more tries.
  await phone.reload()
  await phone.getByRole('button', { name: 'Ana', exact: true }).click()
  await enterPin(phone, '0000')
  await expect(alert(phone)).toHaveText('That is not the right PIN. You have 1 try left.')
  await enterPin(phone, '0000')
  await expect(locked).toBeVisible()
  await phone.reload()
  await phone.getByRole('button', { name: 'Ana', exact: true }).click()
  await expect(locked).toBeVisible()

  await phone.getByRole('button', { name: 'Ask the owner to unlock it' }).click()
  await expect(phone.getByRole('heading', { name: 'Approval needed' })).toBeVisible()
  await expect(phone.getByText("Unlock Ana's PIN")).toBeVisible()
  await enterPin(phone, '111111')
  await expect(alert(phone)).toContainText('You have 4 tries left.')
  await enterPin(phone, '407182')
  await expect(phone.getByLabel('PIN for Ana')).toBeVisible()
  await enterPin(phone, '4071')
  await expect(phone.getByText('Ana is selling')).toBeVisible()
  await expect(phone.getByText('Something recorded here is waiting to sync.')).toBeVisible()

  await context.setOffline(false)
  await expect(phone.getByText('Everything is synced.')).toBeVisible()
  await laptop.goto('/staff')
  await laptop.getByRole('link', { name: 'Ana' }).click()
  await expect(laptop.getByRole('listitem').filter({ hasText: 'Unlocked by Nena' })).toHaveCount(1)
})

test('a locked PIN is unlocked from the owner screens, by an Owner who signs in if it is their own', async ({ page: laptop, browser }) => {
  const { phone } = await staffedStore(
    { laptop, browser },
    { email: 'mercy@example.com', store: 'Aling Mercy Store', addresses: ['10.0.1.5', '10.0.1.6'] },
  )
  for (const [name, wrong] of [['Ana', '0000'], ['Nena', '000000']] as const) {
    await phone.getByRole('button', { name, exact: true }).click()
    for (let tries = 0; tries < 5; tries++) {
      await enterPin(phone, wrong)
      // Each answer comes before the next try.
      await expect(phone.getByLabel(/PIN/).or(phone.getByRole('heading', { name: `${name}'s PIN is locked` }))).toBeVisible()
      await expect(phone.getByRole('button', { name: 'Continue' }).and(phone.locator(':disabled'))).toHaveCount(0)
    }
    await expect(phone.getByRole('heading', { name: `${name}'s PIN is locked` })).toBeVisible()
    if (name === 'Nena') await expect(phone.getByText('Sign in as the owner to unlock it.')).toBeVisible()
    await phone.getByRole('button', { name: 'Someone else' }).click()
  }

  // With the Owner locked out too, nobody at the counter can approve.
  await phone.getByRole('button', { name: 'Ana', exact: true }).click()
  await phone.getByRole('button', { name: 'Ask the owner to unlock it' }).click()
  await expect(phone.getByRole('heading', { name: "Nena's PIN is locked" })).toBeVisible()
  await expect(phone.getByText('Everything is synced.')).toBeVisible()

  await signIn(phone, 'mercy@example.com')
  for (const name of ['Nena', 'Ana']) {
    await phone.goto('/staff')
    await expect(phone.getByRole('link', { name })).toContainText('PIN is locked')
    await phone.getByRole('link', { name }).click()
    await phone.getByRole('button', { name: 'Unlock' }).click()
    await expect(phone.getByRole('button', { name: 'Unlock' })).toBeHidden()
  }
  await phone.goto('/devices')
  await phone.getByRole('button', { name: 'Sign out and open the selling screen' }).click()
  await switchTo(phone, 'Nena', '407182')
})

test("a Cashier's session never becomes the Owner's when they are the only one and leave", async ({ page: laptop, browser }) => {
  const { phone } = await staffedStore(
    { laptop, browser },
    { email: 'tess@example.com', store: 'Aling Tess Store', addresses: ['10.0.1.8', '10.0.1.9'] },
  )
  await switchTo(phone, 'Ana', '4071')
  await phone.getByRole('button', { name: 'Vinegar' }).click()

  await laptop.getByRole('link', { name: 'Ana' }).click()
  await laptop.getByRole('button', { name: 'Deactivate this cashier' }).click()
  await expect(laptop).toHaveURL('/staff')
  await catchUp(phone)

  await expect(phone.getByLabel('PIN for Nena')).toBeVisible()
  await enterPin(phone, '407182')
  await expect(phone.getByRole('button', { name: 'Take payment for ₱15.00' })).toBeVisible()
})

test('an Owner with no PIN who adds a Cashier is told at the counter how to sell again', async ({ browser }) => {
  const phone = await (await browser.newContext(at('10.0.1.10'))).newPage()
  await signUpWithStore(phone, { email: 'vicky@example.com', store: 'Aling Vicky Store' })
  await addCashier(phone, { name: 'Ana', pin: '4071' })
  await registerAs(phone, 'Phone')

  await expect(phone.getByLabel('PIN for Ana')).toBeVisible()
  await expect(phone.getByText('The owner has not chosen a PIN yet.')).toBeVisible()
})

test('an Owner who works alone is not asked for a PIN, and their Sales are theirs', async ({ browser }) => {
  const phone = await (await browser.newContext(at('10.0.1.7'))).newPage()
  await signUpWithStore(phone, { email: 'solo@example.com', store: 'Aling Solo Store' })
  await addProduct(phone, { name: 'Vinegar', price: '15', cost: '' })
  await registerAs(phone, 'Phone')

  await sellOne(phone, { name: 'Vinegar', price: '15.00', saleNumber: 'A-000001' })
  await expect(phone.getByRole('button', { name: 'Switch person' })).toBeHidden()
  await expect(phone.getByText('Everything is synced.')).toBeVisible()

  await signIn(phone, 'solo@example.com')
  await phone.goto('/sales')
  await expect(salesOn(phone)).toContainText('solo@example.com')
})
