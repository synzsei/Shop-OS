import { mostCentavos } from '@/money'
import { isIdText, isTime, isWhole, type Loose, mostWhole } from './entry-values'

/** A Sale as its Device recorded it. Devices keep these until they are sent, so an old shape can still arrive. */
export type SaleEntry = {
  kind: 'sale'
  id: string
  /** The 123 in A-000123. */
  number: number
  /** By the Device's clock, as an ISO 8601 time. */
  soldAt: string
  /** The ID of who made it. Missing only if the Device did not know yet who may sell. */
  soldBy?: string
  /** The Shift it was made in. The first Sale to arrive from a Shift brings the Shift with it. */
  shift: { id: string; openedAt: string }
  lines: { sellingUnitId: string; count: number; priceCentavos: number }[]
  cashReceivedCentavos: number
}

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
    (entry.soldBy === undefined || isIdText(entry.soldBy)) &&
    isIdText(shift?.id) &&
    isTime(shift?.openedAt) &&
    Array.isArray(entry.lines) &&
    entry.lines.length > 0 &&
    entry.lines.every(isLine) &&
    isWhole(entry.cashReceivedCentavos, 0, mostCentavos)
  return readable ? (entry as SaleEntry) : null
}
