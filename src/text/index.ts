import { en, type Text } from './en'

export type { Text }

const languages = { en } satisfies Record<string, Text>

export type Language = keyof typeof languages

export const defaultLanguage: Language = 'en'

/** Screens ask for their words here and pass them down, so that adding a language changes only this folder. */
export function getText(language: Language = defaultLanguage): Text {
  return languages[language]
}
