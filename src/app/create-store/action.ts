'use server'

import { redirect } from 'next/navigation'
import { appDeps, currentLogin } from '@/server/app-deps'
import { createStore, type CreateStoreError } from '@/server/operations'

export type CreateStoreState = Exclude<CreateStoreError, 'already-has-store'> | null

export async function createStoreAction(_previous: CreateStoreState, form: FormData): Promise<CreateStoreState> {
  const login = await currentLogin()
  if (!login) redirect('/sign-in')

  const created = await createStore(appDeps(), login, { name: String(form.get('name') ?? '') })
  // Someone who already has a Store, perhaps from a second tap, wants to be in it.
  if (created.ok || created.error === 'already-has-store') redirect('/')
  return created.error
}
