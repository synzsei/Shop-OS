import { and, ilike, isNotNull, isNull, sql } from 'drizzle-orm'
import { product } from '@/db/schema'
import { storeOperation } from './store-operation'

/** A mini mart's whole catalogue is too long a page for a cheap phone. */
const mostShown = 100

/** Products whose name has every word searched for, in any order. Hidden ones are only found by asking for them. */
export const findProducts = storeOperation(
  async ({ tx }, { search, hidden }: { search: string; hidden: boolean }) => {
    const words = search.split(/\s+/).filter(Boolean)
    const found = await tx.query.product.findMany({
      columns: { id: true, name: true, category: true },
      with: { sellingUnits: { columns: { id: true, size: true, priceCentavos: true } } },
      where: and(
        hidden ? isNotNull(product.hiddenAt) : isNull(product.hiddenAt),
        ...words.map((word) => ilike(product.name, `%${word.replace(/[\\%_]/g, '\\$&')}%`)),
      ),
      orderBy: [sql`lower(${product.name})`, product.id],
      limit: mostShown + 1,
    })
    return { products: found.slice(0, mostShown), more: found.length > mostShown }
  },
)
