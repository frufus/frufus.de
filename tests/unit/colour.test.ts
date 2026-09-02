import { describe, expect, it } from 'vitest'

import { contrast, luminance, oklchToSrgb, parseOklch } from '../../src/colour.mjs'

/*
 * The parser has to read two spellings of the same colour, and the difference is
 * not cosmetic: the stylesheet on disk says `oklch(0.606 0.02 214)` while
 * getComputedStyle hands back `oklch(60.6% .02 214)`. A parser that accepts only
 * the first passes every test run against the file and switches the background
 * off in the browser — which is what it did.
 */
describe('parseOklch', () => {
  it('reads the authored form', () => {
    expect(parseOklch('oklch(0.606 0.02 214)')).toEqual({ l: 0.606, c: 0.02, h: 214 })
  })

  it('reads the form a browser gives back', () => {
    const computed = parseOklch('oklch(60.6% .02 214)')

    expect(computed.l).toBeCloseTo(0.606, 6)
    expect(computed.c).toBeCloseTo(0.02, 6)
    expect(computed.h).toBe(214)
  })

  it('agrees with itself across the two spellings', () => {
    const authored = oklchToSrgb(parseOklch('oklch(0.228 0.018 214)'))
    const computed = oklchToSrgb(parseOklch('oklch(22.8% .018 214)'))

    for (const [index, channel] of authored.entries()) {
      expect(channel).toBeCloseTo(computed[index], 10)
    }
  })

  it('takes chroma as a percentage of 0.4, per CSS Color 4', () => {
    expect(parseOklch('oklch(50% 25% 214)').c).toBeCloseTo(0.1, 6)
  })

  it('accepts a hue in degrees and an alpha it does not need', () => {
    expect(parseOklch('oklch(0.5 0.1 214deg)').h).toBe(214)
    expect(parseOklch('oklch(0.5 0.1 214 / 0.5)')).toEqual({ l: 0.5, c: 0.1, h: 214 })
  })

  it('accepts a leading dot and a missing one', () => {
    expect(parseOklch('oklch(.5 .1 214)').l).toBe(0.5)
    expect(parseOklch('oklch(1 0 214)').l).toBe(1)
  })

  it('refuses anything that is not an oklch colour', () => {
    for (const value of ['#026465', 'rgb(1 2 3)', 'oklch(0.5 0.1)', '', 'oklch()']) {
      expect(() => parseOklch(value), `accepted ${value}`).toThrow()
    }
  })
})

describe('the conversion is anchored, not merely self-consistent', () => {
  it('puts white and black where they belong', () => {
    expect(luminance(oklchToSrgb(parseOklch('oklch(1 0 0)')))).toBeCloseTo(1, 3)
    expect(luminance(oklchToSrgb(parseOklch('oklch(0 0 0)')))).toBeCloseTo(0, 3)
  })

  it('gives black on white the ratio WCAG says it has', () => {
    const white = oklchToSrgb(parseOklch('oklch(1 0 0)'))
    const black = oklchToSrgb(parseOklch('oklch(0 0 0)'))

    expect(contrast(white, black)).toBeCloseTo(21, 1)
  })
})
