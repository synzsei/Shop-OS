import { useState } from 'react'
import type { DevicePerson } from '@/server/operations'

/**
 * Who is selling. Someone alone in their Store is not asked for a PIN. Anyone else gives it each time the app is opened,
 * and again if they are given a new one. Nobody is known, and nobody is asked, while the Device's copy is from before
 * there were people in it.
 */
export function useSeller(people: DevicePerson[] | undefined) {
  const [given, setGiven] = useState<{ personId: string; pinHash: string | null }>()
  const alone = people?.length === 1 ? people[0] : undefined
  const switched = people?.find(({ id, pinHash }) => id === given?.personId && pinHash === given.pinHash)
  const seller = alone ?? switched
  return {
    seller,
    isAlone: alone !== undefined,
    mustAsk: people !== undefined && !seller,
    hasGivenPin: ({ id, pinHash }: DevicePerson) => setGiven({ personId: id, pinHash }),
  }
}
