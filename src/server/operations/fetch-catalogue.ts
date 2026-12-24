import { createHash } from 'node:crypto'
import { isNull, sql } from 'drizzle-orm'
import { product, sellingUnit, store } from '@/db/schema'
import { deviceOperation } from './store-operation'

/** What a Device sells from. It never has a cost in it, because anyone at the Device could read it (ADR-0005). */
export type Catalogue = {
  /** Changes when anything else here does. */
  version: string
  storeName: string
  products: {
    id: string
    name: string
    category: string | null
    sellingUnits: { id: string; size: number; priceCentavos: number }[]
  }[]
}

export type FetchCatalogueResult = { changed: false } | ({ changed: true } & Catalogue)

/**
 * The whole catalogue that is for sale, unless the version the Device already has is still right. Devices ask often,
 * and many pay for their data.
 */
export const fetchCatalogue = deviceOperation(
  async ({ tx }, { have }: { have: string | null }): Promise<FetchCatalogueResult> => {
    const [current] = await tx.select({ storeName: store.name }).from(store)
    if (!current) throw new Error('The current Store does not exist')
    const products = await tx.query.product.findMany({
      columns: { id: true, name: true, category: true },
      with: {
        sellingUnits: {
          columns: { id: true, size: true, priceCentavos: true },
          orderBy: [sellingUnit.size, sellingUnit.id],
        },
      },
      where: isNull(product.hiddenAt),
      orderBy: [sql`lower(${product.name})`, product.id],
    })

    const content = { ...current, products }
    const version = createHash('sha256').update(JSON.stringify(content)).digest('hex')
    return version === have ? { changed: false } : { changed: true, version, ...content }
  },
)
