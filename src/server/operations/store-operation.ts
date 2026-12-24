import { inStore, type Tx } from '@/db/client'
import type { Deps } from '../deps'
import type { DeviceActor } from '../device'
import type { StoreActor } from '../login'

type StoreContext<Actor> = { tx: Tx; actor: Actor; now: Date }

/** What the work of an operation for a Device is given. */
export type DeviceContext = StoreContext<DeviceActor>

function operationFor<Actor extends { storeId: string }>() {
  return <Input extends unknown[], Result>(
    work: (context: StoreContext<Actor>, ...input: Input) => Promise<Result>,
  ) =>
    ({ db, now }: Deps, actor: Actor, ...input: Input): Promise<Result> =>
      inStore(db, actor.storeId, (tx) => work({ tx, actor, now: now() }, ...input))
}

/**
 * Wraps the work of an operation that belongs to a Store, so that it always runs in a transaction with the
 * actor's Store set.
 */
export const storeOperation = operationFor<StoreActor>()

/** The same for counter work, which is all that a registered Device may do. Nothing it returns may have a cost in it. */
export const deviceOperation = operationFor<DeviceActor>()
