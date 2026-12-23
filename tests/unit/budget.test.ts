import { describe, expect, it } from 'vitest'

import {
  chooseLevel,
  createGovernor,
  effortOf,
  expectedCost,
  isOverBudget,
  LEVELS,
  PACES,
  pictureSize,
} from '@/background/budget'

const screen = { width: 1920, height: 1080, devicePixelRatio: 1 }
const last = PACES.length - 1

describe('the levels', () => {
  it('get finer, never coarser, as they go up', () => {
    for (let i = 1; i < LEVELS.length; i++) {
      for (const key of ['flow', 'around', 'along', 'layers', 'specks'] as const) {
        expect(LEVELS[i][key]).toBeGreaterThan(LEVELS[i - 1][key])
      }
      expect(LEVELS[i].pixelRatio).toBeGreaterThanOrEqual(LEVELS[i - 1].pixelRatio)
    }
  })

  it('cap the device pixel ratio', () => {
    expect(pictureSize(0, 400, 800, 3)).toEqual([400, 800])
    expect(pictureSize(4, 400, 800, 3)).toEqual([800, 1600])
    expect(pictureSize(4, 400, 800, 1)).toEqual([400, 800])
  })
})

describe('chooseLevel', () => {
  it('gives a fast device the finest level at the finest pace', () => {
    expect(chooseLevel({ water: 0.1, ink: 0.1, ...screen })).toEqual({
      level: 4,
      pace: 0,
    })
  })

  it('gives a slow device the coarsest one, at a modest pace', () => {
    expect(chooseLevel({ water: 50, ink: 50, ...screen })).toEqual({ level: 0, pace: 4 })
  })

  it('never gets finer as the device gets slower', () => {
    const levels = [0.1, 0.5, 1, 2, 4, 8, 16, 32].map(
      (ms) => chooseLevel({ water: ms, ink: ms, ...screen }).level,
    )
    expect(levels).toEqual([...levels].sort((a, b) => b - a))
    expect(new Set(levels).size).toBeGreaterThan(2)
  })

  it('starts a level that only just fits below the finest pace', () => {
    const timing = { water: 0, ink: 1, ...screen }
    const perMs = expectedCost(4, timing)
    expect(chooseLevel({ ...timing, ink: 20 / perMs })).toEqual({ level: 4, pace: 2 })
    expect(chooseLevel({ ...timing, ink: 10 / perMs })).toEqual({ level: 4, pace: 0 })
  })
})

describe('effortOf', () => {
  it('never asks for less than the stored layers', () => {
    LEVELS.forEach((_, level) =>
      PACES.forEach((_, pace) =>
        expect(effortOf(level, pace).between).toBeGreaterThanOrEqual(1),
      ),
    )
  })

  it('takes layers away on the last rungs only', () => {
    expect(effortOf(4, 6).between).toBe(LEVELS[4].between)
    expect(effortOf(4, last).between).toBeLessThan(LEVELS[4].between)
  })
})

describe('the governor', () => {
  /** Feeds pictures that each took `ms`, for a number of seconds. */
  function drive(governor: ReturnType<typeof createGovernor>) {
    let now = 0
    return (ms: number, seconds: number) => {
      let verdict = 'go on'
      for (const end = now + seconds; now < end;) {
        now += ms / 1000
        verdict = governor.observe(now, ms)
        if (verdict === 'give up') break
      }
      return verdict
    }
  }

  it('leaves the pace alone while the device keeps up', () => {
    const governor = createGovernor({ level: 4, pace: 0 })
    drive(governor)(16, 60)
    expect(governor.pace).toBe(0)
  })

  it('ignores a single slow picture', () => {
    const governor = createGovernor({ level: 4, pace: 0 })
    const run = drive(governor)
    run(16, 2)
    run(400, 0.3)
    run(16, 2)
    expect(governor.pace).toBe(0)
  })

  it('steps down under sustained load and wins the pace back after a calm while', () => {
    const governor = createGovernor({ level: 4, pace: 0 })
    const run = drive(governor)
    run(30, 2)
    const under = governor.pace
    expect(under).toBeGreaterThan(0)

    run(16, 60)
    expect(governor.pace).toBe(0)
  })

  it('never climbs above the pace it started at', () => {
    const governor = createGovernor({ level: 3, pace: 2 })
    drive(governor)(8, 60)
    expect(governor.pace).toBe(2)
  })

  it('waits longer after a rung it could not hold', () => {
    /* Fine at rung 1, too slow at rung 0: every climb fails. */
    const governor = createGovernor({ level: 4, pace: 0 })
    let now = 0
    const climbs: number[] = []
    let before = governor.pace
    while (now < 200) {
      const ms = governor.pace === 0 ? 30 : 16
      now += ms / 1000
      governor.observe(now, ms)
      if (governor.pace < before) climbs.push(now)
      before = governor.pace
    }
    const waits = climbs.slice(1).map((at, i) => at - climbs[i])
    expect(waits.length).toBeGreaterThan(2)
    for (let i = 1; i < waits.length; i++) expect(waits[i]).toBeGreaterThan(waits[i - 1])
  })

  it('asks for a coarser level off the last rung, and keeps asking until it is there', () => {
    const governor = createGovernor({ level: 2, pace: 4 })
    const run = drive(governor)
    expect(run(200, 60)).toBe('coarser level')
    expect(governor.level).toBe(2)
    expect(run(16, 5)).toBe('coarser level')

    governor.stepDown(65)
    expect(governor.level).toBe(1)
    expect(governor.pace).toBe(4)
    expect(run(16, 1)).toBe('go on')
  })

  it('gives up on a slideshow at the coarsest level', () => {
    const governor = createGovernor({ level: 0, pace: 4 })
    expect(drive(governor)(200, 120)).toBe('give up')
    expect(governor.pace).toBe(last)
  })

  it('leaves a merely-unsmooth background alone', () => {
    /* 22 pictures a second at the last rung: not smooth, still doing its job. */
    const governor = createGovernor({ level: 0, pace: last })
    expect(drive(governor)(45, 120)).toBe('go on')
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
    expect(isOverBudget([...run(10, 89), 800])).toBe(false)
  })

  it('ignores a slow run that has already recovered', () => {
    expect(isOverBudget([...run(500, 90), ...run(10, 90)])).toBe(false)
  })
})
