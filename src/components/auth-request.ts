type AuthPath = '/sign-up/email' | '/sign-in/email' | '/sign-out'

/** Asks the server to sign up, in or out. Returns null when it worked, or a code for what went wrong. */
export async function authRequest(path: AuthPath, body: object = {}): Promise<string | null> {
  try {
    const response = await fetch(`/api/auth${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (response.ok) return null
    if (response.status === 429) return 'TOO_MANY_REQUESTS'
    const { code } = (await response.json()) as { code?: string }
    return code ?? 'UNKNOWN'
  } catch {
    return 'UNKNOWN'
  }
}

/** Loads a page afresh, so that nothing kept in the browser from before signing in or out can be seen after. */
export function startAfreshAt(path: '/' | '/sign-in') {
  window.location.assign(path)
}
