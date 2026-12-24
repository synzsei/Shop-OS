import { type NextRequest, NextResponse } from 'next/server'
import { answerDevice } from '@/app/device-request'
import { recordEntries } from '@/server/operations'

/** Records what the Device sends from its queue. */
export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as { entries?: unknown } | null
  const entries = body?.entries
  if (!Array.isArray(entries)) return new NextResponse(null, { status: 400 })
  return answerDevice(request, async (deps, device) => ({ results: await recordEntries(deps, device, { entries }) }))
}
