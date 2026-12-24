'use client'

import type { Text } from '@/text'
import { timeToRead } from '@/text'

/** Always on the selling screen, so that whoever is selling knows whether their work is safe. */
export function SyncStatus({ text, waiting, connected, maySellOffline, stopped, warnOf }: {
  text: Text['syncStatus']
  /** How many entries are in the outgoing queue, or undefined for the moment before that is known. */
  waiting: number | undefined
  connected: boolean
  maySellOffline: boolean
  /** Whether this Device has been offline for too long to sell. */
  stopped: boolean
  /** When new Sales will stop, if that is soon. */
  warnOf: Date | null
}) {
  const isSafe = waiting === 0
  return (
    <div role="status" className="border-line/40 border-b bg-white">
      <div className="mx-auto max-w-md px-5 py-2.5">
        <p className="flex items-center gap-2.5 font-semibold tabular-nums">
          <span
            aria-hidden
            className={`border-board size-3 shrink-0 rounded-full border-2 ${isSafe ? 'bg-board' : 'bg-lettering'}`}
          />
          {waiting === undefined ? '\u00a0' : isSafe ? text.synced : text.waiting(waiting)}
        </p>
        {!connected && (
          <p className="text-ink-soft text-sm">
            {maySellOffline && !stopped ? text.offline : text.offlineNoSelling}
          </p>
        )}
        {connected && !maySellOffline && <p className="text-ink-soft text-sm">{text.onlineOnly}</p>}
        {warnOf && <p className="text-wrong mt-1 font-semibold">{text.stopsAt(timeToRead(warnOf))}</p>}
      </div>
    </div>
  )
}
