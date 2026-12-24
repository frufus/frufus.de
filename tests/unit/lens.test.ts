import { describe, expect, it } from 'vitest'

import { approach, clampCamera, placeAt, WHOLE, zoomAt } from '@/background/lens'

const aspect = 1.6

describe('zoomAt', () => {
  it('keeps the place under the pointer where it is', () => {
    const point = { x: 0.7, y: 0.3 }
    const before = placeAt(WHOLE, point, aspect)
    const close = zoomAt(WHOLE, 3, point, aspect)

    expect(close.zoom).toBe(3)
    expect(placeAt(close, point, aspect).x).toBeCloseTo(before.x)
    expect(placeAt(close, point, aspect).y).toBeCloseTo(before.y)
  })

  it('moves a place along with the finger', () => {
    const close = zoomAt(WHOLE, 4, { x: 0.5, y: 0.5 }, aspect)
    const from = { x: 0.4, y: 0.5 }
    const to = { x: 0.5, y: 0.55 }
    const place = placeAt(close, from, aspect)
    const moved = zoomAt(close, 1, from, aspect, to)

    expect(placeAt(moved, to, aspect).x).toBeCloseTo(place.x)
    expect(placeAt(moved, to, aspect).y).toBeCloseTo(place.y)
  })

  it('ends at the whole picture and at the closest look', () => {
    const close = zoomAt(WHOLE, 100, { x: 0.9, y: 0.9 }, aspect)
    expect(close.zoom).toBe(8)
    expect(zoomAt(close, 0.001, { x: 0.1, y: 0.2 }, aspect)).toEqual(WHOLE)
  })
})

describe('clampCamera', () => {
  it('never shows anything beyond the screen', () => {
    for (const zoom of [1, 1.3, 2, 8]) {
      const camera = clampCamera({ x: 9, y: -9, zoom }, aspect)
      expect(placeAt(camera, { x: 1, y: 0 }, aspect).x).toBeLessThanOrEqual(
        aspect / 2 + 1e-9,
      )
      expect(placeAt(camera, { x: 0, y: 1 }, aspect).y).toBeGreaterThanOrEqual(-1e-9)
    }
  })
})

describe('approach', () => {
  it('arrives, and keeps the place under the pointer on the way', () => {
    const point = { x: 0.8, y: 0.2 }
    const goal = zoomAt(WHOLE, 5, point, aspect)
    const place = placeAt(WHOLE, point, aspect)
    let camera = WHOLE
    for (let i = 0; i < 200 && camera !== goal; i++) {
      camera = approach(camera, goal, 0.2)
      expect(placeAt(camera, point, aspect).x).toBeCloseTo(place.x, 2)
      expect(placeAt(camera, point, aspect).y).toBeCloseTo(place.y, 2)
    }
    expect(camera).toBe(goal)
  })
})
