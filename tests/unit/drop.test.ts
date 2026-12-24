import { describe, expect, it } from 'vitest'

import { shapeDrop } from '@/simulation/webgpu/drop'

const drop = { x: 0.2, radius: 0.06, speed: 0.85, seed: 4711 }

describe('shapeDrop', () => {
  it('gives the same drop for the same seed', () => {
    expect(shapeDrop(drop)).toEqual(shapeDrop(drop))
    expect(shapeDrop(drop)).not.toEqual(shapeDrop({ ...drop, seed: 4712 }))
  })

  it('mirrors a drop about its own middle', () => {
    for (const seed of [1, 77, 4711, 31742]) {
      const one = shapeDrop({ ...drop, seed })
      const other = shapeDrop({ ...drop, seed }, true)

      one.centres.forEach(([x, y, z], k) => {
        expect(other.centres[k][0] - drop.x).toBeCloseTo(drop.x - x)
        expect(other.centres[k].slice(1, 3)).toEqual([y, z])
      })
      expect(other.forms).toEqual(one.forms)
      expect(other.volume).toBe(one.volume)

      /* Speed is mirrored like an arrow, spin like a turning wheel. */
      expect(other.velocity).toEqual([-one.velocity[0], one.velocity[1], one.velocity[2]])
      expect(other.spin).toEqual([one.spin[0], -one.spin[1], -one.spin[2]])
    }
  })
})
