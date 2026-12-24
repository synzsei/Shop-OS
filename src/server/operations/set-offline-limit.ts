import { eq } from 'drizzle-orm'
import { store } from '@/db/schema'
import { longestOfflineDays } from '@/offline-limit'
import { storeOperation } from './store-operation'

export type SetOfflineLimitResult = { ok: true } | { ok: false; error: SetOfflineLimitError }
export type SetOfflineLimitError = 'not-1-to-7-days' | 'not-the-owner'

/** Changes how many days the Store's Devices may go on selling without the server. Each hears of it when next online. */
export const setOfflineLimit = storeOperation(
  async ({ tx, actor }, { days }: { days: number }): Promise<SetOfflineLimitResult> => {
    if (actor.role !== 'owner') return { ok: false, error: 'not-the-owner' }
    if (!Number.isInteger(days) || days < 1 || days > longestOfflineDays) return { ok: false, error: 'not-1-to-7-days' }

    await tx.update(store).set({ offlineLimitDays: days }).where(eq(store.id, actor.storeId))
    return { ok: true }
  },
)
