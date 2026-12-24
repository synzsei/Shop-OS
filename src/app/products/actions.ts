'use server'

import { revalidatePath } from 'next/cache'
import { notFound, redirect } from 'next/navigation'
import { currentStoreActor } from '@/app/current-store-actor'
import { appDeps } from '@/server/app-deps'
import {
  addProduct,
  editProduct,
  type ProductInput,
  type ProductInputError,
  setProductHidden,
} from '@/server/operations'

/** What was wrong, with what was typed so that the form can keep it. */
export type ProductFormState = { error: ProductInputError; typed: ProductInput } | null

function typedIn(form: FormData): ProductInput {
  const field = (name: keyof ProductInput) => String(form.get(name) ?? '')
  return { name: field('name'), category: field('category'), cost: field('cost'), price: field('price') }
}

function backToProducts(): never {
  revalidatePath('/products', 'layout')
  redirect('/products')
}

export async function addProductAction(_previous: ProductFormState, form: FormData): Promise<ProductFormState> {
  const typed = typedIn(form)
  const added = await addProduct(appDeps(), await currentStoreActor(), typed)
  if (!added.ok) return { error: added.error, typed }
  backToProducts()
}

export async function editProductAction(
  productId: string,
  shownPriceCentavos: number,
  _previous: ProductFormState,
  form: FormData,
): Promise<ProductFormState> {
  const typed = typedIn(form)
  const edited = await editProduct(appDeps(), await currentStoreActor(), { ...typed, productId, shownPriceCentavos })
  if (edited.ok) backToProducts()
  if (edited.error === 'no-such-product') notFound()
  return { error: edited.error, typed }
}

export async function setProductHiddenAction(productId: string, hidden: boolean): Promise<void> {
  const changed = await setProductHidden(appDeps(), await currentStoreActor(), { productId, hidden })
  if (!changed.ok) notFound()
  backToProducts()
}
