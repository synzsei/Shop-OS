import type { ComponentProps } from 'react'

const looks = {
  main: 'bg-board hover:bg-board-edge h-13 w-full text-lg text-white',
  quiet: 'border-board text-board h-12 border-2 bg-white',
}

export function Button({ look, ...button }: { look: keyof typeof looks } & Omit<ComponentProps<'button'>, 'className'>) {
  return (
    <button type="button" {...button} className={`rounded-md px-5 font-semibold disabled:opacity-60 ${looks[look]}`} />
  )
}
