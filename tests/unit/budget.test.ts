import { describe, expect, it } from 'vitest'

import { chooseLevel, isOverBudget, LEVELS, stepDown } from '@/background/budget'

describe('chooseLevel', () => {
  const phone = { width: 390, height: 844 }
  const laptop = { width: 1280, height: 800 }
  const desktop = { width: 2560, height: 1440 }

  it('gives a phone a coarser grid than a desktop', () => {
    expect(chooseLevel(phone)).toBeLessThan(chooseLevel(desktop))
  })

  it('never returns a level that does not exist', () => {
    for (const signals of [phone, laptop, desktop, { width: 1, height: 1 }]) {
      const level = chooseLevel(signals)
      expect(level).toBeGreaterThanOrEqual(0)
      expect(level).toBeLessThan(LEVELS.length)
    }
  })

  it('lets the capability hints pull down, never up', () => {
    const plain = chooseLevel(desktop)

    expect(chooseLevel({ ...desktop, deviceMemory: 2 })).toBeLessThan(plain)
    expect(chooseLevel({ ...desktop, hardwareConcurrency: 2 })).toBeLessThan(plain)
    expect(chooseLevel({ ...desktop, deviceMemory: 64, hardwareConcurrency: 64 })).toBe(plain)
  })

  it('treats an absent hint as no information rather than as strength', () => {
    /* Most browsers do not report deviceMemory at all. Absence is the common
       case, so it must not read the same as a powerful machine. */
    expect(chooseLevel({ ...phone, deviceMemory: undefined })).toBe(chooseLevel(phone))
  })

  it('gets coarser, not finer, as levels go down', () => {
    for (let i = 1; i < LEVELS.length; i++) {
      expect(LEVELS[i].simulation).toBeGreaterThan(LEVELS[i - 1].simulation)
      expect(LEVELS[i].dye).toBeGreaterThan(LEVELS[i - 1].dye)
    }
  })
})

describe('stepDown', () => {
  it('walks down one level at a time', () => {
    expect(stepDown(3)).toBe(2)
    expect(stepDown(1)).toBe(0)
  })

  it('reports that there is nothing coarser left', () => {
    expect(stepDown(0)).toBeNull()
  })
})

describe('isOverBudget', () => {
  const run = (ms: number, count: number) => Array.from({ length: count }, () => ms)

  it('says nothing until it has seen enough frames', () => {
    expect(isOverBudget(run(500, 89))).toBe(false)
  })

  it('reports a sustained run of slow frames', () => {
    expect(isOverBudget(run(500, 90))).toBe(true)
  })

  it('ignores a single slow frame among good ones', () => {
    const samples = [...run(10, 89), 800]
    expect(isOverBudget(samples)).toBe(false)
  })

  it('ignores a slow run that has already recovered', () => {
    const samples = [...run(500, 90), ...run(10, 90)]
    expect(isOverBudget(samples)).toBe(false)
  })

  it('leaves a merely-unsmooth background alone', () => {
    /* 40ms is 25 fps: not smooth, still doing its job. Degrading here would
       punish devices that were fine. */
    expect(isOverBudget(run(40, 120))).toBe(false)
  })

  it('acts on a slideshow', () => {
    expect(isOverBudget(run(120, 120))).toBe(true)
  })
})
