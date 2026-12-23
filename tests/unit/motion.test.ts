import { describe, expect, it } from 'vitest'

import {
  readStoredMotion,
  resolveMotion,
  STORAGE_KEY,
  writeStoredMotion,
} from '@/motion/resolveMotion'

describe('resolveMotion', () => {
  it('remembers a pause across visits', () => {
    expect(resolveMotion('off', false)).toBe('off')
  })

  it('does not let a stored "on" override reduced motion on a later visit', () => {
    expect(resolveMotion('on', true)).toBe('off')
    expect(resolveMotion('on', false)).toBe('on')
  })

  it('lets a choice made during this visit win in both directions', () => {
    expect(resolveMotion(null, true, 'on')).toBe('on')
    expect(resolveMotion('off', false, 'on')).toBe('on')
    expect(resolveMotion(null, false, 'off')).toBe('off')
  })

  it('keeps the visit\'s choice when storage holds nothing or garbage', () => {
    expect(resolveMotion('paused', true, 'on')).toBe('on')
    expect(resolveMotion(null, false, 'off')).toBe('off')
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

  it('round-trips a pause, and starting again forgets it', () => {
    const values = new Map<string, string>()
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => void values.set(key, value),
      removeItem: (key: string) => void values.delete(key),
    } as unknown as Storage

    writeStoredMotion('off', storage)
    expect(resolveMotion(readStoredMotion(storage), false)).toBe('off')

    writeStoredMotion('on', storage)
    expect(readStoredMotion(storage)).toBeNull()
    expect(resolveMotion(readStoredMotion(storage), true)).toBe('off')
  })

  it('does not throw when storage refuses to forget', () => {
    const hostile = {
      removeItem() {
        throw new Error('storage is disabled')
      },
    } as unknown as Storage

    expect(() => writeStoredMotion('on', hostile)).not.toThrow()
  })
})
