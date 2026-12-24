import { createHash, randomBytes } from 'node:crypto'
import { parseCookies } from 'better-auth/cookies'
import { eq } from 'drizzle-orm'
import { enterAsDevice } from '@/db/client'
import { device } from '@/db/schema'
import type { Deps } from './deps'

/** A registered Device acting in its Store. It may do counter work, and is never a `StoreActor`. */
export type DeviceActor = {
  deviceId: string
  storeId: string
  branchId: string
  prefix: string
}

export const deviceCookieName = 'shop-os.device'

export const newDeviceCredential = () => randomBytes(32).toString('base64url')

/** A credential is long and random, so unlike a password it needs no salt and no slow hash. */
export const hashDeviceCredential = (credential: string) => createHash('sha256').update(credential).digest('hex')

/** Works out which Device is asking from its credential alone. Nothing else in a request can name a Store. */
export async function deviceFrom({ db }: Pick<Deps, 'db'>, headers: Headers): Promise<DeviceActor | null> {
  const credential = parseCookies(headers.get('cookie') ?? '').get(deviceCookieName)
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
