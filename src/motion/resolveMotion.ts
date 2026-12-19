import { localStore } from '@/storage'

export const MOTIONS = ['on', 'off'] as const
export type Motion = (typeof MOTIONS)[number]

export const STORAGE_KEY = 'frufus.motion'

export function isMotion(value: unknown): value is Motion {
  return typeof value === 'string' && (MOTIONS as readonly string[]).includes(value)
}

/**
 * Whether the background may move.
 *
 * The two directions are not kept alike. A pause is remembered: whoever
 * stopped the ink once does not want to stop it again on every visit. Starting
 * it is not: on a system that asks for less motion, the switch starts the ink
 * for this visit only, because a stored "on" would outlive the reason the
 * system setting was turned on — a migraine, a new device — and override it
 * on a later day without anyone deciding that again. Pressing it on a system
 * that allows motion clears a stored pause, and the system decides again.
 *
 * So: a choice made during this visit wins over everything; then a stored
 * pause; then the system. A stored "on" — older versions wrote one — and any
 * value we did not write count as nothing stored.
 */
export function resolveMotion(
  stored: unknown,
  systemPrefersReduced: boolean,
  chosenThisVisit: Motion | null = null,
): Motion {
  if (chosenThisVisit !== null) return chosenThisVisit
  if (stored === 'off') return 'off'
  return systemPrefersReduced ? 'off' : 'on'
}

export function readStoredMotion(storage: Storage | undefined = localStore()): unknown {
  try {
    return storage?.getItem(STORAGE_KEY) ?? null
  } catch {
    return null
  }
}

/** Remembers a pause; for "on", forgets one, since "on" is never stored. */
export function writeStoredMotion(
  motion: Motion,
  storage: Storage | undefined = localStore(),
): void {
  try {
    if (motion === 'off') storage?.setItem(STORAGE_KEY, motion)
    else storage?.removeItem(STORAGE_KEY)
  } catch {
    /* The switch still works for this visit; it just stops remembering. */
  }
}
