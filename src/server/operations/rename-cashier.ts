import { type NameError, parseName } from './name-input'
import { changeCashier, type ChangeCashierResult } from './person'
import { ownerOperation } from './store-operation'

export type RenameCashierResult = ChangeCashierResult | { ok: false; error: NameError }

/** Past Sales show the new name too, because it is still the same person. */
export const renameCashier = ownerOperation(
  async ({ tx }, { personId, name }: { personId: string; name: string }): Promise<RenameCashierResult> => {
    const named = parseName(name)
    return named.ok ? changeCashier(tx, personId, { name: named.name }) : named
  },
)
