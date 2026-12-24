'use client'

import { type FormEvent, useState } from 'react'
import { Button } from '@/components/button'
import { Field, FormError, SubmitButton } from '@/components/form'
import { centavosFrom, pesosToRead } from '@/money'
import type { Text } from '@/text'
import { type Cart, type CartLine, mostOfOne, removeLine, setCount, totalOf } from './cart'

type PaymentText = Text['payment']

/** The cart, to be put right and paid for. */
export function Payment({ text, cart, onChange, onBack, onFinish }: {
  text: PaymentText
  cart: Cart
  onChange: (cart: Cart) => void
  onBack: () => void
  onFinish: (cashReceivedCentavos: number) => Promise<void>
}) {
  const [cash, setCash] = useState('')
  const [error, setError] = useState<keyof PaymentText['errors']>()
  const [busy, setBusy] = useState(false)
  const total = totalOf(cart)
  const received = centavosFrom(cash)

  async function finish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (received === null) return setError('cash-unreadable')
    if (received < total) return setError('cash-short')
    setBusy(true)
    try {
      await onFinish(received)
    } catch {
      setError('not-saved')
      setBusy(false)
    }
  }

  return (
    <>
      <Button look="quiet" onClick={onBack}>
        {text.back}
      </Button>
      <h1 className="mt-6 text-2xl font-bold">{text.title}</h1>
      <ul className="divide-line/40 divide-y">
        {cart.map((line, at) => (
          <li key={`${line.sellingUnitId} ${line.priceCentavos}`} className="py-4">
            <Line
              text={text}
              line={line}
              onCount={(count) => onChange(setCount(cart, at, count))}
              onRemove={() => onChange(removeLine(cart, at))}
            />
          </li>
        ))}
      </ul>
      <p className="border-ink border-t-2 py-4 text-right text-2xl font-bold tabular-nums">
        {text.total(pesosToRead(total))}
      </p>
      <form onSubmit={finish} className="space-y-5">
        <Field
          label={text.cash}
          name="cash"
          inputMode="decimal"
          autoComplete="off"
          value={cash}
          onChange={(event) => {
            setCash(event.target.value)
            setError(undefined)
          }}
        />
        <p role="status" className="min-h-8 text-right text-2xl font-bold tabular-nums">
          {received !== null &&
            (received < total ? text.short(pesosToRead(total - received)) : text.change(pesosToRead(received - total)))}
        </p>
        <FormError>{error && text.errors[error]}</FormError>
        <SubmitButton busy={busy}>{text.finish}</SubmitButton>
      </form>
    </>
  )
}

function Line({ text, line, onCount, onRemove }: {
  text: PaymentText
  line: CartLine
  onCount: (count: number) => void
  onRemove: () => void
}) {
  // While a new count is typed the box may be empty for a moment, and the line then keeps the count it had.
  const [typed, setTyped] = useState<string>()

  function type(value: string) {
    setTyped(value)
    if (/^\d{1,4}$/.test(value) && Number(value) > 0) onCount(Number(value))
  }

  return (
    <>
      <div className="flex items-baseline justify-between gap-4">
        <span className="text-lg font-semibold wrap-anywhere">{line.name}</span>
        <span className="text-lg tabular-nums">{pesosToRead(line.count * line.priceCentavos)}</span>
      </div>
      <p className="text-ink-soft text-sm tabular-nums">{text.each(pesosToRead(line.priceCentavos))}</p>
      <div className="mt-2 flex items-center gap-2">
        <Button
          look="quiet"
          aria-label={text.oneLess(line.name)}
          disabled={line.count === 1}
          onClick={() => onCount(line.count - 1)}
        >
          {text.less}
        </Button>
        <input
          aria-label={text.howMany(line.name)}
          inputMode="numeric"
          autoComplete="off"
          className="border-line h-12 w-16 rounded-md border-2 bg-white text-center text-lg tabular-nums"
          value={typed ?? line.count}
          onChange={(event) => type(event.target.value)}
          onFocus={(event) => event.target.select()}
          onBlur={() => setTyped(undefined)}
        />
        <Button
          look="quiet"
          aria-label={text.oneMore(line.name)}
          disabled={line.count === mostOfOne}
          onClick={() => onCount(line.count + 1)}
        >
          {text.more}
        </Button>
        <button
          type="button"
          aria-label={text.remove(line.name)}
          className="text-wrong ml-auto h-12 pl-2 font-semibold underline"
          onClick={onRemove}
        >
          {text.removeShort}
        </button>
      </div>
    </>
  )
}
