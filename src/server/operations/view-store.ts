import { branch, store } from '@/db/schema'
import { storeOperation } from './store-operation'

export const viewStore = storeOperation(async ({ tx }) => {
  const [current] = await tx
    .select({ name: store.name, createdAt: store.createdAt, offlineLimitDays: store.offlineLimitDays })
    .from(store)
  if (!current) throw new Error('The current Store does not exist')
  const branches = await tx.select({ id: branch.id }).from(branch)
  return { ...current, branches }
})
