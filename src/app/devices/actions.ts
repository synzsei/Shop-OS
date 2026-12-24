'use server'

import { revalidatePath } from 'next/cache'
import { currentStoreActor } from '@/app/current-store-actor'
import { appDeps } from '@/server/app-deps'
import { setOfflineLimit } from '@/server/operations'

export type OfflineLimitState = 'saved' | null

export async function setOfflineLimitAction(_previous: OfflineLimitState, form: FormData): Promise<OfflineLimitState> {
  const changed = await setOfflineLimit(appDeps(), await currentStoreActor(), { days: Number(form.get('days')) })
  // The form is only shown to an Owner and only offers what is allowed.
  if (!changed.ok) throw new Error(changed.error)
  revalidatePath('/devices')
  return 'saved'
}
