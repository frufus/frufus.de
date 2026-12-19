import { describe, expect, it } from 'vitest'

import { ringBox } from '@/focusRing'

describe('ringBox', () => {
  it('places the ring on the target, relative to the stage', () => {
    expect(
      ringBox({ top: 284, left: 64, width: 416, height: 52 }, { top: 0, left: 0, width: 1440, height: 900 }),
    ).toEqual({ top: 284, left: 64, width: 416, height: 52 })
  })

  it('stays on the target when the stage has scrolled', () => {
    /* Both rects move together; the difference is what positions the ring. */
    expect(
      ringBox({ top: 84, left: 64, width: 416, height: 52 }, { top: -200, left: 0, width: 390, height: 1200 }),
    ).toEqual({ top: 284, left: 64, width: 416, height: 52 })
  })
})
