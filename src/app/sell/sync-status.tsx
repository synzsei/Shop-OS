'use client'

import type { Text } from '@/text'
import { timeToRead } from '@/text'
import type { HowMuchWaiting } from './outgoing-queue'

/** Always on the selling screen, so that whoever is selling knows whether their work is safe. */
export function SyncStatus({ text, waiting, connected, maySellOffline, halted, warnOf }: {
  text: Text['syncStatus']
  /** What is in the outgoing queue, or undefined for the moment before that is known. */
  waiting: HowMuchWaiting | undefined
  connected: boolean
  maySellOffline: boolean
  /** Whether this Device may not sell just now. */
  halted: boolean
  /** When new Sales will stop, if that is soon. */
  warnOf: Date | null
}) {
  const isSafe = waiting?.all === 0

  function words({ sales, all }: HowMuchWaiting) {
    if (all === 0) return text.synced
    return sales === 0 ? text.othersWaiting : text.waiting(sales)
  }

  return (
    <div role="status" className="border-line/40 border-b bg-white">
      <div className="mx-auto max-w-md px-5 py-2.5">
        <p className="flex items-center gap-2.5 font-semibold tabular-nums">
          <span
            aria-hidden
            className={`border-board size-3 shrink-0 rounded-full border-2 ${isSafe ? 'bg-board' : 'bg-lettering'}`}
          />
          {waiting ? words(waiting) : '\u00a0'}
        </p>
        {!connected && (
          <p className="text-ink-soft text-sm">
            {text.notConnected}
            {!halted && ` ${text.keepSelling}`}
          </p>
        )}
        {connected && !maySellOffline && <p className="text-ink-soft text-sm">{text.onlineOnly}</p>}
        {warnOf && <p className="text-wrong mt-1 font-semibold">{text.stopsAt(timeToRead(warnOf))}</p>}
      </div>
    </div>
  )
}
