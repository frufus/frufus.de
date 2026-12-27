import { watch } from 'vue'

import { appearance } from '@/appearance/useAppearance'
import { webglAvailable } from '@/background/capability'
import { backgroundLost } from '@/background/state'
import { advance, markAt, newClock, SIZE, type Tone } from '@/mark/drop'
import { motion } from '@/motion/useMotion'

/** Often enough for a drop of sixteen pixels, seldom enough to cost nothing. */
const REDRAW_MS = 125

const STRENGTH: Record<Tone, number> = { 0: 0, 1: 0.33, 2: 0.66, 3: 1 }

/** Two canvas pixels per drawn one, for screens that show the tab at double density. */
const SCALE = 2

function paint(canvas: HTMLCanvasElement, tones: Tone[]): boolean {
  const context = canvas.getContext('2d')
  const styles = getComputedStyle(document.documentElement)
  const water = styles.getPropertyValue('--fds-canvas').trim()
  const ink = styles.getPropertyValue('--fds-ink').trim()
  /* Without tokens there is no colour to take, and none is made up. */
  if (!context || !water || !ink) return false

  context.reset()
  context.beginPath()
  context.roundRect(0, 0, canvas.width, canvas.height, 7)
  context.clip()
  context.fillStyle = water
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.fillStyle = ink
  tones.forEach((tone, i) => {
    if (tone === 0) return
    context.globalAlpha = STRENGTH[tone]
    context.fillRect((i % SIZE) * SCALE, Math.floor(i / SIZE) * SCALE, SCALE, SCALE)
  })
  return true
}

/**
 * Lets the mark in the browser tab move, and gives back the shipped one whenever it
 * must not.
 *
 * It moves only while the page offers the switch that stops it: a moving thing nobody
 * can stop is worse than a still one.
 */
export function startLiveMark(): void {
  const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
  if (!link || !webglAvailable()) return

  const shipped = { href: link.getAttribute('href') ?? '', type: link.type }
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIZE * SCALE

  let timer: number | undefined
  let clock = newClock()
  let last = 0
  let away = false
  let shown = ''

  function stop(): void {
    window.clearInterval(timer)
    timer = undefined
    shown = ''
    link!.type = shipped.type
    link!.setAttribute('href', shipped.href)
  }

  function draw(): void {
    const now = performance.now()
    clock = advance(clock, (now - last) / 1000, away)
    last = now

    /* For most of the time nothing changes, and the browser is left alone. */
    const tones = markAt(clock)
    const picture = `${appearance.value}${tones.join('')}`
    if (picture === shown) return

    try {
      if (!paint(canvas, tones)) return stop()
      link!.type = 'image/png'
      link!.setAttribute('href', canvas.toDataURL('image/png'))
      shown = picture
    } catch {
      /* A browser that will not draw or hand out the picture keeps the shipped mark. */
      stop()
    }
  }

  function start(): void {
    clock = newClock()
    last = performance.now()
    away = document.hidden
    timer = window.setInterval(draw, REDRAW_MS)
    draw()
  }

  document.addEventListener('visibilitychange', () => {
    if (timer === undefined) return
    /* The time up to now still belongs to where the visitor was. */
    draw()
    away = document.hidden
  })

  watch(
    () => motion.value === 'on' && !backgroundLost.value,
    (mayMove) => {
      if (mayMove) start()
      else if (timer !== undefined) stop()
    },
    { immediate: true },
  )
}
