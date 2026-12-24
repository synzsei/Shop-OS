/** What a buyer is having, at the price each thing had when it was added. */
export type Cart = CartLine[]
export type CartLine = { sellingUnitId: string; name: string; priceCentavos: number; count: number }

/** Far more than anyone buys, so more is a slip of the finger. */
export const mostOfOne = 9_999

export function addToCart(cart: Cart, added: Omit<CartLine, 'count'>): Cart {
  // If the price has changed since the last one was added, this one gets a line of its own.
  const at = cart.findIndex(
    (line) => line.sellingUnitId === added.sellingUnitId && line.priceCentavos === added.priceCentavos,
  )
  return at === -1 ? [...cart, { ...added, count: 1 }] : setCount(cart, at, (cart[at]?.count ?? 0) + 1)
}

export function setCount(cart: Cart, at: number, count: number): Cart {
  return cart.map((line, index) => (index === at ? { ...line, count: Math.min(Math.max(count, 1), mostOfOne) } : line))
}

export const removeLine = (cart: Cart, at: number): Cart => cart.filter((_, index) => index !== at)

export const countOf = (cart: Cart, sellingUnitId: string) =>
  cart.reduce((sum, line) => (line.sellingUnitId === sellingUnitId ? sum + line.count : sum), 0)

export const totalOf = (cart: Cart) => cart.reduce((sum, line) => sum + line.count * line.priceCentavos, 0)
