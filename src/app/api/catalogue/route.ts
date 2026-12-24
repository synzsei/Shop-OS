import type { NextRequest } from 'next/server'
import { answerDevice } from '@/app/device-request'
import { fetchCatalogue } from '@/server/operations'

/** Sends the Device what it sells. */
export const GET = (request: NextRequest) =>
  answerDevice(request, (deps, device) =>
    fetchCatalogue(deps, device, { have: request.nextUrl.searchParams.get('have') }),
  )
