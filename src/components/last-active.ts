import { longestIdle } from '@/idle-lock'

/** When anyone last used an owner screen on this Device. Every tab shares it, so using one keeps the others open. */
const key = 'shop-os.owner-active-at'

export const markActive = () => localStorage.setItem(key, String(Date.now()))

/** Has every tab with an owner screen lock, because nobody is signed in any more. */
export const forgetActive = () => localStorage.removeItem(key)

/** How long owner screens may still stay open. None at all if nobody has used one since signing out. */
export const idleLeft = () => Number(localStorage.getItem(key)) + longestIdle - Date.now()
