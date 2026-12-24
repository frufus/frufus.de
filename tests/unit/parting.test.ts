import { describe, expect, it } from 'vitest'

import { bandAt } from '@/background/parting'

const canvas = { left: 0, top: 0, width: 1600, height: 800 }

describe('bandAt', () => {
  it('puts the middle of the screen into the middle of the tank', () => {
    const band = bandAt({ left: 600, top: 374, width: 400, height: 52 }, canvas, 2)
    expect(band.x).toBeCloseTo(0)
    expect(band.y).toBeCloseTo(0.5)
    expect(band.width).toBeCloseTo(0.25)
    expect(band.height).toBeCloseTo(0.02)
  })

  it('counts upwards from the bottom edge, as the tank does', () => {
    const high = bandAt({ left: 0, top: 0, width: 400, height: 52 }, canvas, 2)
    const low = bandAt({ left: 0, top: 700, width: 400, height: 52 }, canvas, 2)
    expect(high.y).toBeGreaterThan(low.y)
    expect(high.x).toBeCloseTo(-0.75)
  })
})
