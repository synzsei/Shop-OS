import { getText } from '@/text'
import type { Look } from './button'
import { SignOutButton } from './sign-out-button'

/** Takes an Owner back to selling on a Device. Whoever sells next must not find them still signed in (ADR-0003). */
export function ToSellingButton({ look }: Partial<Look>) {
  const { devices, signOut } = getText()
  return <SignOutButton look={look} text={{ ...signOut, submit: devices.toSell }} />
}
