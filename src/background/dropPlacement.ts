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

/*
 * Two kinds of drop.
 *
 * `beside`: the head opens in the water — beside the column on a wide screen,
 * below the links on a phone — so the ink does not come to rest on the text.
 *
 * `name`: every third drop, starting with the second, falls through the air
 * and through the name, as the sketch's drops all did: the moment the ink
 * passes through the letterforms is what the difference blend is for. Its
 * thread leaves the top edge over the name's right half, hangs straight down
 * through the letters, and below them slants to a head that opens in the water
 * like any other — beside the column on a wide screen, below the links on a
 * phone (there from the fifth drop on). Only the thread crosses the name, so
 * the letters are split by a line of ink and none of the mushrooming cloud
 * comes to rest on the sentence or the links. (A head dropped from the top
 * over the name, tried first, bloomed over the name and the line and left a
 * grey veil over the sentence for half a minute.)
 */
export type DropKind = 'beside' | 'name'

export type Direction = -1 | 1

export interface DropPlacement {
  kind: DropKind
  /** Entry point, as a fraction of the viewport width. */
  x: number
  /** Which way the drop steps as it enters: -1 toward the column, 1 away. */
  direction: Direction
  /** Lateral speed of the entry point, in widths per second. */
  drift: number
  /**
   * Where the thread leaves the top edge, as a fraction of the viewport width.
   * The same as `x` for a drop beside the column; over the name for a name drop.
   */
  threadX: number
}

/** A horizontal extent in CSS pixels. */
export interface Span {
  left: number
  right: number
}

export interface PlacementInput {
  /** Viewport width in CSS pixels. */
  width: number
  /**
   * Right edge of the reading column in CSS pixels, or null where the column
   * spans the viewport (below 48rem) or has not been measured.
   */
  readingEdge: number | null
  /** The name's rendered text, or null where it has not been measured. */
  name?: Span | null
  /** How many drops have fallen before this one. */
  index?: number
  random?: () => number
}

/*
 * Clear water between the column's edge and the nearest entry point, in pixels.
 * At least the head's own visible radius (about 90 px when it mushrooms), so
 * a head entered at the nearest point does not reach back over the rows.
 */
export const COLUMN_MARGIN = 96

/*
 * The rightmost entry point. A plume spreads a couple of hundred pixels each way
 * as it mushrooms, and the simulation's wind carries it further right as it
 * sinks; entered further out than this, the screen edge cuts it off.
 */
export const RIGHT_LIMIT = 0.72

/** How often a drop on a wide screen steps toward the column rather than away. */
export const LEAN_TOWARD_COLUMN = 0.7

/** Which drops fall through the name: the second, fifth, eighth … */
export function isNameDrop(index: number): boolean {
  return index % 3 === 1
}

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

/* Where over the name a name drop enters: its right part, short of the end. */
function overName(name: Span, width: number, random: () => number): number {
  const from = name.left + (name.right - name.left) * 0.55
  const to = name.left + (name.right - name.left) * 0.9
  return (from + random() * (to - from)) / width
}

export function placeDrop({
  width,
  readingEdge,
  name = null,
  index = 0,
  random = Math.random,
}: PlacementInput): DropPlacement {
  const throughName = isNameDrop(index) && name !== null && width > 0

  if (readingEdge === null || width <= 0) {
    /* On a phone the slanting strand crosses the sentence and the links on its
       way to a head below them. Thin and sinking, it is a veil there, but the
       first seconds stay clear of it: the second drop, the first that would
       go through the name, falls in the water like the others. */
    const throughNameHere = throughName && index > 1
    /* Anywhere across the column, nudged against the direction of travel so
       the plume ends up where it was aimed. The head opens below the links. */
    const threadX = throughNameHere ? overName(name, width, random) : null
    const direction: Direction = random() < 0.5 ? -1 : 1
    const drift = driftFor(direction, random)
    const x = 0.12 + random() * 0.6 - direction * 0.08
    return { kind: threadX === null ? 'beside' : 'name', x, direction, drift, threadX: threadX ?? x }
  }

  /* A name drop's head steps away from the column, so its thread slants
     away from the text as well. */
  const threadX = throughName ? overName(name, width, random) : null
  const direction: Direction = threadX !== null ? 1 : random() < LEAN_TOWARD_COLUMN ? -1 : 1
  const drift = driftFor(direction, random)

  const edge = (readingEdge + COLUMN_MARGIN) / width
  const lowest = edge + (direction < 0 ? HEAD_TRAVEL : 0)
  const highest = RIGHT_LIMIT - (direction > 0 ? HEAD_TRAVEL : 0)

  /* No free space left inside the right limit (a tablet, 768–900 px): enter
     at the nearest point clear of the column and let the screen edge cut the
     plume, rather than pull the head back over the rows and their arrows. */
  const x = lowest < highest ? lowest + random() * (highest - lowest) : Math.min(lowest, 0.95)

  return { kind: threadX === null ? 'beside' : 'name', x, direction, drift, threadX: threadX ?? x }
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
 * line, its upper half would bloom in the air. 0.045 still left a soft halo
 * 15–20 px above the line at 900 px; this keeps the halo below it.
 */
export const HEAD_BELOW_LINE = 0.065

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
