import { desc } from 'drizzle-orm'
import { sale, saleLine } from '@/db/schema'
import { saleNumberToRead } from '@/sale-number'
import { nameToOwner, withLogin } from './person'
import { storeOperation } from './store-operation'

/** A busy week of Sales is too long a page for a cheap phone. */
const mostShown = 100

/** The Store's latest Sales, by when they were made and not when they arrived. */
export const listSales = storeOperation(async ({ tx }) => {
  const found = await tx.query.sale.findMany({
    columns: {
      id: true,
      number: true,
      branchId: true,
      soldAt: true,
      arrivedAt: true,
      totalCentavos: true,
      cashReceivedCentavos: true,
    },
    with: {
      device: { columns: { prefix: true } },
      seller: { columns: { name: true }, with: { login: withLogin.login } },
      shift: { columns: { id: true, openedAt: true } },
      lines: {
        columns: { id: true, quantity: true, amountCentavos: true },
        with: { sellingUnit: { columns: { size: true }, with: { product: { columns: { name: true } } } } },
        orderBy: saleLine.place,
      },
    },
    orderBy: [desc(sale.soldAt), desc(sale.number), sale.id],
    limit: mostShown + 1,
  })
  const sales = found.slice(0, mostShown).map(({ number, device, seller, lines, ...details }) => ({
    ...details,
    saleNumber: saleNumberToRead(device.prefix, number),
    soldBy: seller && nameToOwner(seller),
    lines: lines.map(({ id, quantity, amountCentavos, sellingUnit: { size, product } }) => ({
      id,
      productName: product.name,
      count: quantity / size,
      amountCentavos,
    })),
  }))
  return { sales, more: found.length > mostShown }
})
