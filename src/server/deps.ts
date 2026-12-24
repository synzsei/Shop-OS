import type { Db } from '@/db/client'
import type { Auth } from './auth'

/** What every operation needs from outside. Tests supply their own, including the time. */
export type Deps = {
  db: Db
  auth: Auth
  now: () => Date
}
