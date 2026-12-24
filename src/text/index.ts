import { en, type Text } from './en'

export type { Text }

/** The code of the language in use, for the page's `lang`. */
export const language = 'en'

/** Screens ask for their words here and pass them down, so this is where a language is chosen. */
export function getText(): Text {
  return en
}

const shopClock = new Intl.DateTimeFormat('en-PH', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Manila',
})

/** A moment as a clock in the shop would show it, wherever the server is. */
export function timeToRead(time: Date): string {
  return shopClock.format(time)
}
