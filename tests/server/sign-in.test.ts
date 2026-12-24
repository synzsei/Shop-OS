import { expect, test } from 'vitest'
import { viewStore } from '@/server/operations'
import { browserOn, newEmail, newOwner, serverAt, storeActor } from './support'

const deps = serverAt('2027-01-15T08:00:00+08:00')

test('signing out ends the login', async () => {
  const { browser } = await newOwner(deps, 'Aling Nena Store')

  await browser.signOut()

  expect(await browser.currentLogin()).toBeNull()
})

test('a signed-out session cannot be used again from a copied cookie', async () => {
  const { browser } = await newOwner(deps, 'Aling Nena Store')
  const copied = browser.copy()

  await browser.signOut()

  expect(await copied.currentLogin()).toBeNull()
})

test('an Owner who signs in again is back in their Store', async () => {
  const { email } = await newOwner(deps, 'Aling Nena Store')

  const anotherBrowser = browserOn(deps)
  await anotherBrowser.signIn(email)

  expect((await viewStore(deps, await storeActor(anotherBrowser))).name).toBe('Aling Nena Store')
})

test('someone who signed up but never named a Store signs in with none', async () => {
  const email = newEmail()
  await browserOn(deps).signUp(email)

  const browser = browserOn(deps)
  await browser.signIn(email)

  expect(await browser.currentLogin()).toMatchObject({ storeActor: null })
})

test('a wrong password does not sign in', async () => {
  const { email } = await newOwner(deps, 'Aling Nena Store')
  const browser = browserOn(deps)

  const response = await browser.signIn(email, 'not the password')

  expect(response.status).toBe(401)
  expect(await browser.currentLogin()).toBeNull()
})

test('an email that already has a login cannot sign up again', async () => {
  const { email } = await newOwner(deps, 'Aling Nena Store')
  const browser = browserOn(deps)

  const response = await browser.signUp(email.toUpperCase())

  expect(response.status).toBe(422)
  expect(await browser.currentLogin()).toBeNull()
})

test.each([
  '/organization/create',
  '/organization/set-active',
  '/organization/update',
  '/organization/delete',
  '/update-user',
  '/delete-user',
])('the browser cannot reach %s, which the app does not use', async (path) => {
  const { browser, actor } = await newOwner(deps, 'Aling Nena Store')

  const response = await browser.post(path, {
    name: 'Changed',
    slug: 'changed',
    organizationId: actor.storeId,
    data: { name: 'Changed' },
  })

  expect(response.status).toBe(404)
  expect((await viewStore(deps, actor)).name).toBe('Aling Nena Store')
})
