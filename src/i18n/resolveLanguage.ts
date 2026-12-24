import { localStore } from '@/storage'

export const LANGUAGES = ['de', 'en'] as const
export type Language = (typeof LANGUAGES)[number]

export const STORAGE_KEY = 'frufus.language'

export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && (LANGUAGES as readonly string[]).includes(value)
}

/**
 * Which language to start in.
 *
 * A stored choice wins. Otherwise the browser's list decides, in its order: the
 * first of our languages in it is the one the visitor would rather read. English is
 * where any other list lands, because it is the wider audience.
 *
 * Both inputs are treated as untrusted: storage can hold anything, and
 * `navigator.languages` is absent in some environments.
 */
export function resolveLanguage(
  stored: unknown,
  preferred: readonly string[] = [],
): Language {
  if (isLanguage(stored)) return stored

  for (const tag of preferred) {
    if (typeof tag !== 'string') continue
    const language = tag.toLowerCase().split('-')[0]
    if (isLanguage(language)) return language
  }

  return 'en'
}

/** Reads the stored choice, tolerating a storage that throws or is disabled. */
export function readStoredLanguage(storage: Storage | undefined = localStore()): unknown {
  try {
    return storage?.getItem(STORAGE_KEY) ?? null
  } catch {
    return null
  }
}

export function writeStoredLanguage(
  language: Language,
  storage: Storage | undefined = localStore(),
): void {
  try {
    storage?.setItem(STORAGE_KEY, language)
  } catch {
    /* A visitor who blocks storage still gets the switch, just not the memory. */
  }
}
