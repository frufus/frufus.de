import { describe, expect, it } from 'vitest'

import {
  COLUMN_MARGIN,
  entryFor,
  HEAD_BELOW_LINE,
  isNameDrop,
  LEAN_TOWARD_COLUMN,
  nextDropDelay,
  placeDrop,
  RIGHT_LIMIT,
  TOP_ENTRY,
} from '../../src/background/dropPlacement'

/* A deterministic sequence, so every branch can be walked on purpose. */
function sequence(...values: number[]) {
  let index = 0
  return () => values[index++ % values.length]
}

/* Every corner of the random space a single placement draws from. */
const CORNERS = [0, 0.25, 0.5, 0.75, 0.999]

describe('placeDrop on a wide screen', () => {
  const width = 1440
  const readingEdge = 480

  it('enters to the right of the column plus its margin, whichever way it steps', () => {
    for (const a of CORNERS) {
      for (const b of CORNERS) {
        for (const c of CORNERS) {
          const { x } = placeDrop({ width, readingEdge, random: sequence(a, b, c) })
          expect(x).toBeGreaterThanOrEqual((readingEdge + COLUMN_MARGIN) / width)
          expect(x).toBeLessThanOrEqual(RIGHT_LIMIT)
        }
      }
    }
  })

  it('keeps the head beside the column while it steps toward it', () => {
    for (const c of CORNERS) {
      const drop = placeDrop({ width, readingEdge, random: sequence(0, 0.999, c) })
      expect(drop.direction).toBe(-1)
      /* The head is injected for at most 0.14 s. */
      const headEnd = drop.x + drop.drift * 0.14
      expect(headEnd).toBeGreaterThanOrEqual((readingEdge + COLUMN_MARGIN) / width - 1e-9)
    }
  })

  it('leans toward the column more often than away from it', () => {
    expect(placeDrop({ width, readingEdge, random: sequence(LEAN_TOWARD_COLUMN - 0.01, 0, 0) }).direction).toBe(-1)
    expect(placeDrop({ width, readingEdge, random: sequence(LEAN_TOWARD_COLUMN, 0, 0) }).direction).toBe(1)
    expect(LEAN_TOWARD_COLUMN).toBeGreaterThan(0.5)
  })

  it('follows the column when the viewport is narrower', () => {
    /* 768 is the first wide width: no free space is left inside the right
       limit, and the head still keeps clear of the column. */
    const { x } = placeDrop({ width: 768, readingEdge: 480, random: sequence(0, 0, 0) })
    expect(x * 768).toBeGreaterThanOrEqual(480 + COLUMN_MARGIN)
  })

  it('still drops when the free space is narrower than the head travels', () => {
    const { x } = placeDrop({ width: 600, readingEdge: 480, random: sequence(0, 0, 0) })
    expect(Number.isFinite(x)).toBe(true)
    expect(x).toBeLessThan(1)
  })

  it('keeps the head clear of the rows on a tablet', () => {
    for (const w of [768, 820, 900]) {
      for (const a of CORNERS) {
        const { x } = placeDrop({ width: w, readingEdge: 480, random: sequence(a, 0, 0) })
        expect(x * w).toBeGreaterThanOrEqual(480 + COLUMN_MARGIN)
      }
    }
  })
})

describe('name drops', () => {
  const name = { left: 64, right: 304 }

  it('are every third drop, starting with the second', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7].filter(isNameDrop)).toEqual([1, 4, 7])
  })

  it('on a wide screen: the thread leaves the top over the name, the head opens beside the column', () => {
    for (const a of CORNERS) {
      for (const b of CORNERS) {
        const drop = placeDrop({ width: 1440, readingEdge: 480, name, index: 1, random: sequence(a, b, 0.5) })
        expect(drop.kind).toBe('name')
        expect(drop.threadX * 1440).toBeGreaterThanOrEqual(name.left)
        expect(drop.threadX * 1440).toBeLessThanOrEqual(name.right)
        expect(drop.x * 1440).toBeGreaterThanOrEqual(480 + COLUMN_MARGIN)
        expect(drop.direction).toBe(1)
      }
    }
  })

  it('a drop beside the column hangs its thread straight above its head', () => {
    const drop = placeDrop({ width: 1440, readingEdge: 480, name, index: 0, random: sequence(0.5, 0.5, 0.5) })
    expect(drop.kind).toBe('beside')
    expect(drop.threadX).toBe(drop.x)
  })

  it('on a phone: not the second drop, so the first seconds stay clear', () => {
    expect(placeDrop({ width: 390, readingEdge: null, name, index: 1 }).kind).toBe('beside')
    expect(placeDrop({ width: 390, readingEdge: null, name, index: 4 }).kind).toBe('name')
  })

  it('without a measured name: an ordinary drop', () => {
    expect(placeDrop({ width: 1440, readingEdge: 480, name: null, index: 1 }).kind).toBe('beside')
  })
})

describe('placeDrop on a phone', () => {
  it('keeps the sketch placement across the whole column', () => {
    const left = placeDrop({ width: 390, readingEdge: null, random: sequence(0, 0, 0) })
    const right = placeDrop({ width: 390, readingEdge: null, random: sequence(0.9, 0, 0.999) })

    expect(left.x).toBeCloseTo(0.12 + 0.08)
    expect(right.x).toBeCloseTo(0.12 + 0.6 * 0.999 - 0.08)
  })
})

describe('nextDropDelay', () => {
  it('sends the second drop within three seconds of the first', () => {
    for (const r of CORNERS) {
      const delay = nextDropDelay(1, () => r)
      expect(delay).toBeGreaterThanOrEqual(2)
      expect(delay).toBeLessThanOrEqual(3)
    }
  })

  it('keeps the sketch interval after that', () => {
    for (const count of [2, 3, 10]) {
      for (const r of CORNERS) {
        const delay = nextDropDelay(count, () => r)
        expect(delay).toBeGreaterThanOrEqual(9)
        expect(delay).toBeLessThanOrEqual(16)
      }
    }
  })

  it('puts two drops on screen inside the first five seconds', () => {
    /* The first falls at 0.4 s (InkBackground); the second at most 3 s later. */
    expect(0.4 + nextDropDelay(1, () => 0.999)).toBeLessThan(5)
  })
})

describe('entryFor', () => {
  it('lets the head enter at the waterline and the thread at the top', () => {
    const entry = entryFor(225, 900)
    expect(entry.head).toBeCloseTo(0.75 - HEAD_BELOW_LINE)
    expect(entry.head).toBeLessThan(0.75)
    expect(entry.thread).toBe(TOP_ENTRY)
  })

  it('falls back to the top edge when the line cannot be used', () => {
    for (const lineY of [null, 0, -10, 900, 1200]) {
      expect(entryFor(lineY, 900)).toEqual({ head: TOP_ENTRY, thread: TOP_ENTRY })
    }
    expect(entryFor(200, 0)).toEqual({ head: TOP_ENTRY, thread: TOP_ENTRY })
  })
})
