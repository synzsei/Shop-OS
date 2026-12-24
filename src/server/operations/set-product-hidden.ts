import { eq } from 'drizzle-orm'
import { product } from '@/db/schema'
import { isId } from './is-id'
import { storeOperation } from './store-operation'

export type SetProductHiddenResult = { ok: true } | { ok: false; error: 'no-such-product' }

/** Takes a Product out of what is sold, or puts it back. Nothing is deleted. */
export const setProductHidden = storeOperation(
  async ({ tx, now }, { productId, hidden }: { productId: string; hidden: boolean }): Promise<SetProductHiddenResult> => {
    if (!isId(productId)) return { ok: false, error: 'no-such-product' }
    const changed = await tx
      .update(product)
      .set({ hiddenAt: hidden ? now : null })
      .where(eq(product.id, productId))
    return changed.rowCount ? { ok: true } : { ok: false, error: 'no-such-product' }
  },
)
