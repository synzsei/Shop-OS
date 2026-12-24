import { randomUUID } from 'node:crypto'
import { connect } from '@/db/client'
import { createAuth, handleAuthRequest } from '@/server/auth'
import type { Deps } from '@/server/deps'
import { type Login, loginFrom } from '@/server/login'
import { addProduct, createStore, editProduct } from '@/server/operations'
import { appUrlFor } from '../support/database'

const baseUrl = 'http://shop-os.test'
const db = connect(appUrlFor('shop_os_test'))

/** The server as the app builds it. Operations use the time given here, but Better Auth's sessions use the real one. */
export function serverAt(time: string): Deps {
  return {
    db,
    auth: createAuth({ db, baseUrl, secret: 'a-secret-used-only-by-the-tests-0123456789' }),
    now: () => new Date(time),
  }
}

export const newEmail = () => `${randomUUID()}@example.com`
export const password = 'correct horse battery'

export type Browser = {
  post(path: string, body?: object): Promise<Response>
  signUp(email: string, extra?: object): Promise<Response>
  signIn(email: string, withPassword?: string, extra?: object): Promise<Response>
  signOut(): Promise<Response>
  currentLogin(): Promise<Login | null>
  /** The same cookies in someone else's hands. */
  copy(): Browser
}

/** One person's browser: it keeps cookies, and reaches sign-in the way a real one does. */
export function browserOn(deps: Deps, cookies = new Map<string, string>()): Browser {
  const headers = () =>
    new Headers({
      origin: baseUrl,
      'content-type': 'application/json',
      cookie: [...cookies].map(([name, value]) => `${name}=${value}`).join('; '),
    })

  async function post(path: string, body: object = {}) {
    const response = await handleAuthRequest(
      deps.auth,
      new Request(`${baseUrl}/api/auth${path}`, { method: 'POST', headers: headers(), body: JSON.stringify(body) }),
    )
    for (const cookie of response.headers.getSetCookie()) {
      const [pair = ''] = cookie.split(';')
      const equals = pair.indexOf('=')
      if (/max-age=0/i.test(cookie)) cookies.delete(pair.slice(0, equals))
      else cookies.set(pair.slice(0, equals), pair.slice(equals + 1))
    }
    return response
  }

  return {
    post,
    signUp: (email, extra) => post('/sign-up/email', { ...extra, email, password, name: '' }),
    signIn: (email, withPassword = password, extra) =>
      post('/sign-in/email', { ...extra, email, password: withPassword }),
    signOut: () => post('/sign-out'),
    currentLogin: () => loginFrom(deps, headers()),
    copy: () => browserOn(deps, new Map(cookies)),
  }
}


export async function signedInLogin(browser: Browser) {
  const login = await browser.currentLogin()
  if (!login) throw new Error('Nobody is signed in')
  return login
}

export async function storeActor(browser: Browser) {
  const { storeActor: actor } = await signedInLogin(browser)
  if (!actor) throw new Error('No Store is current')
  return actor
}

/** An Owner who has signed up and created a Store. */
export async function newOwner(deps: Deps, storeName: string) {
  const browser = browserOn(deps)
  const email = newEmail()
  await browser.signUp(email)
  const created = await createStore(deps, await signedInLogin(browser), { name: storeName })
  if (!created.ok) throw new Error(created.error)
  return { browser, email, actor: await storeActor(browser) }
}

/** An Owner whose Store has a row in every table a Store owns. Each row's words include the Store's name. */
export async function newOwnerWithRecords(deps: Deps, storeName: string) {
  const owner = await newOwner(deps, storeName)
  const details = { name: `${storeName} rice`, category: `${storeName} food`, cost: '45' }
  const added = await addProduct(deps, owner.actor, { ...details, price: '52' })
  if (!added.ok) throw new Error(added.error)
  await editProduct(deps, owner.actor, { ...details, productId: added.productId, price: '54' })
  return { ...owner, productId: added.productId }
}
