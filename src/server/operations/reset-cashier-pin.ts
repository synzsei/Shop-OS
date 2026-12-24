import { isPinFor } from '@/pin'
import { changeCashier, type ChangeCashierResult, withNewPin } from './person'
import { ownerOperation } from './store-operation'

export type ResetCashierPinResult = ChangeCashierResult | { ok: false; error: 'pin-invalid' }

/** Gives a Cashier a new PIN, which is not locked even if the old one was. */
export const resetCashierPin = ownerOperation(
  async ({ tx }, { personId, pin }: { personId: string; pin: string }): Promise<ResetCashierPinResult> =>
    isPinFor('cashier', pin)
      ? changeCashier(tx, personId, await withNewPin(pin))
      : { ok: false, error: 'pin-invalid' },
)
