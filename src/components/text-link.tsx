import Link from 'next/link'
import type { ComponentProps } from 'react'

export function TextLink(link: Omit<ComponentProps<typeof Link>, 'className'>) {
  return <Link {...link} className="text-board inline-block py-2 font-semibold underline" />
}
