import { randomUUID } from 'node:crypto'
import { sql } from 'drizzle-orm'
import { connect } from '@/db/client'
import { createAuth, handleAuthRequest, sessionCookie } from '@/server/auth'
import type { Deps } from '@/server/deps'
import { type DeviceActor, deviceCookieName, deviceFrom } from '@/server/device'
import { keepOpen, type Login, loginFrom, type StoreActor } from '@/server/login'
import {
  addCashier,
  addProduct,
  createStore,
  editProduct,
  fetchCatalogue,
  openOwnerScreens,
  type PinLockedEntry,
  type PinUnlockedEntry,
  type ProductInput,
  recordEntries,
  registerDevice,
  type SaleEntry,
  setOwnPin,
} from '@/server/operations'
import { appUrlFor } from '../support/database'

const baseUrl = 'http://shop-os.test'
const db = connect(appUrlFor('shop_os_test'))

/** The server as the app builds it. Operations use the time given here, but Better Auth's sessions use the real one. */
export function serverAt(time: string): Deps {
  const now = () => new Date(time)
  return { db, auth: createAuth({ db, baseUrl, secret: 'a-secret-used-only-by-the-tests-0123456789', now }), now }
}

/** Opens connections beforehand, or the first of two calls would finish while the second is still connecting. */
export async function readyForTwoAtOnce({ db }: Deps) {
  await Promise.all(Array.from({ length: 4 }, () => db.execute(sql`select pg_sleep(0.05)`)))
}

export const newEmail = () => `${randomUUID()}@example.com`
export const password = 'correct horse battery'

export type Browser = {
  post(path: string, body?: object): Promise<Response>
  signUp(email: string, extra?: object): Promise<Response>
  signIn(email: string, withPassword?: string, extra?: object): Promise<Response>
  signOut(): Promise<Response>
  currentLogin(): Promise<Login | null>
  /** Registers this browser as a Device, and keeps the credential it is given. */
  registerDevice(name: string): ReturnType<typeof registerDevice>
  currentDevice(): Promise<DeviceActor | null>
  /** Gives a PIN to open the owner screens on this Device, and keeps the login that comes of it. */
  openOwnerScreens(given: { personId: string; pin: string }): ReturnType<typeof openOwnerScreens>
  /** Tells the server that the person is still there. */
  keepOpen(): Promise<boolean>
  /** The same browser at another time. */
  at(time: string): Browser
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

  const currentLogin = () => loginFrom(deps, headers())

  return {
    post,
    signUp: (email, extra) => post('/sign-up/email', { ...extra, email, password, name: '' }),
    signIn: (email, withPassword = password, extra) =>
      post('/sign-in/email', { ...extra, email, password: withPassword }),
    signOut: () => post('/sign-out'),
    currentLogin,
    async registerDevice(name) {
      const actor = (await currentLogin())?.storeActor
      if (!actor) throw new Error('No Store is current')
      const registered = await registerDevice(deps, actor, { name })
      if (registered.ok) cookies.set(deviceCookieName, registered.credential)
      return registered
    },
    currentDevice: () => deviceFrom(deps, headers()),
    async openOwnerScreens(given) {
      const device = await deviceFrom(deps, headers())
      if (!device) throw new Error('This browser is not a Device')
      const opened = await openOwnerScreens(deps, device, given)
      if (opened.ok) {
        const { name, value } = await sessionCookie(deps.auth, opened.sessionToken)
        cookies.set(name, encodeURIComponent(value))
      }
      return opened
    },
    async keepOpen() {
      const login = await currentLogin()
      return login !== null && keepOpen(deps, login)
    },
    at: (time) => browserOn(serverAt(time), cookies),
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

/** Signs in on another browser and registers it as a Device. */
export async function newDevice(deps: Deps, { email, name = 'Counter phone' }: { email: string; name?: string }) {
  const browser = browserOn(deps)
  await browser.signIn(email)
  const registered = await browser.registerDevice(name)
  const actor = await browser.currentDevice()
  if (!registered.ok || !actor) throw new Error('The Device was not registered')
  return { browser, actor, credential: registered.credential }
}

/** Adds a Cashier who is expected to be accepted, and gives their ID. */
export async function addedCashier(deps: Deps, owner: StoreActor, input: { name: string; pin: string }) {
  const added = await addCashier(deps, owner, input)
  if (!added.ok) throw new Error(added.error)
  return added.personId
}

/** Adds a Product that is expected to be accepted, and gives its ID. */
export async function addedProduct(deps: Deps, actor: StoreActor, input: ProductInput) {
  const added = await addProduct(deps, actor, input)
  if (!added.ok) throw new Error(added.error)
  return added.productId
}

/** The ID of a Product's one Selling Unit, as the Device finds it in what it sells. */
export async function unitSoldBy(deps: Deps, device: DeviceActor, productId: string) {
  const catalogue = await fetchCatalogue(deps, device, { have: null })
  const sold = catalogue.changed ? catalogue.products.find(({ id }) => id === productId) : undefined
  const [unit] = sold?.sellingUnits ?? []
  if (!unit) throw new Error('The Device does not sell that Product')
  return unit.id
}

/** A Sale as a Device records it. It is the first one of a new Shift unless the test says otherwise. */
export function saleEntry(sale: Pick<SaleEntry, 'lines' | 'cashReceivedCentavos'> & Partial<SaleEntry>): SaleEntry {
  const { soldAt = '2027-01-15T07:30:00+08:00' } = sale
  return { kind: 'sale', id: randomUUID(), number: 1, soldAt, shift: { id: randomUUID(), openedAt: soldAt }, ...sale }
}

type Pin = Pick<PinLockedEntry, 'personId' | 'pinId' | 'round'>

/** A person's PIN and the round of tries it is in, as a Device is told of them. */
export async function pinOn(deps: Deps, device: DeviceActor, personId: string): Promise<Pin & { locked: boolean }> {
  const fetched = await fetchCatalogue(deps, device, { have: null })
  const found = fetched.changed ? fetched.people.find(({ id }) => id === personId) : undefined
  if (!found?.pinId) throw new Error('The Device knows no PIN for that person')
  return { personId, pinId: found.pinId, round: found.pinRound, locked: found.pinLocked }
}

/** A PIN locked by too many wrong tries, as a Device records it. */
export function pinLockedEntry({ personId, pinId, round }: Pin): PinLockedEntry {
  return { kind: 'pin-locked', id: randomUUID(), personId, pinId, round, lockedAt: '2027-01-15T07:40:00+08:00' }
}

/** The same PIN unlocked at the counter. */
export function pinUnlockedEntry(
  { personId, pinId, round }: Pin,
  approval: PinUnlockedEntry['approval'],
): PinUnlockedEntry {
  return { kind: 'pin-unlocked', id: randomUUID(), personId, pinId, round, approval }
}

/** The PIN of every Owner that `newOwnerWithRecords` makes. */
export const ownersPin = '407182'

/** An Owner whose Store has a row in every table a Store owns. Each row's words include the Store's name. */
export async function newOwnerWithRecords(deps: Deps, storeName: string) {
  const owner = await newOwner(deps, storeName)
  await setOwnPin(deps, owner.actor, { name: `${storeName} owner`, pin: ownersPin })
  const details = { name: `${storeName} rice`, category: `${storeName} food`, cost: '45' }
  const productId = await addedProduct(deps, owner.actor, { ...details, price: '52' })
  await editProduct(deps, owner.actor, { ...details, productId, shownPriceCentavos: 5200, price: '54' })
  const device = await newDevice(deps, { email: owner.email, name: `${storeName} phone` })
  const unitId = await unitSoldBy(deps, device.actor, productId)
  const lines = [{ sellingUnitId: unitId, count: 1, priceCentavos: 5400 }]
  const cashierId = await addedCashier(deps, owner.actor, { name: `${storeName} cashier`, pin: '4071' })
  const sale = saleEntry({ lines, cashReceivedCentavos: 6000, soldBy: cashierId })
  const pin = await pinOn(deps, device.actor, cashierId)
  const lock = pinLockedEntry(pin)
  await recordEntries(deps, device.actor, { entries: [sale, lock] })
  return { ...owner, cashierId, pin, lock, productId, device: device.actor, deviceCredential: device.credential, sale }
}
