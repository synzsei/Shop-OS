import type { ReactNode } from 'react'

/** The layout every screen shares: a signboard, and one column under it. */
export function Screen({ sign, children }: { sign: ReactNode; children: ReactNode }) {
  return (
    <>
      {sign}
      <main className="mx-auto max-w-md px-5 py-8">{children}</main>
    </>
  )
}
