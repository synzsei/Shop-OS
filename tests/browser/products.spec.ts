import { expect, test } from '@playwright/test'
import { at } from './address'

test.use(at('10.0.0.1'))

test('an Owner adds a Product, finds it, changes its price, and hides it', async ({ page }) => {
  await page.goto('/sign-up')
  await page.getByLabel('Email').fill('ising@example.com')
  await page.getByLabel('Password').fill('correct horse battery')
  await page.getByRole('button', { name: 'Create account' }).click()
  await page.getByLabel('Store name').fill('Aling Ising Store')
  await page.getByRole('button', { name: 'Create store' }).click()

  await page.getByRole('link', { name: 'Products' }).click()
  await expect(page.getByText('You have not added any products yet.')).toBeVisible()
  await page.getByRole('link', { name: 'Add a product' }).click()
  await page.getByLabel('Name', { exact: true }).fill('Sardines 155g')
  await page.getByLabel('Category').fill('Canned goods')
  await page.getByLabel('Price').fill('25 pesos')
  await page.getByRole('button', { name: 'Save' }).click()

  // A mistake in one box must not empty the others.
  await expect(page.getByRole('main').getByRole('alert')).toHaveText('Enter the price as an amount like 12.50.')
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Sardines 155g')
  await expect(page.getByLabel('Category')).toHaveValue('Canned goods')
  await page.getByLabel('Price').fill('1,025')
  await page.getByRole('button', { name: 'Save' }).click()

  await expect(page).toHaveURL('/products')
  const sardines = page.getByRole('link', { name: 'Sardines 155g' })
  await expect(sardines).toContainText('₱1,025.00')
  await page.getByLabel('Search by name').fill('soap')
  await page.getByRole('button', { name: 'Search' }).click()
  await expect(page.getByText('No product you sell has that name.')).toBeVisible()
  await page.getByRole('link', { name: 'Hidden products' }).click()
  await expect(page.getByText('You have not hidden any products.')).toBeVisible()
  await expect(page.getByLabel('Search by name')).toHaveValue('')
  await page.getByRole('link', { name: 'Products you sell' }).click()
  await expect(sardines).toBeVisible()
  await page.getByLabel('Search by name').fill('sard')
  await page.getByRole('button', { name: 'Search' }).click()
  await sardines.click()

  await expect(page.getByLabel('Price')).toHaveValue('1025.00')
  await expect(page.getByLabel('Cost')).toHaveValue('')
  await page.getByLabel('Price').fill('26.50')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page).toHaveURL('/products')
  await expect(sardines).toContainText('₱26.50')

  await sardines.click()
  const change = page.getByRole('listitem').filter({ hasText: '₱1,025.00 to ₱26.50' })
  await expect(change).toContainText('ising@example.com')
  await page.getByRole('button', { name: 'Hide this product' }).click()

  await expect(page).toHaveURL('/products')
  await expect(sardines).toBeHidden()
  await page.getByRole('link', { name: 'Hidden products' }).click()
  await sardines.click()
  await page.getByRole('button', { name: 'Show this product again' }).click()
  await expect(page).toHaveURL('/products')
  await expect(sardines).toBeVisible()
})
