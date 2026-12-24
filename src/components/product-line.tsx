import { pesosToRead } from '@/money'

/** One Product in a list, with the price of each of its Selling Units. A note goes beside them. */
export function ProductLine({ product, note }: {
  product: { name: string; category: string | null; sellingUnits: { id: string; priceCentavos: number }[] }
  note?: string
}) {
  return (
    <span className="flex items-baseline justify-between gap-4 py-3">
      <span className="wrap-anywhere">
        <span className="text-lg font-semibold">{product.name}</span>
        {product.category && <span className="text-ink-soft block text-sm">{product.category}</span>}
      </span>
      {note && <span className="text-board ml-auto text-lg font-bold tabular-nums">{note}</span>}
      <span className="text-right text-lg tabular-nums">
        {product.sellingUnits.map((unit) => (
          <span key={unit.id} className="block">
            {pesosToRead(unit.priceCentavos)}
          </span>
        ))}
      </span>
    </span>
  )
}
