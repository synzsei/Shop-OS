import { appDeps } from '@/server/app-deps'
import { handleAuthRequest } from '@/server/auth'

export const POST = (request: Request) => handleAuthRequest(appDeps().auth, request)
