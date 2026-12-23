import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import { contrast, maximumInkDensity, oklchToSrgb, parseOklch } from '../../src/colour.mjs'
import { maximumInkEverywhere, measureStill } from '../../tools/measure-reading-ground.mjs'

/*
 * The blended state owes no contrast floor by decision (design.md §1). The still
 * state — no WebGL, or reduced motion — owes both of them, because there the
 * background does not move and a bad spot is permanent rather than passing.
 *
 * These assertions run against the design system's shipped token values through
 * the same module the measurement tool uses, so the tool and the test cannot
 * disagree about what the numbers are.
 */

const still = measureStill()

describe('every colour the unblended page uses clears its floor on water', () => {
  for (const [appearance, result] of Object.entries(still)) {
    for (const role of result.onWater) {
      it(`${appearance}: ${role.token} reaches ${role.floor}:1`, () => {
        expect(role.ratio).toBeGreaterThanOrEqual(role.floor)
      })
    }
  }
})

describe('the still ground carries a measured ink ceiling', () => {
  it('names a ceiling for both appearances', () => {
    for (const [appearance, result] of Object.entries(still)) {
      expect(result.maximumInk, `${appearance} has no ceiling`).not.toBeNull()
      expect(result.maximumInk).toBeGreaterThan(0)
    }
  })

  for (const appearance of ['light', 'dark'] as const) {
    it(`the committed ${appearance} token is at or below that appearance's ceiling`, () => {
      const css = readFileSync('src/style.css', 'utf8')
      const declared = new RegExp(`--site-still-ink-${appearance}:\\s*([\\d.]+)\\s*;`).exec(css)

      expect(declared, `--site-still-ink-${appearance} is not declared in src/style.css`).not.toBeNull()

      const ceiling = still[appearance].maximumInk
      expect(ceiling).not.toBeNull()
      expect(Number(declared![1])).toBeLessThanOrEqual(ceiling!)
    })
  }

  it('the lower of the two is still a ceiling for both', () => {
    expect(maximumInkEverywhere(still)).toBe(Math.min(still.light.maximumInk!, still.dark.maximumInk!))
  })
})

describe('the measurement would notice a colour that is not a text colour', () => {
  it('rejects --fds-ink-subtle as text in the light appearance', () => {
    /* Same value as --fds-border-strong: it carries the 3:1 floor, not 4.5:1.
       The first artboards used it for the small labels; this is the assertion
       that would have caught that. */
    const light = /:root\s*\{([^}]*)\}/.exec(
      readFileSync('node_modules/@frufus/design-system/src/tokens.css', 'utf8'),
    )!

    const values: Record<string, string> = {}
    for (const [, key, value] of light[1].matchAll(/(--fds-[\w-]+)\s*:\s*([^;]+);/g)) {
      values[key] = value.trim()
    }

    const srgb = (token: string) => oklchToSrgb(parseOklch(values[token]))
    const ratio = contrast(srgb('--fds-ink-subtle'), srgb('--fds-canvas'))

    expect(ratio).toBeLessThan(4.5)
    expect(ratio).toBeGreaterThanOrEqual(3)
  })
})

describe('maximumInkDensity', () => {
  it('reports null when even blank water fails the floor', () => {
    const white = [1, 1, 1]
    const result = maximumInkDensity({
      water: white,
      ink: [0, 0, 0],
      roles: [{ colour: white, floor: 4.5 }],
    })

    expect(result).toBeNull()
  })

  it('reports a full allowance when the ink itself cannot break the floor', () => {
    const result = maximumInkDensity({
      water: [1, 1, 1],
      ink: [1, 1, 1],
      roles: [{ colour: [0, 0, 0], floor: 4.5 }],
    })

    expect(result).toBe(1)
  })
})
