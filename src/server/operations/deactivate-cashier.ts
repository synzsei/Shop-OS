import { changeCashier } from './person'
import { ownerOperation } from './store-operation'

/** Stops a Cashier selling. Devices that are offline hear of it when they are next online. */
export const deactivateCashier = ownerOperation(({ tx, now }, { personId }: { personId: string }) =>
  changeCashier(tx, personId, { deactivatedAt: now }),
)
