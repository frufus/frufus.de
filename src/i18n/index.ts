import { createI18n } from 'vue-i18n'

import de from './de'
import en from './en'
import {
  readStoredLanguage,
  resolveLanguage,
  writeStoredLanguage,
  type Language,
} from './resolveLanguage'

const preferred =
  typeof navigator === 'undefined' ? [] : (navigator.languages ?? [navigator.language])

export const i18n = createI18n({
  legacy: false,
  locale: resolveLanguage(readStoredLanguage(), preferred),
  /*
   * Neither language is a fallback for the other. A missing key must surface as
   * a missing key, not quietly render the other language to a reader who cannot
   * read it — and the catalogue test makes the state unreachable anyway.
   */
  fallbackLocale: false,
  messages: { de, en },
})

export function activeLanguage(): Language {
  return i18n.global.locale.value
}

export function setLanguage(language: Language): void {
  i18n.global.locale.value = language
  writeStoredLanguage(language)
  if (typeof document !== 'undefined') document.documentElement.lang = language
}

export function toggleLanguage(): void {
  setLanguage(activeLanguage() === 'de' ? 'en' : 'de')
}
