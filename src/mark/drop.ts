/*
 * The picture in the browser tab: the page's ink in 16 by 16 pixels, with a face.
 *
 * A drop falls into its small tank, opens its eyes and looks around. After a while it
 * dissolves and the next one falls. When the visitor leaves the tab it dissolves too,
 * and what is left drifts until they return.
 *
 * Everything here is a pure function, so the whole performance can be tested without a
 * browser. liveMark.ts puts it into the tab.
 */

export const SIZE = 16

/** How much ink a pixel holds: none, thin, veil, core. */
export type Tone = 0 | 1 | 2 | 3

export interface MarkClock {
  /** Seconds since the last drop was let in. Stands still while the visitor is away. */
  sinceDrop: number
  /** 0 = whole, 1 = dissolved because the visitor left. */
  gone: number
  /** What is left of the old ink after a return, 1 to 0. */
  remains: number
  /** Seconds in total. Moves the water. */
  time: number
}

/** From one drop to the next, and when within that it begins to dissolve. */
const CYCLE = 14
const DISSOLVES_AT = 9.3
const DISSOLVES_FOR = 5.5

/** How long leaving, coming back early and the last remains take. */
export const LEAVING = 5
const RETURNING = 1.1
const REMAINING = 1.4

export const newClock = (): MarkClock => ({ sinceDrop: 0, gone: 0, remains: 0, time: 0 })

/**
 * Moves the clock on by `seconds`.
 *
 * Whoever comes back before the drop has dissolved finds the same one pulling itself
 * together. Whoever comes back later sees a new one fall through what is left.
 */
export function advance(clock: MarkClock, seconds: number, away: boolean): MarkClock {
  const time = clock.time + seconds
  if (away) return { ...clock, time, gone: Math.min(1, clock.gone + seconds / LEAVING) }

  /* A late timer must not skip the fall. */
  const step = Math.min(seconds, 0.25)
  if (clock.gone >= 1) return { time, sinceDrop: 0, gone: 0, remains: 1 }
  return {
    time,
    sinceDrop: clock.sinceDrop + step,
    gone: Math.max(0, clock.gone - step / RETURNING),
    remains: Math.max(0, clock.remains - step / REMAINING),
  }
}

function smooth(from: number, to: number, value: number): number {
  const x = Math.min(1, Math.max(0, (value - from) / (to - from)))
  return x * x * (3 - 2 * x)
}

/** The same number for the same pixel every time, or the ink would flicker. */
function grain(seed: number): number {
  let x = seed + 0x6d2b79f5
  x = Math.imul(x ^ (x >>> 15), x | 1)
  x ^= x + Math.imul(x ^ (x >>> 7), x | 61)
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296
}

/** Opens quickly, stands as a cloud for long, then vanishes. */
function dissolving(progress: number): number {
  if (progress <= 0) return 0
  if (progress < 0.2) return 0.45 * smooth(0, 0.2, progress)
  if (progress < 0.78) return 0.45 + (0.27 * (progress - 0.2)) / 0.58
  return 0.72 + 0.28 * Math.min(1, (progress - 0.78) / 0.22)
}

/** Distance to the edge of the drop, positive inside. The tip points up. */
function insideDrop(x: number, y: number): number {
  let fromTip = Math.atan2(y, x) + Math.PI / 2
  if (fromTip > Math.PI) fromTip -= Math.PI * 2
  return 12.2 + 5.8 * Math.exp(-Math.abs(fromTip) / 0.3) - Math.hypot(x, y)
}

/** Ink in one pixel. `loose` 0 is a solid drop; towards 1 the water pulls it apart. */
function dropInk(
  x: number,
  y: number,
  fall: number,
  loose: number,
  time: number,
): number {
  const sideways =
    Math.sin(y * 0.55 + time * 0.5) * 5 + Math.sin(y * 1.3 - x * 0.4 + time * 0.3) * 4
  const upwards = Math.cos(x * 0.6 - time * 0.4) * 4 + Math.cos(x * 1.1 + y * 0.5) * 3
  const px = (x * 2 + 1 - 16 + sideways * loose) / (1 + loose * 0.45)
  const py = (y * 2 + 1 - 18.4 - fall - loose * 2 + upwards * loose) / (1 + loose * 0.25)
  return (
    insideDrop(px, py) / (0.6 + loose * 13) +
    0.5 -
    loose * (0.1 + grain(x * 37 + y * 101) * 0.75) -
    smooth(0.72, 1, loose) * 1.6
  )
}

/** The veils that drift while nobody is looking. */
function veilInk(x: number, y: number, time: number): number {
  const waves =
    Math.sin(x * 0.62 + Math.sin(y * 0.5 + time * 0.21) * 1.7) +
    Math.cos(y * 0.7 - x * 0.22 - time * 0.17)
  return (
    waves * 0.42 +
    0.45 -
    Math.hypot(x - 7.5, (y - 9.5) * 1.15) * 0.085 +
    (grain(x * 53 + y * 131) - 0.5) * 0.35
  )
}

interface Face {
  closed: boolean
  /** Where the pupils are: -1 left, 0 straight ahead, 1 right. */
  glance: number
}

function faceAt(seconds: number): Face {
  const beat = (seconds * 1.4 + 8) % 11
  const blinks = [3, 5.8, 9.4].some((moment) => Math.abs(beat - moment) < 0.18)
  return {
    closed: seconds < 1.2 || blinks,
    glance: Math.round(
      -smooth(1.5, 1.9, beat) + 2 * smooth(4, 4.5, beat) - smooth(7, 7.4, beat),
    ),
  }
}

/** Whether this pixel is water because an eye is there. */
function isEyeWhite(x: number, y: number, { closed, glance }: Face): boolean {
  const middle = x < SIZE / 2 ? 5 : 11
  if (Math.abs(x + 0.5 - middle) >= 2 || y < 8 || y > 11) return false
  if (closed) return y === 10
  const pupil =
    (y === 9 || y === 10) && (x === middle - 1 + glance || x === middle + glance)
  return !pupil
}

function toTone(ink: number): Tone {
  if (ink > 0.7) return 3
  if (ink > 0.38) return 2
  return ink > 0.12 ? 1 : 0
}

function picture(ink: (x: number, y: number) => number): Tone[] {
  return Array.from({ length: SIZE * SIZE }, (_, i) =>
    toTone(ink(i % SIZE, Math.floor(i / SIZE))),
  )
}

/** The mark when it does not move. public/favicon.svg is this picture, transcribed. */
export function stillMark(): Tone[] {
  const face = { closed: false, glance: 1 }
  return picture((x, y) => (isEyeWhite(x, y, face) ? 0 : dropInk(x, y, 0, 0, 0)))
}

/** The mark at one moment, row by row. */
export function markAt({ sinceDrop, gone, remains, time }: MarkClock): Tone[] {
  const now = sinceDrop % CYCLE
  const left = dissolving(gone)
  const loose = Math.max(dissolving((now - DISSOLVES_AT) / DISSOLVES_FOR), left)
  const fall = now < 2.6 ? -25 * Math.exp(-now * 3.3) : 0
  const hasFace = loose < 0.3 && now > 0.95
  const face = faceAt(now)
  if (loose > 0.05) face.closed = true

  /* The drop before this one is still dissolving while this one falls. */
  const before =
    sinceDrop < CYCLE ? 1 : dissolving((now + CYCLE - DISSOLVES_AT) / DISSOLVES_FOR)
  const veils = gone > 0 ? smooth(0.5, 0.86, gone) : remains

  return picture((x, y) => {
    let ink = hasFace && isEyeWhite(x, y, face) ? -1 : dropInk(x, y, fall, loose, time)
    if (before < 1) ink = Math.max(ink, dropInk(x, y, 0, Math.max(before, left), time))
    if (veils > 0) ink = Math.max(ink, veilInk(x, y, time) - (1 - veils) * 1.3)
    return ink
  })
}
