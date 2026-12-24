/**
 * Has a browser come from an internet address of its own. Signing in is limited to a few tries for each address, and
 * tests that shared one would use up each other's.
 */
export const at = (address: string) => ({ extraHTTPHeaders: { 'x-forwarded-for': address } })
