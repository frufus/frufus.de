import { describe, expect, it, vi } from 'vitest'

import { LEVELS } from '@/background/budget'
import { readInkColours } from '@/background/inkColours'
import { createTank, layersBetween, layOutGrid, remains } from '@/simulation/tank'

/*
 * What can be said about the tank without a graphics card. That it draws ink is
 * asserted in tests/e2e/background.spec.ts, on a real context.
 */

describe('layOutGrid', () => {
  it('finds room for every slice', () => {
    const { n, tx, w, h } = layOutGrid([2, 1.46, 0.5], 100, 4096)
    const rows = h / n[1]
    expect(w).toBe(tx * n[0])
    expect(tx * rows).toBeGreaterThanOrEqual(n[2])
  })

  it('stays within the largest texture the device allows', () => {
    for (const aspect of [0.4, 1, 1.8, 3.6]) {
      for (const { flow } of LEVELS) {
        const { w, h } = layOutGrid([aspect + 0.24, 1.46, 0.5], flow, 2048)
        expect(Math.max(w, h)).toBeLessThanOrEqual(2048)
      }
    }
  })

  it('refuses a tank that cannot fit', () => {
    expect(() => layOutGrid([2, 1.46, 0.5], 100, 256)).toThrow()
  })
})

describe('remains', () => {
  it('leaves a drop alone for most of its life, then rinses it out for good', () => {
    expect(remains(0)).toBe(1)
    expect(remains(6)).toBe(1)
    expect(remains(9)).toBeLessThan(1)
    expect(remains(9)).toBeGreaterThan(0)
    expect(remains(12)).toBe(0)
    expect(remains(Infinity)).toBe(0)
  })

  it('never lets ink come back', () => {
    for (let age = 0; age < 12; age += 0.1) {
      expect(remains(age + 0.1)).toBeLessThanOrEqual(remains(age))
    }
  })
})

describe('layersBetween', () => {
  it('gives a young drop the most and settles at what the level asks for', () => {
    const effort = { turns: 1, between: 4, rich: 3 }
    expect(layersBetween(0.5, effort)).toBe(12)
    expect(layersBetween(10, effort)).toBe(4)
  })

  it('is always a whole number of at least one', () => {
    for (const rich of [1, 2, 3]) {
      for (let age = 0; age < 12; age += 0.3) {
        const layers = layersBetween(age, { turns: 1, between: 1, rich })
        expect(Number.isInteger(layers)).toBe(true)
        expect(layers).toBeGreaterThanOrEqual(1)
      }
    }
  })
})

describe('createTank', () => {
  it('refuses a context that cannot draw into float textures', () => {
    const gl = { getExtension: () => null } as unknown as WebGL2RenderingContext
    expect(() => createTank(gl, 1, LEVELS[0])).toThrow()
  })
})

describe('readInkColours', () => {
  const styles = (values: Record<string, string>) =>
    vi.spyOn(window, 'getComputedStyle').mockReturnValue({
      getPropertyValue: (name: string) => values[name] ?? '',
    } as unknown as CSSStyleDeclaration)

  it('reads water, thin and core from the tokens, encoded for the screen', () => {
    const spy = styles({
      '--fds-canvas': 'oklch(100% 0 0)',
      '--fds-ink-subtle': 'oklch(59.99% 0 0)',
      '--fds-ink': 'oklch(0 0 0)',
    })
    const colours = readInkColours(document.documentElement)
    spy.mockRestore()

    expect(colours?.water.every((c) => Math.abs(c - 1) < 0.001)).toBe(true)
    /* The same grey as rgb(128 128 128), not its linear value of 0.216. */
    expect(colours?.thin.every((c) => Math.abs(c - 0.502) < 0.002)).toBe(true)
    expect(colours?.core.every((c) => Math.abs(c) < 0.001)).toBe(true)
  })

  it('invents nothing when a token is missing', () => {
    const spy = styles({ '--fds-ink': 'oklch(0 0 0)' })
    expect(readInkColours(document.documentElement)).toBeNull()
    spy.mockRestore()
  })
})
