import { describe, expect, it } from 'vitest'

import de from '@/i18n/de'
import en from '@/i18n/en'
import { readStoredLanguage, resolveLanguage } from '@/i18n/resolveLanguage'

type Catalogue = Record<string, unknown>

function paths(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) return [prefix]
  return Object.entries(value as Catalogue).flatMap(([key, child]) =>
    paths(child, prefix ? `${prefix}.${key}` : key),
  )
}

function valueAt(catalogue: unknown, path: string): unknown {
  return path
    .split('.')
    .reduce<unknown>((node, key) => (node as Catalogue | undefined)?.[key], catalogue)
}

describe('the two catalogues are peers', () => {
  it('has exactly the same keys on both sides', () => {
    const german = paths(de).sort()
    const english = paths(en).sort()

    expect(german.filter((key) => !english.includes(key))).toEqual([])
    expect(english.filter((key) => !german.includes(key))).toEqual([])
  })

  it('has a non-empty string behind every key', () => {
    for (const catalogue of [de, en]) {
      for (const path of paths(catalogue)) {
        const value = valueAt(catalogue, path)
        expect(typeof value, `${path} is not a string`).toBe('string')
        expect((value as string).trim(), `${path} is empty`).not.toBe('')
      }
    }
  })

  it('says something different in each language where it should', () => {
    // Proper nouns are shared; the sentence is the thing that is written twice.
    expect(de.person.sentence).not.toBe(en.person.sentence)
    expect(de.appearance.toDark).not.toBe(en.appearance.toDark)
  })
})

describe('resolveLanguage', () => {
  it('honours a stored choice over any preference', () => {
    expect(resolveLanguage('de', ['en-US'])).toBe('de')
    expect(resolveLanguage('en', ['de-DE'])).toBe('en')
  })

  it('falls through to the preference when nothing is stored', () => {
    expect(resolveLanguage(null, ['de-DE', 'en'])).toBe('de')
    expect(resolveLanguage(null, ['de'])).toBe('de')
    expect(resolveLanguage(null, ['fr-FR', 'de-AT'])).toBe('de')
  })

  it('follows the order of the preferences', () => {
    expect(resolveLanguage(null, ['en-US', 'de-DE'])).toBe('en')
    expect(resolveLanguage(null, ['fr-FR', 'en', 'de'])).toBe('en')
    expect(resolveLanguage(null, ['fr-FR', 'de', 'en'])).toBe('de')
  })

  it('lands on English for any preference that is not German', () => {
    expect(resolveLanguage(null, ['en-GB'])).toBe('en')
    expect(resolveLanguage(null, ['fr-FR', 'es'])).toBe('en')
    expect(resolveLanguage(null, [])).toBe('en')
    expect(resolveLanguage(null)).toBe('en')
  })

  it('treats a corrupt stored value as absent', () => {
    expect(resolveLanguage('klingon', ['de-DE'])).toBe('de')
    expect(resolveLanguage(42, ['de-DE'])).toBe('de')
    expect(resolveLanguage({}, ['en'])).toBe('en')
  })

  it('does not match a language that merely contains "de"', () => {
    expect(resolveLanguage(null, ['sv-SE'])).toBe('en')
    expect(resolveLanguage(null, ['nl-BE'])).toBe('en')
  })
})

describe('readStoredLanguage', () => {
  it('returns null when storage throws', () => {
    const hostile = {
      getItem() {
        throw new Error('storage is disabled')
      },
    } as unknown as Storage

    expect(readStoredLanguage(hostile)).toBeNull()
  })

  it('returns null when there is no storage at all', () => {
    expect(readStoredLanguage(undefined)).toBeNull()
  })
})
