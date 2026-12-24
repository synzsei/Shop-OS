import Form from 'next/form'
import Link from 'next/link'
import { currentStoreActor } from '@/app/current-store-actor'
import { Button, ButtonLink } from '@/components/button'
import { Field } from '@/components/form'
import { TextLink } from '@/components/text-link'
import { pesosToRead } from '@/money'
import { appDeps } from '@/server/app-deps'
import { findProducts } from '@/server/operations'
import { getText } from '@/text'
import { ProductScreen } from './product-screen'

export default async function ProductsPage({ searchParams }: PageProps<'/products'>) {
  const params = await searchParams
  const search = typeof params.search === 'string' ? params.search.trim() : ''
  const hidden = params.hidden !== undefined

  const { products, more } = await findProducts(appDeps(), await currentStoreActor(), { search, hidden })
  const text = getText().products
  const emptyMessage = hidden
    ? search ? text.noneHiddenFound : text.noneHidden
    : search ? text.noneFound : text.none
  return (
    <ProductScreen title={hidden ? text.hiddenTitle : text.title} back={{ href: '/', words: text.back }}>
      {!hidden && (
        <ButtonLink look="main" href="/products/new">
          {text.add}
        </ButtonLink>
      )}
      <Form action="/products" className="mt-6 flex items-end gap-3">
        {hidden && <input type="hidden" name="hidden" value="yes" />}
        <div className="grow">
          {/* The key makes the box follow the list when a link changes the search. */}
          <Field
            key={search}
            label={text.search}
            name="search"
            type="search"
            autoComplete="off"
            defaultValue={search}
          />
        </div>
        <Button look="quiet" type="submit">
          {text.searchSubmit}
        </Button>
      </Form>
      {products.length === 0 && <p className="text-ink-soft mt-6 text-lg">{emptyMessage}</p>}
      <ul className="divide-line/40 mt-4 divide-y">
        {products.map((product) => (
          <li key={product.id}>
            <Link href={`/products/${product.id}`} className="flex items-baseline justify-between gap-4 py-3">
              <span className="wrap-anywhere">
                <span className="text-lg font-semibold">{product.name}</span>
                {product.category && <span className="text-ink-soft block text-sm">{product.category}</span>}
              </span>
              <span className="text-right text-lg tabular-nums">
                {product.sellingUnits.map((unit) => (
                  <span key={unit.id} className="block">
                    {pesosToRead(unit.priceCentavos)}
                  </span>
                ))}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {more && <p className="text-ink-soft mt-4">{text.more}</p>}
      <div className="mt-8">
        <TextLink href={hidden ? '/products' : '/products?hidden=yes'}>{hidden ? text.toSold : text.toHidden}</TextLink>
      </div>
    </ProductScreen>
  )
}
