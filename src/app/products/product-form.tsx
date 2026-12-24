'use client'

import { useActionState } from 'react'
import { Field, FormError, SubmitButton } from '@/components/form'
import type { ProductInput } from '@/server/operations'
import type { Text } from '@/text'
import type { ProductFormState } from './actions'

const empty: ProductInput = { name: '', category: '', cost: '', price: '' }

export function ProductForm({ text, action, saved = empty }: {
  text: Text['productForm']
  action: (previous: ProductFormState, form: FormData) => Promise<ProductFormState>
  saved?: ProductInput
}) {
  const [state, send, busy] = useActionState(action, null)
  // React puts a form back to its default values after an action, so what was typed becomes the default.
  const values = state?.typed ?? saved
  return (
    <form action={send} className="space-y-5">
      <Field label={text.name} name="name" autoComplete="off" defaultValue={values.name} />
      <Field
        label={text.category}
        hint={text.categoryHint}
        name="category"
        autoComplete="off"
        defaultValue={values.category}
      />
      <Field
        label={text.price}
        hint={text.priceHint}
        name="price"
        inputMode="decimal"
        autoComplete="off"
        defaultValue={values.price}
      />
      <Field
        label={text.cost}
        hint={text.costHint}
        name="cost"
        inputMode="decimal"
        autoComplete="off"
        defaultValue={values.cost}
      />
      <FormError>{state && text.errors[state.error]}</FormError>
      <SubmitButton busy={busy}>{text.submit}</SubmitButton>
    </form>
  )
}
