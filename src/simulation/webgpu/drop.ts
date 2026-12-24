import type { Drop } from '../tank'

/** A new drop: up to three pieces, and how it pushes the water it lands in. */
export interface DropShape {
  /** Per piece: where it is and whether it is mirrored (1 or -1), how it is stretched and turned, how uneven it is. */
  centres: number[][]
  forms: number[][]
  uneven: number[][]
  /** Where the pieces end, as shares of the drop's volume. */
  cut: number[]
  volume: number
  velocity: number[]
  spin: number[]
}

const UNEVEN = 0.13

/**
 * One body, or two or three that fell together; long, round or flat; upright or
 * slanting. The same seed gives the same drop. It hangs just above y = 1.
 *
 * Mirrored, it is the same drop seen in a mirror standing upright through its middle:
 * left is right, and what turned one way turns the other.
 */
export function shapeDrop({ x, radius, speed, seed }: Drop, mirrored = false): DropShape {
  let state = seed * 7919 + 13
  const random = () => {
    state = (state * 1103515245 + 12345) % 2147483648
    return state / 2147483648
  }
  const either = () => random() * 2 - 1
  random()
  random()

  const side = mirrored ? -1 : 1
  const count = random() < 0.5 ? 1 : random() < 0.65 ? 2 : 3
  const parts = Array.from({ length: count }, (_, k) => (k ? 0.18 + 0.5 * random() : 1))
  const total = parts.reduce((a, b) => a + b, 0)
  const centres: number[][] = []
  const forms: number[][] = []
  const uneven: number[][] = []
  const cut: number[] = []
  let sum = 0
  let lowest = Infinity

  for (let k = 0; k < 3; k++) {
    const share = parts[Math.min(k, count - 1)] / total
    const long = Math.exp(either() * 0.75)
    const extent = (radius * Math.cbrt(share)) / Math.cbrt(long)
    const tilt = either() * (long > 1 ? 1.1 : 0.6)
    if (k < count) sum += share
    cut.push(k < count - 1 ? sum : 1)
    const half = extent * Math.max(1, long) * 1.2
    const angle = random() * 6.283
    const away = k ? radius * (0.7 + 0.7 * random()) : 0
    centres.push([
      x + side * Math.cos(angle) * away,
      k ? either() * radius * 0.8 : 0,
      Math.sin(angle) * away * 0.6,
      side,
    ])
    forms.push([extent, long, tilt, random() * 6.283])
    uneven.push([
      UNEVEN * (0.6 + 0.9 * random()),
      random() * 6.28,
      random() * 6.28,
      random() * 6.28,
    ])
    if (k < count) lowest = Math.min(lowest, centres[k][1] - half)
  }
  for (const centre of centres) centre[1] += 1.01 - lowest

  const fall = speed * (0.55 + 0.75 * random())
  const aside = either() * 0.45
  return {
    centres,
    forms,
    uneven,
    cut,
    volume: 4.18879 * radius ** 3 * 1.3,
    velocity: [side * aside * fall, -fall, either() * 0.25 * fall],
    spin: [either() * 3, side * either() * 4, side * either() * 3],
  }
}
