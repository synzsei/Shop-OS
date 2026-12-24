const longestName = 100

export type NameError = 'name-missing' | 'name-too-long'

/** Reads the name a person typed for something of theirs, such as a Store or a Product. */
export function parseName(typed: string): { ok: true; name: string } | { ok: false; error: NameError } {
  const name = typed.trim()
  if (!name) return { ok: false, error: 'name-missing' }
  if (name.length > longestName) return { ok: false, error: 'name-too-long' }
  return { ok: true, name }
}
