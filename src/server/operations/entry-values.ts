import { isId } from './is-id'

/** Checks on the values in what a Device sends. */

/** The largest whole number that the database's columns hold. */
export const mostWhole = 2_147_483_647

export type Loose<Shape> = { [Key in keyof Shape]?: unknown } | null | undefined

export const isWhole = (value: unknown, least: number, most: number) =>
  Number.isInteger(value) && Number(value) >= least && Number(value) <= most

/** A clock that has lost its time starts again from 1970, so no time is earlier. */
export const isTime = (value: unknown) => typeof value === 'string' && /^\d{4}-/.test(value) && Date.parse(value) >= 0

export const isIdText = (value: unknown) => typeof value === 'string' && isId(value)
