import { type Browser, type BrowserContextOptions, expect, type Page, test } from '@playwright/test'
import { addProduct, at, loseNextAnswer, registerAs, salesOn, sellOne, signIn, signUpWithStore } from './support'

const day = 24 * 60 * 60 * 1000

/** A phone registered in the Store of the Owner on the laptop, which sells vinegar at ₱15.00. */
async function sellingPhone(
  { laptop, browser }: { laptop: Page; browser: Browser },
  { email, store, addresses, ...options }: {
    email: string
    store: string
    /** The laptop's, then the phone's. */
    addresses: [string, string]
  } & BrowserContextOptions,
) {
  await laptop.setExtraHTTPHeaders(at(addresses[0]).extraHTTPHeaders)
  await signUpWithStore(laptop, { email, store })
  await addProduct(laptop, { name: 'Vinegar', price: '15', cost: '' })
  const context = await browser.newContext({ ...test.info().project.use, ...at(addresses[1]), ...options })
  await context.clock.install()
  const phone = await context.newPage()
  await signIn(phone, email)
  await registerAs(phone, 'Counter phone')
  await expect(phone.getByRole('button', { name: 'Vinegar' })).toBeVisible()
  await expect(phone.getByText('Everything is synced.')).toBeVisible()
  await phone.evaluate(async () => void (await navigator.serviceWorker.ready))
  await phone.waitForLoadState('networkidle')
  return { context, phone }
}

test('a phone goes offline, reloads, sells and reconnects, and each Sale is counted once', async ({ page: laptop, browser }) => {
  const { context, phone } = await sellingPhone(
    { laptop, browser },
    { email: 'nora@example.com', store: 'Aling Nora Store', addresses: ['10.0.0.20', '10.0.0.21'] },
  )

  await context.setOffline(true)
  await expect(phone.getByText('You can keep selling')).toBeVisible()
  await phone.reload()
  await expect(phone.getByText('Aling Nora Store')).toBeVisible()
  await sellOne(phone, { name: 'Vinegar', price: '15.00', saleNumber: 'A-000001' })
  await expect(phone.getByText('1 sale is waiting to sync.')).toBeVisible()
  await sellOne(phone, { name: 'Vinegar', price: '15.00', saleNumber: 'A-000002' })

  await phone.close()
  const reopened = await context.newPage()
  await reopened.goto('/sell')
  await expect(reopened.getByText('2 sales are waiting to sync.')).toBeVisible()
  await sellOne(reopened, { name: 'Vinegar', price: '15.00', saleNumber: 'A-000003' })

  // What needs internet says so, and leads back to what does not.
  await reopened.getByRole('link', { name: 'Open the owner screens' }).click()
  await expect(reopened.getByRole('heading', { name: 'This needs internet' })).toBeVisible()
  await reopened.getByRole('button', { name: 'Go back to selling' }).click()
  await expect(reopened.getByText('3 sales are waiting to sync.')).toBeVisible()

  // The first batch is recorded, but the connection drops again before the phone hears of it.
  const answersLost = await loseNextAnswer(context)
  await context.setOffline(false)
  await expect.poll(answersLost).toBe(1)
  await expect(reopened.getByText('3 sales are waiting to sync.')).toBeVisible()
  await context.setOffline(true)
  await context.setOffline(false)
  await expect(reopened.getByText('Everything is synced.')).toBeVisible()
  await expect(reopened.getByText('You can keep selling')).toBeHidden()

  await laptop.goto('/sales')
  await expect(salesOn(laptop)).toHaveText([/A-000003/, /A-000002/, /A-000001/])
})

test('a phone on a poor connection opens a selling screen that works, and is told when its Sales do not get through', async ({ page: laptop, browser }) => {
  const { context, phone } = await sellingPhone(
    { laptop, browser },
    { email: 'sonia@example.com', store: 'Aling Sonia Store', addresses: ['10.0.0.28', '10.0.0.29'] },
  )

  // The phone opens a new version of the app, but the connection is too poor to bring all of it.
  const newVersion = '<!doctype html><script src="/_next/static/chunks/never-arrives.js"></script>'
  await context.route('**/sell', (route) => route.fulfill({ contentType: 'text/html', body: newVersion }), { times: 1 })
  await phone.reload()
  await expect(phone.getByRole('button', { name: 'Vinegar' })).toBeVisible()

  // What it keeps for opening offline is lost, and keeping it again fails at first.
  await phone.waitForLoadState('networkidle')
  await phone.evaluate(async () => {
    for (const name of await caches.keys()) await caches.delete(name)
  })
  let refused = 0
  await context.route('**/sell', async (route) => {
    // The service worker asks for the page itself, and the page then asks for the copy to keep.
    if (route.request().serviceWorker()) return route.continue()
    refused += 1
    await route.abort()
  })
  await phone.reload()
  await expect.poll(() => refused).toBeGreaterThan(0)
  await context.unroute('**/sell')
  const keptAgain = context.waitForEvent('response', (response) => new URL(response.url()).pathname === '/sell')
  await phone.clock.fastForward('01:00')
  await keptAgain
  await phone.waitForLoadState('networkidle')

  await context.route('**/api/entries*', (route) => route.fulfill({ status: 500 }))
  await sellOne(phone, { name: 'Vinegar', price: '15.00', saleNumber: 'A-000001' })
  await expect(phone.getByText('This device cannot reach Shop OS.')).toBeVisible()
  await context.unroute('**/api/entries*')

  await context.setOffline(true)
  await phone.reload()
  await expect(phone.getByText('1 sale is waiting to sync.')).toBeVisible()
  // Another window covers the app, and it is still not left waiting once there is internet.
  await phone.evaluate(() => Object.defineProperty(document, 'visibilityState', { value: 'hidden' }))
  await context.setOffline(false)
  await expect(phone.getByText('Everything is synced.')).toBeVisible()
})

test('the app can be installed', async ({ page }) => {
  await page.goto('/sign-in')
  const chrome = await page.context().newCDPSession(page)
  const { errors, data } = await chrome.send('Page.getAppManifest')
  expect(errors).toEqual([])
  expect(JSON.parse(data ?? '')).toMatchObject({ name: 'Shop OS', start_url: '/sell', display: 'standalone' })
  const { installabilityErrors } = await chrome.send('Page.getInstallabilityErrors')
  // Playwright's browser windows are private ones, which never install anything.
  expect(installabilityErrors.filter(({ errorId }) => errorId !== 'in-incognito')).toEqual([])
})

test('a phone offline for days is warned, then stops new Sales, and still sends the ones it has', async ({ page: laptop, browser }) => {
  const { context, phone } = await sellingPhone(
    { laptop, browser },
    { email: 'olga@example.com', store: 'Aling Olga Store', addresses: ['10.0.0.25', '10.0.0.22'] },
  )
  const warning = phone.getByText('New sales will stop on')
  const stopped = phone.getByRole('heading', { name: 'New sales have stopped' })

  await context.setOffline(true)
  await sellOne(phone, { name: 'Vinegar', price: '15.00', saleNumber: 'A-000001' })
  await phone.clock.fastForward(1.9 * day)
  await expect(phone.getByText('You can keep selling')).toBeVisible()
  await expect(warning).toBeHidden()
  await phone.clock.fastForward(0.2 * day)
  await expect(warning).toBeVisible()

  // The last hour of the seventh day. A cart begun in time is kept, but it is too late to finish it.
  await phone.clock.fastForward(4.85 * day)
  await sellOne(phone, { name: 'Vinegar', price: '15.00', saleNumber: 'A-000002' })
  await phone.getByRole('button', { name: 'Vinegar' }).click()
  await phone.clock.fastForward(0.1 * day)
  await expect(stopped).toBeVisible()
  await expect(phone.getByText('You can keep selling')).toBeHidden()
  await expect(phone.getByText('2 sales are waiting to sync.')).toBeVisible()
  await phone.reload()
  await expect(stopped).toBeVisible()
  await expect(phone.getByRole('button', { name: 'Vinegar' })).toBeHidden()

  await context.setOffline(false)
  await expect(phone.getByText('Everything is synced.')).toBeVisible()
  await sellOne(phone, { name: 'Vinegar', price: '15.00', saleNumber: 'A-000003' })
  await laptop.goto('/sales')
  await expect(salesOn(laptop)).toHaveText([/A-000003/, /A-000002/, /A-000001/])
})

test('the Owner shortens how long a phone may sell offline', async ({ page: laptop, browser }) => {
  const { context, phone } = await sellingPhone(
    { laptop, browser },
    { email: 'pura@example.com', store: 'Aling Pura Store', addresses: ['10.0.0.26', '10.0.0.23'] },
  )
  await laptop.goto('/devices')
  await expect(laptop.getByLabel('Days a device can sell without internet')).toHaveValue('7')
  await laptop.getByLabel('Days a device can sell without internet').selectOption('1')
  await laptop.getByRole('button', { name: 'Save' }).click()
  await expect(laptop.getByText('Saved.')).toBeVisible()
  await expect(laptop.getByLabel('Days a device can sell without internet')).toHaveValue('1')

  const heard = phone.waitForResponse((response) => response.url().includes('/api/catalogue') && response.ok())
  await phone.clock.fastForward('01:00')
  await heard
  await expect(phone.getByText('New sales will stop on')).toBeHidden()
  await context.setOffline(true)
  await phone.clock.fastForward(0.5 * day)
  await expect(phone.getByText('New sales will stop on')).toBeVisible()
  await phone.clock.fastForward(0.6 * day)
  await expect(phone.getByRole('heading', { name: 'New sales have stopped' })).toBeVisible()

  await laptop.context().setOffline(true)
  await laptop.getByRole('button', { name: 'Save' }).click()
  await expect(laptop.getByRole('heading', { name: 'This needs internet' })).toBeVisible()
})

test('an iPhone sells online, and says that it cannot sell offline', async ({ page: laptop, browser }) => {
  const { context, phone } = await sellingPhone(
    { laptop, browser },
    {
      email: 'rita@example.com',
      store: 'Aling Rita Store',
      addresses: ['10.0.0.27', '10.0.0.24'],
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1',
    },
  )
  await expect(phone.getByText('An iPhone or iPad can only sell with internet.')).toBeVisible()
  await sellOne(phone, { name: 'Vinegar', price: '15.00', saleNumber: 'A-000001' })
  await expect(phone.getByText('Everything is synced.')).toBeVisible()

  // The network is there but the server is not, which only shows when the Sale is about to be recorded.
  await context.route('**/api/catalogue*', (route) => route.abort())
  await phone.getByRole('button', { name: 'Vinegar' }).click()
  await phone.getByRole('button', { name: 'Take payment for ₱15.00' }).click()
  await phone.getByLabel('Cash received').fill('15')
  await phone.getByRole('button', { name: 'Finish sale' }).click()
  await expect(phone.getByRole('heading', { name: 'Selling here needs internet' })).toBeVisible()
  await expect(phone.getByText('Everything is synced.')).toBeVisible()
  await context.unroute('**/api/catalogue*')
  await phone.getByRole('button', { name: 'Try again' }).click()
  await expect(phone.getByText('Total ₱15.00')).toBeVisible()

  await context.setOffline(true)
  await expect(phone.getByRole('heading', { name: 'Selling here needs internet' })).toBeVisible()
  await expect(phone.getByRole('button', { name: 'Vinegar' })).toBeHidden()
  await phone.reload()
  await expect(phone.getByRole('heading', { name: 'This needs internet' })).toBeVisible()

  await context.setOffline(false)
  await phone.getByRole('button', { name: 'Try again' }).click()
  await sellOne(phone, { name: 'Vinegar', price: '15.00', saleNumber: 'A-000002' })
})
