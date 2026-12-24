/** Money is whole centavos everywhere but on a screen. No amount passes through a fraction on its way in or out. */

/** Pesos as a person types them, such as 12.5 or ₱1,250.00. At most ₱9,999,999.99. */
const typedPesos = /^₱?\s*(\d+|\d{1,3}(?:,\d{3})+)?(?:\.(\d{1,2}))?$/
/** The largest amount there is, which also fits the database's columns. */
export const mostCentavos = 999_999_999

/** Returns null for anything that is not clearly an amount of money. */
export function centavosFrom(typed: string): number | null {
  const [, pesos, fraction] = typedPesos.exec(typed.trim()) ?? []
  if (!pesos && !fraction) return null
  const centavos = Number((pesos ?? '').replaceAll(',', '') + (fraction ?? '').padEnd(2, '0'))
  return centavos <= mostCentavos ? centavos : null
}

/** An amount ready to be typed over, such as 1250.00. */
export function pesosToType(centavos: number): string {
  const digits = String(centavos).padStart(3, '0')
  return `${digits.slice(0, -2)}.${digits.slice(-2)}`
}

/** An amount to read, such as ₱1,250.00. */
export function pesosToRead(centavos: number): string {
  return `₱${pesosToType(centavos).replace(/\B(?=(\d{3})+\.)/g, ',')}`
}
