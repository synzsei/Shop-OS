'use server'

import { revalidatePath } from 'next/cache'
import { notFound, redirect } from 'next/navigation'
import { currentStoreActor } from '@/app/current-store-actor'
import { appDeps } from '@/server/app-deps'
import {
  addCashier,
  type AddCashierError,
  deactivateCashier,
  renameCashier,
  resetCashierPin,
  setOwnPin,
  unlockPin,
} from '@/server/operations'

/** What was wrong, with the name as it was typed so that the form can keep it. */
export type StaffFormState = 'saved' | { error: AddCashierError; name: string } | null

type Refusal = AddCashierError | 'no-such-person' | 'not-the-owner'

const typedIn = (form: FormData, field: 'name' | 'pin') => String(form.get(field) ?? '')

function stateAfter(changed: { ok: true } | { ok: false; error: Refusal }, form: FormData): StaffFormState {
  if (changed.ok) {
    revalidatePath('/staff', 'layout')
    return 'saved'
  }
  if (changed.error === 'no-such-person') notFound()
  // What only an Owner may do is only shown to one.
  if (changed.error === 'not-the-owner') throw new Error(changed.error)
  return { error: changed.error, name: typedIn(form, 'name') }
}

export async function addCashierAction(_previous: StaffFormState, form: FormData): Promise<StaffFormState> {
  const input = { name: typedIn(form, 'name'), pin: typedIn(form, 'pin') }
  const state = stateAfter(await addCashier(appDeps(), await currentStoreActor(), input), form)
  if (state === 'saved') redirect('/staff')
  return state
}

export async function renameCashierAction(
  personId: string,
  _previous: StaffFormState,
  form: FormData,
): Promise<StaffFormState> {
  const input = { personId, name: typedIn(form, 'name') }
  return stateAfter(await renameCashier(appDeps(), await currentStoreActor(), input), form)
}

export async function resetCashierPinAction(
  personId: string,
  _previous: StaffFormState,
  form: FormData,
): Promise<StaffFormState> {
  const input = { personId, pin: typedIn(form, 'pin') }
  return stateAfter(await resetCashierPin(appDeps(), await currentStoreActor(), input), form)
}

export async function setOwnPinAction(_previous: StaffFormState, form: FormData): Promise<StaffFormState> {
  const input = { name: typedIn(form, 'name'), pin: typedIn(form, 'pin') }
  return stateAfter(await setOwnPin(appDeps(), await currentStoreActor(), input), form)
}

export async function unlockPinAction(personId: string, form: FormData): Promise<void> {
  stateAfter(await unlockPin(appDeps(), await currentStoreActor(), { personId }), form)
}

export async function deactivateCashierAction(personId: string, form: FormData): Promise<void> {
  stateAfter(await deactivateCashier(appDeps(), await currentStoreActor(), { personId }), form)
  redirect('/staff')
}
