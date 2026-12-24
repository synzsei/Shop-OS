import type { ReactNode } from 'react'

/** The painted board over a shop's window. It carries the Store's name wherever the Store is on screen. */
export function Signboard({ children, as: Tag = 'p', faded = false }: {
  children: ReactNode
  as?: 'h1' | 'p'
  faded?: boolean
}) {
  return (
    <div className="bg-board border-board-edge border-b-8 pt-10 pb-7">
      <Tag
        className={`font-sign text-lettering mx-auto max-w-md px-5 text-balance text-[clamp(2.25rem,11vw,3.25rem)] leading-[1.05] wrap-anywhere ${faded ? 'opacity-60' : ''}`}
      >
        {children}
      </Tag>
    </div>
  )
}
