import { expect, type Page, test } from '@playwright/test'
import { at } from './support'

test.use(at('10.0.0.2'))

/** An Owner with one Branch never needs to know the word. */
async function expectNoBranch(page: Page) {
  await expect(page.locator('body')).not.toContainText(/branch/i)
  await expect(page).not.toHaveTitle(/branch/i)
}

test('an Owner signs up, names their Store and lands on an empty owner screen', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveURL('/sign-in')
  await expectNoBranch(page)

  await page.getByRole('link', { name: 'Create an account' }).click()
  await expect(page).toHaveURL('/sign-up')
  await expectNoBranch(page)
  await page.getByLabel('Email').fill('nena@example.com')
  await page.getByLabel('Password').fill('correct horse battery')
  await page.getByRole('button', { name: 'Create account' }).click()

  await expect(page).toHaveURL('/create-store')
  await expectNoBranch(page)
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page).toHaveURL('/sign-in')
  await page.getByLabel('Email').fill('nena@example.com')
  await page.getByLabel('Password').fill('correct horse battery')
  await page.getByRole('button', { name: 'Sign in' }).click()

  await expect(page).toHaveURL('/create-store')
  await page.getByLabel('Store name').fill('Aling Nena Store')
  await page.getByRole('button', { name: 'Create store' }).click()

  await expect(page).toHaveURL('/')
  await expect(page.getByRole('heading', { name: 'Aling Nena Store' })).toBeVisible()
  await expect(page.getByText('Nothing to show yet')).toBeVisible()
  await expectNoBranch(page)

  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page).toHaveURL('/sign-in')

  await page.getByLabel('Email').fill('nena@example.com')
  await page.getByLabel('Password').fill('not the password')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('main').getByRole('alert')).toHaveText('That email and password do not match an account.')

  await page.getByLabel('Password').fill('correct horse battery')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { name: 'Aling Nena Store' })).toBeVisible()

  await page.goto('/no-such-page')
  await expect(page.getByRole('heading', { name: 'There is nothing at this address' })).toBeVisible()
})
