import { inStore, type Tx } from '@/db/client'
import type { Deps } from '../deps'
import type { StoreActor } from '../login'

type StoreContext = { tx: Tx; actor: StoreActor; now: Date }

/**
 * Wraps the work of an operation that belongs to a Store, so that it always runs in a transaction with the
 * actor's Store set.
 */
export function storeOperation<Input extends unknown[], Result>(
  work: (context: StoreContext, ...input: Input) => Promise<Result>,
) {
  return ({ db, now }: Deps, actor: StoreActor, ...input: Input): Promise<Result> =>
    inStore(db, actor.storeId, (tx) => work({ tx, actor, now: now() }, ...input))
}
