import { describe, expect, it } from 'vitest'

import {
  advance,
  LEAVING,
  markAt,
  newClock,
  SIZE,
  stillMark,
  type MarkClock,
  type Tone,
} from '@/mark/drop'

/** Runs the clock in the steps the page uses. */
function run(clock: MarkClock, seconds: number, away = false): MarkClock {
  for (let i = 0; i < Math.round(seconds / 0.125); i++)
    clock = advance(clock, 0.125, away)
  return clock
}

const inked = (tones: Tone[]) => tones.filter((tone) => tone > 0).length
const isOpen = (tones: Tone[]) => tones[9 * SIZE + 3] === 0 && tones[8 * SIZE + 3] === 0

describe('a visit', () => {
  it('begins with a drop falling in from above, eyes shut', () => {
    const early = markAt(run(newClock(), 0.25))

    expect(inked(early.slice(0, SIZE * 4))).toBeGreaterThan(0)
    expect(inked(early.slice(SIZE * 10))).toBe(0)
  })

  it('has open eyes soon after', () => {
    expect(isOpen(markAt(run(newClock(), 2)))).toBe(true)
  })

  it('never leaves the tab empty', () => {
    let clock = newClock()
    for (let i = 0; i < 8 * 40; i++) {
      expect(inked(markAt(clock)), `at ${clock.time} s`).toBeGreaterThan(3)
      clock = advance(clock, 0.125, false)
    }
  })

  it('hands over to the next drop without a jump', () => {
    const before = markAt({ ...newClock(), sinceDrop: 13.999, time: 14 })
    const after = markAt({ ...newClock(), sinceDrop: 14.001, time: 14 })
    /* The new drop comes in at the top edge. Below it a pixel may fade by one tone in
       those two milliseconds, but nothing may appear, vanish or leap. */
    for (let i = SIZE * 3; i < before.length; i++) {
      expect(Math.abs(after[i] - before[i]), `pixel ${i}`).toBeLessThanOrEqual(1)
    }
  })

  it('returns the same picture for the same moment', () => {
    const clock = run(newClock(), 11)
    expect(markAt(clock)).toEqual(markAt(clock))
  })
})

describe('leaving the tab', () => {
  const present = run(newClock(), 3)

  it('dissolves the drop and leaves veils', () => {
    const left = markAt(run(present, LEAVING + 1, true))

    expect(inked(left)).toBeGreaterThan(3)
    expect(inked(left)).toBeLessThan(inked(stillMark()))
  })

  it('pulls the same drop together after a short absence', () => {
    const back = run(run(present, 2, true), 2)

    expect(back.gone).toBe(0)
    expect(back.sinceDrop).toBeCloseTo(5)
  })

  it('lets a new one fall after a long absence', () => {
    const back = advance(run(present, 60, true), 0.125, false)

    expect(back.sinceDrop).toBe(0)
    expect(back.remains).toBe(1)
  })

  it('catches up when the browser has slowed the timer', () => {
    /* Hidden tabs get one tick a second, later one a minute. */
    expect(advance(present, 60, true).gone).toBe(1)
  })

  it('does not skip the fall when a tick comes late', () => {
    expect(advance(newClock(), 30, false).sinceDrop).toBeLessThanOrEqual(0.25)
  })
})
