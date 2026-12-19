import { localStore } from '@/storage'

export const APPEARANCES = ['light', 'dark'] as const
export type Appearance = (typeof APPEARANCES)[number]

export const STORAGE_KEY = 'frufus.appearance'

export function isAppearance(value: unknown): value is Appearance {
  return typeof value === 'string' && (APPEARANCES as readonly string[]).includes(value)
}

/**
 * Which appearance to start in.
 *
 * A stored choice wins in both directions — choosing light on a system that
 * prefers dark is a choice, not a mistake. Anything else in storage is treated
 * as absent rather than repaired, because a value we did not write is a value
 * we do not understand.
 */
export function resolveAppearance(stored: unknown, systemPrefersDark: boolean): Appearance {
  if (isAppearance(stored)) return stored
  return systemPrefersDark ? 'dark' : 'light'
}

export function readStoredAppearance(
  storage: Storage | undefined = localStore(),
): unknown {
  try {
    return storage?.getItem(STORAGE_KEY) ?? null
  } catch {
    return null
  }
}

export function writeStoredAppearance(
  appearance: Appearance,
  storage: Storage | undefined = localStore(),
): void {
  try {
    storage?.setItem(STORAGE_KEY, appearance)
  } catch {
    /* Same as language: the switch still works, it just stops remembering. */
  }
}
