/** IDs arrive in web addresses, where anyone can type anything. Postgres fails on a comparison with a malformed one. */
export function isId(text: string) {
  return /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(text)
}
