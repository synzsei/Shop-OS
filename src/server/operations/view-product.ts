import { desc, eq, sql } from 'drizzle-orm'
import { priceChange, product, sellingUnit, user } from '@/db/schema'
import { isId } from './is-id'
import { storeOperation } from './store-operation'

/** One Product with its Selling Units and price history, or null if this Store has no such Product. */
export const viewProduct = storeOperation(async ({ tx }, { productId }: { productId: string }) => {
  if (!isId(productId)) return null
  const found = await tx.query.product.findFirst({
    columns: { id: true, name: true, category: true, costCentavos: true, hiddenAt: true },
    with: { sellingUnits: { columns: { id: true, size: true, priceCentavos: true } } },
    where: eq(product.id, productId),
  })
  if (!found) return null

  const priceChanges = await tx
    .select({
      id: priceChange.id,
      oldPriceCentavos: priceChange.oldPriceCentavos,
      newPriceCentavos: priceChange.newPriceCentavos,
      // Nobody is asked for a name when they sign up, so the email may be all there is.
      changedBy: sql<string>`coalesce(nullif(${user.name}, ''), ${user.email})`,
      changedAt: priceChange.changedAt,
    })
    .from(priceChange)
    .innerJoin(sellingUnit, eq(sellingUnit.id, priceChange.sellingUnitId))
    .innerJoin(user, eq(user.id, priceChange.changedBy))
    .where(eq(sellingUnit.productId, productId))
    .orderBy(desc(priceChange.changedAt))

  const { hiddenAt, ...details } = found
  return { ...details, hidden: hiddenAt !== null, priceChanges }
})
