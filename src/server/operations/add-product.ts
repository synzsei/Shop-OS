import { randomUUID } from 'node:crypto'
import { product, sellingUnit } from '@/db/schema'
import { type ProductInput, type ProductInputError, parseProductInput } from './product-input'
import { storeOperation } from './store-operation'

export type AddProductResult = { ok: true; productId: string } | { ok: false; error: ProductInputError }

/** Adds a Product with its first Selling Unit, which is one of its smallest unit. */
export const addProduct = storeOperation(async ({ tx, actor, now }, input: ProductInput): Promise<AddProductResult> => {
  const read = parseProductInput(input)
  if (!read.ok) return read
  const { priceCentavos, ...details } = read.details

  const { storeId } = actor
  const productId = randomUUID()
  await tx.insert(product).values({ id: productId, storeId, ...details, createdAt: now })
  await tx.insert(sellingUnit).values({ storeId, productId, size: 1, priceCentavos, createdAt: now })
  return { ok: true, productId }
})
