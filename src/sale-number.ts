/** A Sale Number as people see it, such as A-000123. */
export function saleNumberToRead(devicePrefix: string, number: number): string {
  return `${devicePrefix}-${String(number).padStart(6, '0')}`
}
