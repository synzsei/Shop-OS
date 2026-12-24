import { notFound } from 'next/navigation'
import { currentStoreActor } from '@/app/current-store-actor'
import { Button } from '@/components/button'
import { pesosToRead, pesosToType } from '@/money'
import { appDeps } from '@/server/app-deps'
import { viewProduct } from '@/server/operations'
import { getText, timeToRead } from '@/text'
import { editProductAction, setProductHiddenAction } from '../actions'
import { ProductForm } from '../product-form'
import { ProductScreen } from '../product-screen'

export default async function ProductPage({ params }: PageProps<'/products/[productId]'>) {
  const { productId } = await params
  const product = await viewProduct(appDeps(), await currentStoreActor(), { productId })
  // A Product has one Selling Unit for now, and its price is the one edited here.
  const [unit] = product?.sellingUnits ?? []
  if (!product || !unit) notFound()

  const text = getText()
  const saved = {
    name: product.name,
    category: product.category ?? '',
    cost: product.costCentavos === null ? '' : pesosToType(product.costCentavos),
    price: pesosToType(unit.priceCentavos),
  }
  return (
    <ProductScreen title={product.name} back={{ href: '/products', words: text.product.back }}>
      <ProductForm
        text={text.productForm}
        action={editProductAction.bind(null, product.id, unit.priceCentavos)}
        saved={saved}
      />

      <form action={setProductHiddenAction.bind(null, product.id, !product.hidden)} className="mt-10 space-y-3">
        <p className="text-ink-soft">{product.hidden ? text.product.showNote : text.product.hideNote}</p>
        <Button look="quiet" type="submit">
          {product.hidden ? text.product.show : text.product.hide}
        </Button>
      </form>

      <h2 className="mt-10 text-xl font-bold">{text.priceChanges.title}</h2>
      {product.priceChanges.length === 0 && <p className="text-ink-soft mt-2">{text.priceChanges.none}</p>}
      <ul className="divide-line/40 mt-2 divide-y">
        {product.priceChanges.map((change) => (
          <li key={change.id} className="py-3 wrap-anywhere">
            <span className="block font-semibold tabular-nums">
              {text.priceChanges.change(pesosToRead(change.oldPriceCentavos), pesosToRead(change.newPriceCentavos))}
            </span>
            <span className="text-ink-soft text-sm">
              {text.priceChanges.by(change.changedBy, timeToRead(change.changedAt))}
            </span>
          </li>
        ))}
      </ul>
    </ProductScreen>
  )
}
