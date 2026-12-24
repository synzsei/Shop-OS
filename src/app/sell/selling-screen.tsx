'use client'

import { ProductLine } from '@/components/product-line'
import { Screen } from '@/components/screen'
import { Signboard } from '@/components/signboard'
import { TextLink } from '@/components/text-link'
import { getText } from '@/text'
import { useCatalogueCopy } from './catalogue-copy'

/** A mini mart's whole catalogue is too long a list for a cheap phone. */
const mostShown = 100

/** What is for sale comes from the copy on the Device, never straight from the server (ADR-0002). */
export function SellingScreen({ deviceId, prefix }: { deviceId: string; prefix: string }) {
  const text = getText().sellingScreen
  const { copy, upToDate } = useCatalogueCopy(deviceId)
  return (
    <Screen sign={<Signboard>{copy?.storeName ?? '\u00a0'}</Signboard>}>
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <h1 className="text-2xl font-bold">{text.title}</h1>
        <p className="text-ink-soft">{text.device(prefix)}</p>
      </div>
      <div role="status">
        {copy === null && <p className="text-ink-soft text-lg">{upToDate ? text.copying : text.notCopied}</p>}
        {copy && !upToDate && <p className="border-wrong mb-2 border-l-4 pl-3">{text.old}</p>}
        {copy?.products.length === 0 && <p className="text-ink-soft text-lg">{text.none}</p>}
      </div>
      {copy && (
        <ul className="divide-line/40 divide-y">
          {copy.products.slice(0, mostShown).map((product) => (
            <li key={product.id}>
              <ProductLine product={product} />
            </li>
          ))}
        </ul>
      )}
      {copy && copy.products.length > mostShown && (
        <p className="text-ink-soft mt-4">{text.more(mostShown, copy.products.length)}</p>
      )}
      <div className="mt-10">
        <TextLink href="/sign-in">{text.toOwner}</TextLink>
      </div>
    </Screen>
  )
}
