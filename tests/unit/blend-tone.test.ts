import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

import { describe, expect, it } from 'vitest'

import { oklchToSrgb, parseOklch } from '../../src/colour.mjs'

/*
 * Under difference blending a source renders as |water - source| per channel. A
 * grey source turns the water's blue into its complement: warm text on dark
 * water, a brown fringe wherever a glyph met ink. The blend sources carry a
 * counter-tint for that, and this is the assertion that keeps it honest: on the
 * water of either appearance, every blended text lands within a hair of
 * neutral, measured as the red-minus-blue difference in sRGB.
 */

const NEUTRAL_WITHIN = 0.012

const require = createRequire(import.meta.url)
const tokens = readFileSync(require.resolve('@frufus/design-system/tokens.css'), 'utf8')
const site = readFileSync('src/style.css', 'utf8')

function canvasIn(block: RegExp): number[] {
  const body = block.exec(tokens)![1]
  const value = /--fds-canvas\s*:\s*([^;]+);/.exec(body)![1]
  return oklchToSrgb(parseOklch(value.trim()))
}

const waters = {
  light: canvasIn(/:root\s*\{([^}]*)\}/),
  dark: canvasIn(/:root\[data-theme='dark'\]\s*\{([^}]*)\}/),
}

const sources = Object.fromEntries(
  [...site.matchAll(/(--site-blend-[\w-]+)\s*:\s*(oklch\([^)]*\))\s*;/g)].map(([, name, value]) => [
    name,
    oklchToSrgb(parseOklch(value)).map((channel) => Math.min(1, Math.max(0, channel))),
  ]),
)

describe('blended text is neutral on water', () => {
  it('finds the four blend sources', () => {
    expect(Object.keys(sources).sort()).toEqual([
      '--site-blend-label',
      '--site-blend-name',
      '--site-blend-rule',
      '--site-blend-sentence',
    ])
  })

  for (const [appearance, water] of Object.entries(waters)) {
    for (const [name, source] of Object.entries(sources)) {
      it(`${appearance}: ${name}`, () => {
        const seen = water.map((channel, i) => Math.abs(channel - source[i]))
        expect(Math.abs(seen[0] - seen[2])).toBeLessThanOrEqual(NEUTRAL_WITHIN)
      })
    }
  }
})
