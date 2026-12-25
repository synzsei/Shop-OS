import { redirect } from 'next/navigation'
import { currentDevice, currentLogin } from '@/server/app-deps'
import type { StoreActor } from '@/server/login'

/** Who is acting, for screens and actions inside a Store. Anyone else is sent to where they can get into one. */
export async function currentStoreActor(): Promise<StoreActor> {
  const login = await currentLogin()
  if (!login) redirect((await currentDevice()) ? '/owner-pin' : '/sign-in')
  if (!login.storeActor) redirect('/create-store')
  return login.storeActor
}
