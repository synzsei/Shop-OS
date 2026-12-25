import type { ReactNode } from 'react'
import { currentLogin } from '@/server/app-deps'
import { WhileInUse } from './while-in-use'

/** Goes around every owner screen. On a Device it takes the screen away once nobody is using it (ADR-0003). */
export async function LockedWhenIdle({ children }: { children: ReactNode }) {
  const login = await currentLogin()
  return login?.locksWhenIdle ? <WhileInUse>{children}</WhileInUse> : children
}
