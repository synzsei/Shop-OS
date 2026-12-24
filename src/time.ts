const moment = new Intl.DateTimeFormat('en-PH', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Manila',
})

/** A moment as a clock in the shop would show it, wherever the server is. */
export function timeToRead(time: Date): string {
  return moment.format(time)
}
