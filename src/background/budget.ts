import type { Effort, TankDetail } from '@/simulation/tank'

/*
 * What the simulation may cost on this device.
 *
 * Two things can give. The LEVEL is how fine the water and the ink are; it is
 * chosen once, by timing this device, because changing it means emptying the
 * tank. The PACE is how often and with how many layers the ink is drawn; it
 * moves up and down while the page is open, and the water never notices.
 *
 * Everything here is a pure function or a plain state machine, so it can be
 * tested without a GPU.
 */

export interface Level extends TankDetail {
  /** Layers drawn for each one stored. */
  between: number
  /** Most device pixels per CSS pixel. */
  pixelRatio: number
}

/* A settled drop always renews a third of its layers at a time (tank.ts). */
const shares = 3

/** Coarsest first. */
// prettier-ignore
export const LEVELS: readonly Level[] = [
  { flow: 56, around: 80, along: 72, layers: 24, between: 2, specks: 60_000, shares, keep: 5.5, pixelRatio: 1 },
  { flow: 64, around: 104, along: 90, layers: 28, between: 3, specks: 80_000, shares, keep: 5.5, pixelRatio: 1.5 },
  { flow: 76, around: 128, along: 104, layers: 36, between: 3, specks: 120_000, shares, keep: 5.5, pixelRatio: 1.5 },
  { flow: 88, around: 144, along: 116, layers: 40, between: 4, specks: 150_000, shares, keep: 7.5, pixelRatio: 2 },
  { flow: 100, around: 160, along: 128, layers: 48, between: 5, specks: 200_000, shares, keep: 7.5, pixelRatio: 2 },
]

export interface Pace {
  /** Seconds between two pictures, at least. */
  gap: number
  /** How many drops are drawn afresh in each. */
  turns: number
  /** Layers fewer than the level's `between`. */
  fewer: number
  /** How many times more layers a young drop gets, whose thin parts would show single ones. */
  rich: number
}

/** Finest first. Only the last rungs cost layers. */
export const PACES: readonly Pace[] = [
  { gap: 0.0145, turns: 4, fewer: 0, rich: 3 },
  { gap: 0.0145, turns: 2, fewer: 0, rich: 3 },
  { gap: 0.0145, turns: 1, fewer: 0, rich: 3 },
  { gap: 0.0145, turns: 1, fewer: 0, rich: 2 },
  { gap: 0.0145, turns: 1, fewer: 0, rich: 1 },
  { gap: 0.023, turns: 1, fewer: 0, rich: 1 },
  { gap: 0.032, turns: 1, fewer: 0, rich: 1 },
  { gap: 0.032, turns: 1, fewer: 1, rich: 1 },
  { gap: 0.032, turns: 1, fewer: 2, rich: 1 },
  { gap: 0.032, turns: 1, fewer: 3, rich: 1 },
]

/** The pace a coarse level starts at, and any level that had to be stepped down to. */
const MODEST_PACE = 4

/** For ink that is held still: every drop, as fine as the level goes. Nothing hurries. */
export function finestEffort(level: number): Effort {
  return { turns: 4, between: LEVELS[level].between, rich: PACES[0].rich }
}

export function effortOf(level: number, pace: number): Effort {
  const { turns, fewer, rich } = PACES[pace]
  return { turns, between: Math.max(1, LEVELS[level].between - fewer), rich }
}

/** The size of the picture in device pixels. */
export function pictureSize(
  level: number,
  width: number,
  height: number,
  devicePixelRatio: number,
): [number, number] {
  const ratio = Math.min(devicePixelRatio, LEVELS[level].pixelRatio)
  return [Math.round(width * ratio), Math.round(height * ratio)]
}

export interface Timing {
  /** Milliseconds for one step of the water and one drawn drop, at level 0. */
  water: number
  ink: number
  width: number
  height: number
  devicePixelRatio: number
}

/** What one picture will take at a level, in milliseconds, going by level 0. */
export function expectedCost(level: number, timing: Timing): number {
  const cells = (l: number) => LEVELS[l].flow ** 3
  /* Drawing goes by layers and pixels, and only a share of a settled drop is
     drawn at a time. */
  const drawing = (l: number) => {
    const { around, along, layers, between } = LEVELS[l]
    const [w, h] = pictureSize(l, timing.width, timing.height, timing.devicePixelRatio)
    return around * along * layers * between * w * h
  }
  return (
    (timing.water * cells(level)) / cells(0) +
    (timing.ink * drawing(level)) / drawing(0) / shares
  )
}

/** The finest level this device can hold, and the pace to start it at. */
export function chooseLevel(timing: Timing): { level: number; pace: number } {
  let level = 0
  for (let l = 1; l < LEVELS.length; l++) if (expectedCost(l, timing) < 28) level = l
  if (level < 3) return { level, pace: MODEST_PACE }
  return { level, pace: expectedCost(level, timing) > 14 ? 2 : 0 }
}

/**
 * Whether the frame budget is being missed persistently rather than once.
 *
 * `budgetMs` is 50 — about 20 frames a second — not 33. A background that is
 * merely not smooth is still doing its job; one that is a slideshow is not.
 * `run` is 90 frames, several seconds rather than one. `samples` is newest-last.
 */
export function isOverBudget(
  samples: readonly number[],
  budgetMs = 50,
  run = 90,
): boolean {
  if (samples.length < run) return false
  return samples.slice(-run).every((frame) => frame > budgetMs)
}

/** What the governor asks for before a picture. */
export type Verdict = 'go on' | 'coarser level' | 'give up'

/**
 * Keeps the pace the device can hold.
 *
 * Down after a run of late pictures. Up again, one rung, after a calm while: a
 * passing bottleneck must not cost quality for good. If the rung that was won
 * back turns out to be too much, the next try waits twice as long.
 * Calm is counted in pictures as well as in seconds, or a device that draws five
 * a second would be promoted before it had shown that it is late.
 *
 * Off the last rung there is only a coarser level, which has to wait until the
 * water is clear, and below the coarsest level only the still ground.
 */
export function createGovernor(start: { level: number; pace: number }) {
  const finest = start.pace
  let { level, pace } = start
  let late = 0
  let seen = 0
  let changedAt = 0
  let climbedAt = -Infinity
  let patience = 6
  let waiting = false
  let samples: number[] = []

  const change = (to: number, now: number) => {
    pace = to
    late = 0
    seen = 0
    changedAt = now
    samples = []
  }

  return {
    get level() {
      return level
    },
    get pace() {
      return pace
    },

    /** `now` in seconds, `took` in milliseconds since the last picture. */
    observe(now: number, took: number): Verdict {
      /* The first pictures after a change are slow for reasons of their own. */
      if (++seen > 20) {
        late = took > PACES[pace].gap * 1550 ? late + 1 : Math.max(0, late - 0.5)
        samples = [...samples.slice(-89), took]
      }

      if (pace === PACES.length - 1 && level === 0) {
        if (isOverBudget(samples)) return 'give up'
        /* Late, but no slideshow: nothing left to change, so nothing is. */
        if (late > 10) {
          late = 0
          changedAt = now
        }
      }

      if (late > 10) {
        if (now - climbedAt < 12) patience = Math.min(120, patience * 2)
        if (pace < PACES.length - 1) {
          change(pace + 1, now)
        } else {
          change(pace, now)
          waiting = true
        }
      } else if (pace > finest && !waiting && seen > 60 && now - changedAt > patience) {
        change(pace - 1, now)
        climbedAt = now
      }
      return waiting ? 'coarser level' : 'go on'
    },

    /** Called once the water is clear, right before the coarser tank is made. */
    stepDown(now: number) {
      waiting = false
      level = Math.max(0, level - 1)
      change(MODEST_PACE, now)
    },
  }
}
