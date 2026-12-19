import { describe, expect, it } from 'vitest'

import {
  readStoredMotion,
  resolveMotion,
  STORAGE_KEY,
  writeStoredMotion,
} from '@/motion/resolveMotion'

describe('resolveMotion', () => {
  it('honours a stored choice in both directions', () => {
    expect(resolveMotion('on', true)).toBe('on')
    expect(resolveMotion('off', false)).toBe('off')
  })

  it('follows reduced motion when nothing is stored', () => {
    expect(resolveMotion(null, true)).toBe('off')
    expect(resolveMotion(null, false)).toBe('on')
  })

  it('treats a value it did not write as absent', () => {
    expect(resolveMotion('paused', true)).toBe('off')
    expect(resolveMotion('', false)).toBe('on')
    expect(resolveMotion(1, true)).toBe('off')
    expect(resolveMotion(['on'], true)).toBe('off')
  })
})

describe('stored motion', () => {
  it('uses its own key', () => {
    expect(STORAGE_KEY).toBe('frufus.motion')
  })

  it('reads null when storage throws', () => {
    const hostile = {
      getItem() {
        throw new Error('storage is disabled')
      },
    } as unknown as Storage

    expect(readStoredMotion(hostile)).toBeNull()
  })

  it('reads null when there is no storage at all', () => {
    expect(readStoredMotion(undefined)).toBeNull()
  })

  it('does not throw when storage refuses to write', () => {
    const hostile = {
      setItem() {
        throw new Error('quota exceeded')
      },
    } as unknown as Storage

    expect(() => writeStoredMotion('off', hostile)).not.toThrow()
  })

  it('round-trips what it writes', () => {
    const values = new Map<string, string>()
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => void values.set(key, value),
    } as unknown as Storage

    writeStoredMotion('off', storage)
    expect(resolveMotion(readStoredMotion(storage), false)).toBe('off')
  })
})
