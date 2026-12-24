import { useState } from 'react'
import type { DevicePerson } from '@/server/operations'

/**
 * Who is selling. Someone alone in their Store is not asked for a PIN, unless they would be taking over from somebody who
 * was selling until now. Anyone else gives it each time the app is opened, and again if they are given a new one. Nobody is known, and nobody is asked, while the Device's copy is from before
 * there were people in it.
 */
export function useSeller(people: DevicePerson[] | undefined) {
  const [given, setGiven] = useState<{ personId: string; pinId: string | null }>()
  const only = people?.length === 1 ? people[0] : undefined
  const alone = !given || given.personId === only?.id ? only : undefined
  const switched = people?.find(({ id, pinId }) => id === given?.personId && pinId === given.pinId)
  const seller = alone ?? switched
  return {
    seller,
    isAlone: alone !== undefined,
    mustAsk: people !== undefined && !seller,
    startSelling: ({ id, pinId }: DevicePerson) => setGiven({ personId: id, pinId }),
  }
}
