import type { Camera } from '@/simulation/webgpu/tank'

/*
 * Looking closer at ink that is held still.
 *
 * The camera is plain arithmetic, kept apart from the events so it can be tested. Places
 * on the screen are given as shares of it: 0 to 1 from the left and from the top.
 */

export const WHOLE: Camera = { x: 0, y: 0.5, zoom: 1 }
const NEAREST = 8

interface Point {
  x: number
  y: number
}

/** The place in the tank that is seen at a point of the screen. */
export function placeAt(camera: Camera, point: Point, aspect: number): Point {
  return {
    x: camera.x + ((point.x - 0.5) * aspect) / camera.zoom,
    y: camera.y - (point.y - 0.5) / camera.zoom,
  }
}

/** Never beyond what the whole picture shows, never closer than it holds up. */
export function clampCamera({ x, y, zoom }: Camera, aspect: number): Camera {
  const near = Math.min(NEAREST, Math.max(1, zoom))
  const spare = (1 - 1 / near) / 2
  return {
    x: Math.min(spare * aspect, Math.max(-spare * aspect, x)),
    y: Math.min(0.5 + spare, Math.max(0.5 - spare, y)),
    zoom: near,
  }
}

/** Magnifies by `factor`; what was seen at `from` is then seen at `to`. */
export function zoomAt(
  camera: Camera,
  factor: number,
  from: Point,
  aspect: number,
  to: Point = from,
): Camera {
  const place = placeAt(camera, from, aspect)
  const zoom = Math.min(NEAREST, Math.max(1, camera.zoom * factor))
  return clampCamera(
    {
      x: place.x - ((to.x - 0.5) * aspect) / zoom,
      y: place.y + (to.y - 0.5) / zoom,
      zoom,
    },
    aspect,
  )
}

/** Part of the way from one camera to another, evenly in how close it feels. */
export function approach(from: Camera, to: Camera, share: number): Camera {
  if (Math.abs(Math.log(to.zoom / from.zoom)) < 0.002) {
    const near = Math.hypot(to.x - from.x, to.y - from.y) * to.zoom < 0.0005
    if (near) return to
  }
  const zoom = from.zoom * (to.zoom / from.zoom) ** share
  /* The middle moves with the magnification, so a point under the pointer stays there. */
  const done =
    Math.abs(to.zoom - from.zoom) < 1e-6
      ? share
      : (1 / from.zoom - 1 / zoom) / (1 / from.zoom - 1 / to.zoom)
  return { x: from.x + (to.x - from.x) * done, y: from.y + (to.y - from.y) * done, zoom }
}

const KEYS: Record<string, number> = { '+': 1.5, '=': 1.5, '-': 1 / 1.5 }

/**
 * Lets wheel, fingers, double click and keys move the camera until the signal aborts.
 * `change` gets the camera to go to, and whether to go there at once.
 */
export function watchLens(
  stage: HTMLElement,
  picture: Element,
  signal: AbortSignal,
  aspect: () => number,
  current: () => Camera,
  change: (camera: Camera, atOnce: boolean) => void,
): void {
  const pointers = new Map<number, Point>()
  /* As shares of the picture, not of the window: a page that scrolls is higher. */
  const at = (event: MouseEvent): Point => {
    const box = picture.getBoundingClientRect()
    return {
      x: (event.clientX - box.left) / box.width,
      y: (event.clientY - box.top) / box.height,
    }
  }
  const onControl = (event: Event) =>
    event.target instanceof Element && event.target.closest('button') !== null
  const middle = (): Point => {
    const all = [...pointers.values()]
    return {
      x: all.reduce((sum, p) => sum + p.x, 0) / all.length,
      y: all.reduce((sum, p) => sum + p.y, 0) / all.length,
    }
  }
  const spread = () => {
    const [a, b] = pointers.values()
    return b ? Math.hypot((a.x - b.x) * aspect(), a.y - b.y) : 0
  }
  const zoom = (factor: number, point: Point) =>
    change(zoomAt(current(), factor, point, aspect()), false)

  stage.addEventListener(
    'wheel',
    (event) => {
      /* With ctrl it is the browser's own zoom, which people need. */
      if (event.ctrlKey || event.metaKey) return
      /* A page that does not fit the window has to scroll first. */
      const { scrollHeight, clientHeight } = document.documentElement
      if (current().zoom === 1 && scrollHeight > clientHeight + 1) return
      event.preventDefault()
      const lines = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 24 : 1
      const by = Math.max(-240, Math.min(240, event.deltaY * lines))
      zoom(Math.exp(-by * 0.0024), at(event))
    },
    { signal, passive: false },
  )
  /* Two fingers are for the ink, even where one finger scrolls the page. */
  stage.addEventListener(
    'touchmove',
    (event) => {
      if (event.touches.length > 1 && event.cancelable) event.preventDefault()
    },
    { signal, passive: false },
  )
  stage.addEventListener(
    'pointerdown',
    (event) => {
      if (onControl(event) || event.button !== 0) return
      pointers.set(event.pointerId, at(event))
    },
    { signal },
  )
  window.addEventListener(
    'pointermove',
    (event) => {
      if (!pointers.has(event.pointerId)) return
      const [from, wide] = [middle(), spread()]
      pointers.set(event.pointerId, at(event))
      const to = middle()
      if (pointers.size === 1 && current().zoom <= 1) return
      const factor = wide > 0 ? spread() / wide : 1
      change(zoomAt(current(), factor, from, aspect(), to), true)
    },
    { signal },
  )
  const lift = (event: PointerEvent) => pointers.delete(event.pointerId)
  window.addEventListener('pointerup', lift, { signal })
  window.addEventListener('pointercancel', lift, { signal })
  stage.addEventListener(
    'dblclick',
    (event) => {
      if (onControl(event) || (event.target as Element).closest('a')) return
      event.preventDefault()
      if (current().zoom > 1) change(WHOLE, false)
      else zoom(3, at(event))
    },
    { signal },
  )
  window.addEventListener(
    'keydown',
    (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return
      if (event.key === 'Escape' || event.key === '0') change(WHOLE, false)
      else if (event.key in KEYS) zoom(KEYS[event.key], { x: 0.5, y: 0.5 })
    },
    { signal },
  )
}
