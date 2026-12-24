import { expect, type Page } from '@playwright/test'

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
