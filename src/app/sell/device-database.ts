import Dexie, { type Table } from 'dexie'
import type { Catalogue, Entry, LeftOff } from '@/server/operations'

/** There is only ever one of some records, and it is kept under this key. */
export const onlyOne = 'current'

/** Something this Device recorded that the server has not yet confirmed. */
export type Waiting = { place: number; entry: Entry }

/** How many wrong PINs in a row this Device has seen for a person, in one round of tries at one PIN. */
export type PinTries = { personId: string; pinId: string; round: number; wrong: number }

/** What is kept on the Device. It is named after the Device, so registering again never shows an earlier Store's. */
export class DeviceDatabase extends Dexie {
  /** The whole catalogue is one record, so that it is replaced all at once or not at all. */
  declare catalogue: Table<Catalogue, typeof onlyOne>
  /** How far this Device's own Sales have got. */
  declare leftOff: Table<LeftOff, typeof onlyOne>
  /** Set by `markInTouch`. */
  declare inTouch: Table<{ at: number }, typeof onlyOne>
  /** Kept here, so that opening the app again gives nobody more tries. */
  declare pinTries: Table<PinTries, string>
  /** The outgoing queue, in the order things were recorded. */
  declare queue: Table<Waiting, number, Omit<Waiting, 'place'>>

  constructor(readonly deviceId: string) {
    // Strict, so that a Sale said to be recorded is really on the disk, even if the battery dies the next moment.
    super(`shop-os-${deviceId}`, { chromeTransactionDurability: 'strict' })
    this.version(1).stores({ catalogue: '' })
    this.version(2).stores({ leftOff: '', queue: '++place' })
    this.version(3).stores({ inTouch: '' })
    this.version(4).stores({ pinTries: 'personId', queue: '++place, entry.kind' })
  }

  /**
   * Starts the days offline again from now, by this Device's clock. That is for when the server has just answered for
   * everything in the queue, or has just been reached with nothing in it. Only hearing from the server is not enough, or
   * Sales that never get through would stay hidden (ADR-0002). One the server could not read has been answered for.
   */
  async markInTouch(): Promise<void> {
    await this.inTouch.put({ at: Date.now() }, onlyOne)
  }

  /**
   * Stops this Device recording anything more, so that the browser can become another one. Returns false, and changes
   * nothing, while something is waiting: only this Device can send it. If the browser stays this Device after all, it
   * gets back what it needs with its next copy of the catalogue.
   */
  async stopRecording(): Promise<boolean> {
    return this.transaction('rw', this.catalogue, this.leftOff, this.queue, async () => {
      if ((await this.queue.count()) > 0) return false
      await this.leftOff.clear()
      await this.catalogue.clear()
      return true
    })
  }
}
