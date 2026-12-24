'use client'

import { type ComponentProps, type ReactNode, useSyncExternalStore } from 'react'

export function Field({ label, hint, ...input }: { label: string; hint?: string } & ComponentProps<'input'>) {
  const hintId = hint && `${input.name}-hint`
  return (
    <div>
      <label htmlFor={input.name} className="mb-1.5 block font-semibold">
        {label}
      </label>
      <input
        id={input.name}
        aria-describedby={hintId}
        className="border-line h-13 w-full rounded-md border-2 bg-white px-3.5 text-lg"
        {...input}
      />
      {hint && (
        <p id={hintId} className="text-ink-soft mt-1.5 text-sm">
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
    <button
      type="submit"
      disabled={busy || !ready}
      className="bg-board hover:bg-board-edge h-13 w-full rounded-md px-5 text-lg font-semibold text-white disabled:opacity-60"
    >
      {children}
    </button>
  )
}
