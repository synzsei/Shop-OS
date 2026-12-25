import { createHash, randomBytes } from 'node:crypto'
import { parseCookies } from 'better-auth/cookies'
import { eq } from 'drizzle-orm'
import { enterAsDevice } from '@/db/client'
import { device } from '@/db/schema'
import type { Deps } from './deps'

/**
 * A registered Device acting in its Store. It may do counter work and ask for the owner screens to be opened, and is never a
 * `StoreActor`.
 */
export type DeviceActor = {
  deviceId: string
  storeId: string
  branchId: string
  prefix: string
}

export const deviceCookieName = 'shop-os.device'

/** Something long and random that proves who is asking, such as a Device's credential or a login's token. */
export const newCredential = () => randomBytes(32).toString('base64url')

/** A credential is long and random, so unlike a password it needs no salt and no slow hash. */
export const hashDeviceCredential = (credential: string) => createHash('sha256').update(credential).digest('hex')

const credentialIn = (headers: Headers) => parseCookies(headers.get('cookie') ?? '').get(deviceCookieName)

/** Whether a browser that says it is a Device is asking. This does not check that it is one. */
export const isFromDevice = (headers: Headers | undefined) => headers !== undefined && Boolean(credentialIn(headers))

/** Works out which Device is asking from its credential alone. Nothing else in a request can name a Store. */
export async function deviceFrom({ db }: Pick<Deps, 'db'>, headers: Headers): Promise<DeviceActor | null> {
  const credential = credentialIn(headers)
  if (!credential) return null

  const credentialHash = hashDeviceCredential(credential)
  const [found] = await db.transaction(async (tx) => {
    await enterAsDevice(tx, credentialHash)
    return tx
      .select({ deviceId: device.id, storeId: device.storeId, branchId: device.branchId, prefix: device.prefix })
      .from(device)
      .where(eq(device.credentialHash, credentialHash))
  })
  return found ?? null
}
