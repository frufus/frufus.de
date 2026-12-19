/*
 * Where a drop enters, and when the next one follows.
 *
 * Kept apart from the render loop so the two decisions a visitor actually
 * notices — whether the ink lands on the text or beside it, and whether there is
 * any ink in the first seconds at all — can be tested without a WebGL context.
 *
 * Positions are fractions of the viewport width, as the simulation's splats
 * take them.
 */

export type Direction = -1 | 1

export interface DropPlacement {
  /** Entry point, as a fraction of the viewport width. */
  x: number
  /** Which way the drop steps as it enters: -1 toward the column, 1 away. */
  direction: Direction
  /** Lateral speed of the entry point, in widths per second. */
  drift: number
}

export interface PlacementInput {
  /** Viewport width in CSS pixels. */
  width: number
  /**
   * Right edge of the reading column in CSS pixels, or null where the column
   * spans the viewport (below 48rem) or has not been measured.
   */
  readingEdge: number | null
  random?: () => number
}

/** Clear water between the column's edge and the nearest entry point, in pixels. */
export const COLUMN_MARGIN = 48

/*
 * The rightmost entry point. A plume spreads a couple of hundred pixels each way
 * as it mushrooms, and the simulation's wind carries it further right as it
 * sinks; entered further out than this, the screen edge cuts it off.
 */
export const RIGHT_LIMIT = 0.72

/** How often a drop on a wide screen steps toward the column rather than away. */
export const LEAN_TOWARD_COLUMN = 0.7

/*
 * The furthest the entry point moves while the head is still being injected:
 * the fastest drift (0.55 widths per second) over the longest head (0.14 s).
 * Reserving it keeps the head beside the column even when it steps toward it;
 * what crosses afterwards is the thread, which is meant to.
 */
const HEAD_TRAVEL = 0.55 * 0.14

function driftFor(direction: Direction, random: () => number): number {
  return direction * (0.2 + random() * 0.35)
}

export function placeDrop({ width, readingEdge, random = Math.random }: PlacementInput): DropPlacement {
  if (readingEdge === null || width <= 0) {
    /* The sketch's own placement: anywhere across the column, nudged against
       the direction of travel so the plume ends up where it was aimed. */
    const direction: Direction = random() < 0.5 ? -1 : 1
    const drift = driftFor(direction, random)
    return { x: 0.12 + random() * 0.6 - direction * 0.08, direction, drift }
  }

  const direction: Direction = random() < LEAN_TOWARD_COLUMN ? -1 : 1
  const drift = driftFor(direction, random)

  const edge = (readingEdge + COLUMN_MARGIN) / width
  const lowest = edge + (direction < 0 ? HEAD_TRAVEL : 0)
  const highest = RIGHT_LIMIT - (direction > 0 ? HEAD_TRAVEL : 0)

  /* A free space narrower than the head's own travel: aim at its middle rather
     than refuse to drop at all. */
  const x = lowest < highest ? lowest + random() * (highest - lowest) : Math.min(lowest, RIGHT_LIMIT)

  return { x, direction, drift }
}

/**
 * Seconds until the next drop, given how many have fallen so far.
 *
 * The visitor decides in about five seconds. One drop, cut off at the top edge,
 * is not yet a picture; the second follows quickly so there is ink below the
 * waterline inside that window. After that, the sketch's slower rhythm.
 */
export function nextDropDelay(dropsSoFar: number, random: () => number = Math.random): number {
  if (dropsSoFar === 1) return 2 + random()
  return 9 + random() * 7
}

/** Where the simulation's top edge is, in its own units: just above the viewport. */
export const TOP_ENTRY = 1.02

/*
 * How far below the line the head is centred, as a fraction of the viewport
 * height. A head splat is a Gaussian whose visible edge lies about this far
 * from its centre (splat radius up to 0.0015 in exp(-d²/r)); centred on the
 * line, its upper half would bloom in the air.
 */
export const HEAD_BELOW_LINE = 0.045

export interface Entry {
  /** Where the head is injected, in simulation units (0 bottom, 1 top). */
  head: number
  /** Where the thread trailing it is injected. */
  thread: number
}

/**
 * Heights at which a drop enters, given where the waterline sits.
 *
 * The waterline separates air from water, and the sketch's plume blooms where
 * a drop meets water, not at the top of the screen: above the line only a thin
 * thread hangs, the cloud opens beneath it. So the head — all the ink that
 * mushrooms — goes in just below the line, and the thread keeps coming from
 * the top edge and sinks down to meet it.
 *
 * `lineY` is the line's distance from the top of the viewport in CSS pixels, or
 * null where it has not been measured; then both start at the top, as in the
 * sketch.
 */
export function entryFor(lineY: number | null, viewportHeight: number): Entry {
  if (lineY === null || viewportHeight <= 0 || lineY <= 0 || lineY >= viewportHeight) {
    return { head: TOP_ENTRY, thread: TOP_ENTRY }
  }
  const head = 1 - lineY / viewportHeight - HEAD_BELOW_LINE
  return { head: Math.max(0, head), thread: TOP_ENTRY }
}
