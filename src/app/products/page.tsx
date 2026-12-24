import Form from 'next/form'
import Link from 'next/link'
import { currentStoreActor } from '@/app/current-store-actor'
import { StoreScreen } from '@/app/store-screen'
import { Button, ButtonLink } from '@/components/button'
import { Field } from '@/components/form'
import { ProductLine } from '@/components/product-line'
import { TextLink } from '@/components/text-link'
import { appDeps } from '@/server/app-deps'
import { findProducts } from '@/server/operations'
import { getText } from '@/text'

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
    <StoreScreen title={hidden ? text.hiddenTitle : text.title} back={{ href: '/', words: text.back }}>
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
            <Link href={`/products/${product.id}`}>
              <ProductLine product={product} />
            </Link>
          </li>
        ))}
      </ul>
      {more && <p className="text-ink-soft mt-4">{text.more}</p>}
      <div className="mt-8">
        <TextLink href={hidden ? '/products' : '/products?hidden=yes'}>{hidden ? text.toSold : text.toHidden}</TextLink>
      </div>
    </StoreScreen>
  )
}
