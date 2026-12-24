import { startAfreshAt } from '@/components/start-afresh'

/** A request that hangs would otherwise hold up every later one. */
const longestWait = 30_000

/** Asks the server something as this Device. Returns null when there is no good answer, such as without internet. */
export async function askServer<Answer>(
  deviceId: string,
  path: '/api/catalogue' | '/api/entries',
  { query, send }: { query?: Record<string, string>; send?: unknown } = {},
): Promise<Answer | null> {
  try {
    const response = await fetch(`${path}?${new URLSearchParams({ ...query, device: deviceId })}`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(longestWait),
      ...(send !== undefined && {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(send),
      }),
    })
    // This browser has become another Device since the page was opened.
    if (response.status === 409) startAfreshAt('/sell')
    return response.ok ? ((await response.json()) as Answer) : null
  } catch {
    return null
  }
}
