import type { Band } from '@/simulation/webgpu/tank'

/*
 * The ink makes way for the link someone is about to press.
 *
 * It runs through the text on purpose, and where it is mid grey the text is gone for a
 * moment. That is fine for a line one looks at and not for one that is being aimed at.
 * So clear water streams in along that row, in the simulation itself, and parts the
 * ink. Only the WebGPU tank can do this; on WebGL 2 the ink stays where it is.
 */

/** Half the height of the band, in CSS pixels: the letters and a little air. */
const REACH = 16

let pointed: Element | null = null
let focused: Element | null = null

const rowOf = (target: EventTarget | null) =>
  target instanceof Element ? target.closest('.site-content .site-link') : null

/** Follows pointer and keyboard until the signal aborts. */
export function watchRows(signal: AbortSignal): void {
  const on = (name: string, listener: (event: Event) => void) =>
    document.addEventListener(name, listener, { signal, passive: true })

  on('pointerover', (event) => (pointed = rowOf(event.target)))
  on('pointercancel', () => (pointed = null))
  document.documentElement.addEventListener('pointerleave', () => (pointed = null), {
    signal,
  })
  on('focusin', (event) => {
    const row = rowOf(event.target)
    focused = row?.matches(':focus-visible') ? row : null
  })
  on('focusout', () => (focused = null))
  signal.addEventListener('abort', () => (pointed = focused = null))
}

interface Rect {
  left: number
  top: number
  width: number
  height: number
}

/** A row on the screen as a band in the tank, whose picture fills `canvas`. */
export function bandAt(row: Rect, canvas: Rect, aspect: number): Band {
  const across = (px: number) => (px / canvas.width) * aspect
  return {
    x: across(row.left + row.width / 2 - canvas.left) - aspect / 2,
    y: 1 - (row.top + row.height / 2 - canvas.top) / canvas.height,
    width: across(row.width / 2),
    height: REACH / canvas.height,
  }
}

/** Where the ink has to make way right now, if anywhere. */
export function band(canvas: Element, aspect: number): Band | null {
  const row = pointed ?? focused
  if (!row?.isConnected) return null
  return bandAt(row.getBoundingClientRect(), canvas.getBoundingClientRect(), aspect)
}
