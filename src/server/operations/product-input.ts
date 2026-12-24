import { centavosFrom } from '@/money'

const longestText = 100

/** A Product as a person typed it. */
export type ProductInput = { name: string; category: string; cost: string; price: string }
export type ProductInputError =
  | 'name-missing'
  | 'name-too-long'
  | 'category-too-long'
  | 'cost-unreadable'
  | 'price-missing'
  | 'price-unreadable'

type ProductDetails = { name: string; category: string | null; costCentavos: number | null; priceCentavos: number }

export function parseProductInput(
  input: ProductInput,
): { ok: true; details: ProductDetails } | { ok: false; error: ProductInputError } {
  const name = input.name.trim()
  if (!name) return { ok: false, error: 'name-missing' }
  if (name.length > longestText) return { ok: false, error: 'name-too-long' }

  const category = input.category.trim() || null
  if (category && category.length > longestText) return { ok: false, error: 'category-too-long' }

  const costCentavos = input.cost.trim() ? centavosFrom(input.cost) : null
  if (input.cost.trim() && costCentavos === null) return { ok: false, error: 'cost-unreadable' }

  if (!input.price.trim()) return { ok: false, error: 'price-missing' }
  const priceCentavos = centavosFrom(input.price)
  if (priceCentavos === null) return { ok: false, error: 'price-unreadable' }

  return { ok: true, details: { name, category, costCentavos, priceCentavos } }
}
