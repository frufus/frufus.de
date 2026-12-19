/*
 * Where the drawn focus ring goes.
 *
 * While the content blends, every pixel inside the content layer — an outline
 * included — is composited by difference against the ink and the water. The
 * design system's petrol ring comes out coral on light water. So for as long as
 * the text blends, the ring is drawn by an element outside that layer, at the
 * focused control's box; this is the arithmetic for that box.
 */

export interface Box {
  top: number
  left: number
  width: number
  height: number
}

interface RectLike {
  top: number
  left: number
  width: number
  height: number
}

/** The target's box, relative to the positioned container the ring lives in. */
export function ringBox(target: RectLike, container: RectLike): Box {
  return {
    top: target.top - container.top,
    left: target.left - container.left,
    width: target.width,
    height: target.height,
  }
}
