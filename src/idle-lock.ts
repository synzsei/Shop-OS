/** On a Device, owner screens lock once nobody has touched them for this long (ADR-0003). */
export const longestIdleMinutes = 5

export const longestIdle = longestIdleMinutes * 60 * 1000

/** When a login on a Device ends, unless somebody does something first. */
export const locksAfter = (lastActive: Date) => new Date(lastActive.getTime() + longestIdle)
