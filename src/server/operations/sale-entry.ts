import { mostCentavos } from '@/money'
import { isId } from './is-id'

/** A Sale as its Device recorded it. Devices keep these until they are sent, so an old shape can still arrive. */
export type SaleEntry = {
  kind: 'sale'
  id: string
  /** The 123 in A-000123. */
  number: number
  /** By the Device's clock, as an ISO 8601 time. */
  soldAt: string
  /** The Shift it was made in. The first Sale to arrive from a Shift brings the Shift with it. */
  shift: { id: string; openedAt: string }
  lines: { sellingUnitId: string; count: number; priceCentavos: number }[]
  cashReceivedCentavos: number
}

/** The largest whole number that the database's columns hold. */
export const mostWhole = 2_147_483_647

type Loose<Shape> = { [Key in keyof Shape]?: unknown } | null | undefined

const isWhole = (value: unknown, least: number, most: number) =>
  Number.isInteger(value) && Number(value) >= least && Number(value) <= most

/** A clock that has lost its time starts again from 1970, so no time is earlier. */
const isTime = (value: unknown) => typeof value === 'string' && /^\d{4}-/.test(value) && Date.parse(value) >= 0

const isIdText = (value: unknown) => typeof value === 'string' && isId(value)

function isLine(value: unknown) {
  const line = value as Loose<SaleEntry['lines'][number]>
  return (
    isIdText(line?.sellingUnitId) && isWhole(line?.count, 1, mostWhole) && isWhole(line?.priceCentavos, 0, mostCentavos)
  )
}

/**
 * Reads what claims to be a Sale. This only turns away what no Device of ours would make. A Sale that is merely
 * doubtful is recorded (ADR-0002).
 */
export function parseSaleEntry(sent: unknown): SaleEntry | null {
  const entry = sent as Loose<SaleEntry>
  const shift = entry?.shift as Loose<SaleEntry['shift']>
  const readable =
    entry?.kind === 'sale' &&
    isIdText(entry.id) &&
    isWhole(entry.number, 1, mostWhole) &&
    isTime(entry.soldAt) &&
    isIdText(shift?.id) &&
    isTime(shift?.openedAt) &&
    Array.isArray(entry.lines) &&
    entry.lines.length > 0 &&
    entry.lines.every(isLine) &&
    isWhole(entry.cashReceivedCentavos, 0, mostCentavos)
  return readable ? (entry as SaleEntry) : null
}
