import { currentStoreActor } from '@/app/current-store-actor'
import { StoreScreen } from '@/app/store-screen'
import { pesosToRead } from '@/money'
import { appDeps } from '@/server/app-deps'
import { listSales } from '@/server/operations'
import { getText, timeToRead } from '@/text'

export default async function SalesPage() {
  const { sales, more } = await listSales(appDeps(), await currentStoreActor())
  const text = getText().sales
  return (
    <StoreScreen title={text.title} back={{ href: '/', words: text.back }}>
      {sales.length === 0 && <p className="text-ink-soft text-lg">{text.none}</p>}
      <ul className="divide-line/40 divide-y">
        {sales.map((sale) => (
          <li key={sale.id} className="py-3">
            <span className="flex items-baseline justify-between gap-4 text-lg font-semibold tabular-nums">
              <span>{sale.saleNumber}</span>
              <span>{pesosToRead(sale.totalCentavos)}</span>
            </span>
            <span className="text-ink-soft block text-sm wrap-anywhere">
              {text.madeBy(sale.soldBy ?? text.unknownSeller, timeToRead(sale.soldAt))}
            </span>
            {sale.lines.map((line) => (
              <span key={line.id} className="block wrap-anywhere">
                {text.line(line.count, line.productName)}
              </span>
            ))}
            <span className="text-ink-soft block text-sm tabular-nums">
              {text.cash(
                pesosToRead(sale.cashReceivedCentavos),
                pesosToRead(sale.cashReceivedCentavos - sale.totalCentavos),
              )}
            </span>
          </li>
        ))}
      </ul>
      {more && <p className="text-ink-soft mt-4">{text.more(sales.length)}</p>}
    </StoreScreen>
  )
}
