import { eq } from 'drizzle-orm'
import { priceChange, product, sellingUnit } from '@/db/schema'
import { isId } from './is-id'
import { type ProductInput, type ProductInputError, parseProductInput } from './product-input'
import { storeOperation } from './store-operation'

export type EditProductResult = { ok: true } | { ok: false; error: ProductInputError | 'no-such-product' }

type EditProductInput = ProductInput & {
  productId: string
  /** The price on screen when the person began. Sending it back unchanged is not a decision about the price. */
  shownPriceCentavos: number
}

/** Replaces a Product's details. A new price goes into the history, with the one it replaced. */
export const editProduct = storeOperation(
  async ({ tx, actor, now }, { productId, shownPriceCentavos, ...input }: EditProductInput): Promise<EditProductResult> => {
    if (!isId(productId)) return { ok: false, error: 'no-such-product' }
    const read = parseProductInput(input)
    if (!read.ok) return read
    const { priceCentavos, ...details } = read.details

    // A Product has one Selling Unit for now. Holding its row makes a second edit wait, and then see this one's price.
    const [unit] = await tx
      .select({ id: sellingUnit.id, priceCentavos: sellingUnit.priceCentavos })
      .from(sellingUnit)
      .where(eq(sellingUnit.productId, productId))
      .for('update')
    if (!unit) return { ok: false, error: 'no-such-product' }

    await tx.update(product).set(details).where(eq(product.id, productId))
    if (priceCentavos === shownPriceCentavos || priceCentavos === unit.priceCentavos) return { ok: true }

    await tx.update(sellingUnit).set({ priceCentavos }).where(eq(sellingUnit.id, unit.id))
    await tx.insert(priceChange).values({
      storeId: actor.storeId,
      sellingUnitId: unit.id,
      oldPriceCentavos: unit.priceCentavos,
      newPriceCentavos: priceCentavos,
      changedBy: actor.userId,
      changedAt: now,
    })
    return { ok: true }
  },
)
