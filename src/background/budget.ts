/*
 * What the simulation may cost on this device.
 *
 * The `ink` sketch runs a 1440 dye grid and a 256 physics grid, which is a
 * sketch's budget on a desktop GPU rather than a business card's budget on a
 * phone. These levels are the documented values the site uses instead, and the
 * choice is a pure function so it can be tested without a GPU.
 */

export interface Level {
  simulation: number
  dye: number
  pixelRatio: number
}

/** Coarsest first. The index is the whole state of the budget. */
export const LEVELS: readonly Level[] = [
  { simulation: 64, dye: 256, pixelRatio: 1 },
  { simulation: 128, dye: 512, pixelRatio: 1 },
  { simulation: 192, dye: 768, pixelRatio: 1.5 },
  { simulation: 256, dye: 1024, pixelRatio: 2 },
]

export interface DeviceSignals {
  width: number
  height: number
  devicePixelRatio?: number
  /** navigator.deviceMemory, in GB. Absent on most browsers. */
  deviceMemory?: number
  hardwareConcurrency?: number
}

/**
 * The level to start at.
 *
 * Screen size decides the ceiling — a phone never needs a 1024 dye grid — and
 * the two capability hints only ever pull it down, never up, because their
 * absence is the common case and must not read as "powerful".
 */
export function chooseLevel(signals: DeviceSignals): number {
  const area = signals.width * signals.height

  let level = 3
  if (area < 500_000) level = 1
  else if (area < 1_200_000) level = 2

  const memory = signals.deviceMemory
  if (typeof memory === 'number' && memory <= 4) level -= 1

  const cores = signals.hardwareConcurrency
  if (typeof cores === 'number' && cores <= 4) level -= 1

  return Math.max(0, Math.min(LEVELS.length - 1, level))
}

/** One step coarser, or `null` when there is nothing coarser left to try. */
export function stepDown(level: number): number | null {
  return level <= 0 ? null : level - 1
}

/**
 * Whether the frame budget is being missed persistently rather than once.
 *
 * Two numbers, both chosen against a specific failure:
 *
 * `budgetMs` is 50 — about 20 frames a second — not 33. A background that is
 * merely not smooth is still doing its job; one that is a slideshow is not.
 * Reaching for 30 fps means degrading devices that were fine.
 *
 * `run` is 90 frames, several seconds rather than one. The first version used
 * 30 and stepped down almost immediately on a slow renderer — and because a
 * step down rebuilds the grids, every step wiped the ink. The background ran,
 * rendered, and stayed empty, which is a far worse failure than being slow.
 *
 * `samples` is newest-last.
 */
export function isOverBudget(samples: readonly number[], budgetMs = 50, run = 90): boolean {
  if (samples.length < run) return false
  return samples.slice(-run).every((frame) => frame > budgetMs)
}
