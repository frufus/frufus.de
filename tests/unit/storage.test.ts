import { afterEach, describe, expect, it } from 'vitest'

import { readStoredAppearance, writeStoredAppearance } from '@/appearance/resolveAppearance'
import { readStoredLanguage, writeStoredLanguage } from '@/i18n/resolveLanguage'
import { readStoredMotion, writeStoredMotion } from '@/motion/resolveMotion'
import { localStore } from '@/storage'

/*
 * A browser that blocks site data throws on the property access itself, before
 * any getItem. Every store's defaults must survive that, or the page never
 * mounts.
 */
const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')

function refuseStorage() {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      throw new DOMException('The operation is insecure.', 'SecurityError')
    },
  })
}

afterEach(() => {
  if (original) Object.defineProperty(globalThis, 'localStorage', original)
  else Reflect.deleteProperty(globalThis, 'localStorage')
})

describe('when reading localStorage itself throws', () => {
  it('the store is absent', () => {
    refuseStorage()
    expect(localStore()).toBeUndefined()
  })

  it('every reader answers null and every writer stays quiet', () => {
    refuseStorage()

    expect(readStoredAppearance()).toBeNull()
    expect(readStoredLanguage()).toBeNull()
    expect(readStoredMotion()).toBeNull()

    expect(() => writeStoredAppearance('dark')).not.toThrow()
    expect(() => writeStoredLanguage('en')).not.toThrow()
    expect(() => writeStoredMotion('off')).not.toThrow()
  })
})
