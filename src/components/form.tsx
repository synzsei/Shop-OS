'use client'

import { type ComponentProps, type ReactNode, useSyncExternalStore } from 'react'
import { Button } from './button'

type Labelled = { label: string; hint?: string }

const box = 'border-line h-13 w-full rounded-md border-2 bg-white px-3.5 text-lg'

export function Field({ label, hint, ...input }: Labelled & ComponentProps<'input'>) {
  return (
    <Label label={label} hint={hint} name={input.name}>
      <input id={input.name} aria-describedby={hint && hintId(input.name)} className={box} {...input} />
    </Label>
  )
}

/** A choice from a short list. Its options are the children. */
export function SelectField({ label, hint, ...select }: Labelled & ComponentProps<'select'>) {
  return (
    <Label label={label} hint={hint} name={select.name}>
      <select id={select.name} aria-describedby={hint && hintId(select.name)} className={box} {...select} />
    </Label>
  )
}

const hintId = (name: string | undefined) => `${name}-hint`

function Label({ label, hint, name, children }: Labelled & { name: string | undefined; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={name} className="mb-1.5 block font-semibold">
        {label}
      </label>
      {children}
      {hint && (
        <p id={hintId(name)} className="text-ink-soft mt-1.5 text-sm">
          {hint}
        </p>
      )}
    </div>
  )
}

export function FormError({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="text-wrong font-semibold empty:hidden">
      {children}
    </p>
  )
}

const never = () => () => {}

/** Off until the page can handle a tap, which takes a moment on a slow phone. */
export function SubmitButton({ busy, children }: { busy: boolean; children: ReactNode }) {
  const ready = useSyncExternalStore(never, () => true, () => false)
  return (
    <Button look="main" type="submit" disabled={busy || !ready}>
      {children}
    </Button>
  )
}
