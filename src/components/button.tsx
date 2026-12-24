import Link from 'next/link'
import type { ComponentProps } from 'react'

const looks = {
  main: 'bg-board hover:bg-board-edge h-13 w-full text-lg text-white',
  quiet: 'border-board text-board h-12 border-2 bg-white',
}

export type Look = { look: keyof typeof looks }

export function Button({ look, ...button }: Look & Omit<ComponentProps<'button'>, 'className'>) {
  return (
    <button type="button" {...button} className={`rounded-md px-5 font-semibold disabled:opacity-60 ${looks[look]}`} />
  )
}

/** Goes to another screen, but looks like a button because it is what most people come to do. */
export function ButtonLink({ look, ...link }: Look & Omit<ComponentProps<typeof Link>, 'className'>) {
  return <Link {...link} className={`flex items-center justify-center rounded-md px-5 font-semibold ${looks[look]}`} />
}
