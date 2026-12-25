/** The server hashes PINs, and Devices check them against those hashes, so that they work offline (ADR-0003). */

export type Role = 'owner' | 'manager' | 'cashier'

/** After this many wrong tries in a row a PIN is locked. */
export const mostWrongTries = 5

/** What came of trying a PIN. */
export type PinAnswer = 'right' | 'locked' | { triesLeft: number }

/** Who can allow what a Cashier may not do alone, and open the owner screens on a Device. The server asks this too, and does not take a Device's word. */
export const mayApprove = (role: Role) => role !== 'cashier'

/** Someone who can approve things has a longer PIN. */
export const pinLengthOf = (role: Role) => (mayApprove(role) ? 6 : 4)

export const isPinFor = (role: Role, typed: string) => /^\d+$/.test(typed) && typed.length === pinLengthOf(role)

/** A short PIN can be found from any hash in the end, so this is only as slow as a cheap phone can bear. */
const rounds = 100_000
const scheme = 'pbkdf2-sha256'

const toHex = (bytes: Uint8Array) => Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
const fromHex = (hex: string) => Uint8Array.from(hex.match(/../g) ?? [], (byte) => parseInt(byte, 16))

async function derive(pin: string, salt: Uint8Array<ArrayBuffer>, iterations: number) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256)
  return toHex(new Uint8Array(bits))
}

/** The hash carries its own salt and how it was made, so that the way of making it can change later. */
export async function hashPin(pin: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  return [scheme, rounds, toHex(salt), await derive(pin, salt, rounds)].join('$')
}

export async function pinMatches(typed: string, pinHash: string): Promise<boolean> {
  const [madeWith, iterations, salt = '', derived] = pinHash.split('$')
  return madeWith === scheme && (await derive(typed, fromHex(salt), Number(iterations))) === derived
}
