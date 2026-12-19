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
 * A choice made on this page wins in both directions: pausing on a system that
 * allows motion is a choice, and so is starting it on one that asks for less —
 * the system setting is a default for every site, the switch is an answer about
 * this one. Without a stored choice the system decides, and reduced motion means
 * no frames at all. A value we did not write is treated as absent.
 */
export function resolveMotion(stored: unknown, systemPrefersReduced: boolean): Motion {
  if (isMotion(stored)) return stored
  return systemPrefersReduced ? 'off' : 'on'
}

export function readStoredMotion(storage: Storage | undefined = localStore()): unknown {
  try {
    return storage?.getItem(STORAGE_KEY) ?? null
  } catch {
    return null
  }
}

export function writeStoredMotion(
  motion: Motion,
  storage: Storage | undefined = localStore(),
): void {
  try {
    storage?.setItem(STORAGE_KEY, motion)
  } catch {
    /* The switch still works for this visit; it just stops remembering. */
  }
}
