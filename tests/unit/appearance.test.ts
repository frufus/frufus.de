import { describe, expect, it } from 'vitest'

import { readStoredAppearance, resolveAppearance } from '@/appearance/resolveAppearance'

describe('resolveAppearance', () => {
  it('honours a stored choice in both directions', () => {
    expect(resolveAppearance('light', true)).toBe('light')
    expect(resolveAppearance('dark', false)).toBe('dark')
  })

  it('follows the system when nothing is stored', () => {
    expect(resolveAppearance(null, true)).toBe('dark')
    expect(resolveAppearance(null, false)).toBe('light')
  })

  it('treats a value it did not write as absent', () => {
    expect(resolveAppearance('midnight', true)).toBe('dark')
    expect(resolveAppearance('', false)).toBe('light')
    expect(resolveAppearance(0, true)).toBe('dark')
    expect(resolveAppearance(['dark'], false)).toBe('light')
  })
})

describe('readStoredAppearance', () => {
  it('returns null when storage throws', () => {
    const hostile = {
      getItem() {
        throw new Error('storage is disabled')
      },
    } as unknown as Storage

    expect(readStoredAppearance(hostile)).toBeNull()
  })

  it('returns null when there is no storage at all', () => {
    expect(readStoredAppearance(undefined)).toBeNull()
  })
})
