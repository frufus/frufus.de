<template>
  <canvas v-if="mounted" ref="canvas" class="site-background" aria-hidden="true"></canvas>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

import { appearance } from '@/appearance/useAppearance'
import {
  chooseLevel,
  createGovernor,
  effortOf,
  LEVELS,
  PACES,
  pictureSize,
  type Timing,
} from '@/background/budget'
import { webglAvailable } from '@/background/capability'
import { readInkColours } from '@/background/inkColours'
import {
  backgroundLost,
  setBackgroundLost,
  setBackgroundRunning,
} from '@/background/state'
import { motion } from '@/motion/useMotion'
import { createTank, type Tank, type TankColours } from '@/simulation/tank'

/*
 * Ink dropped into water. The tank (src/simulation/tank.ts) is a simulation of
 * the real thing; this file pours a drop every nine to sixteen seconds, keeps
 * the pace the device can hold, and knows when to stop. Two things matter here:
 *
 *   - The colours come from design tokens, so the ink repaints with the
 *     appearance like every other surface.
 *   - It is a capability that may be absent. Nothing below assumes it will run;
 *     every path that cannot run ends with the still ground on screen and a
 *     complete page, never a blank one.
 */

/* The water in slow motion, like macro footage of the real thing. */
const SLOW = 0.32
/* The longest step the ink takes at once, in seconds. */
const LONGEST_STEP = 0.04

const canvas = ref<HTMLCanvasElement | null>(null)
const mounted = ref(false)

let colours: TankColours | null = null
let stop: (() => void) | null = null

function teardown() {
  stop?.()
  stop = null
  mounted.value = false
  setBackgroundRunning(false)
}

/*
 * The same, when the background could not go on rather than was asked to stop:
 * no context, a lost one, or a device that ran out of budget. That is final for
 * the visit — the switch disappears with it (MotionSwitch.vue) rather than
 * offering a start that would fail or stutter the same way again.
 */
function giveUp() {
  teardown()
  setBackgroundLost(true)
}

/*
 * Motion off — by the system's reduced-motion setting or by the switch — is not
 * "slower". It is no frames at all: the loop is cancelled, the context released
 * and the still ground is what remains. Turning it on starts from empty water,
 * exactly like a first visit.
 */
let alive = false

function begin() {
  if (motion.value !== 'on' || mounted.value || backgroundLost.value) return
  mounted.value = true
  /* The canvas is created by the render above; wait for it to exist. A page in
     a hidden tab gets no frame, so nothing is timed before anyone looks. */
  requestAnimationFrame(() => {
    if (alive && motion.value === 'on' && !stop) start()
  })
}

onMounted(() => {
  alive = true
  begin()
})

onBeforeUnmount(() => {
  alive = false
  teardown()
})

watch(
  motion,
  (value) => {
    if (!alive) return
    if (value === 'off') teardown()
    else begin()
  },
  { flush: 'sync' },
)

/* The next picture is drawn in the new colours, ink already in the water too. */
watch(appearance, () => {
  if (stop) colours = readInkColours(document.documentElement) ?? colours
})

/**
 * Times water and ink on the smallest tank. readPixels is what makes the
 * browser wait for the graphics card; without it only the asking is timed.
 */
function timeDevice(gl: WebGL2RenderingContext, ink: TankColours): Timing {
  const width = window.innerWidth
  const height = window.innerHeight
  const devicePixelRatio = window.devicePixelRatio
  const [w, h] = pictureSize(0, width, height, devicePixelRatio)
  const effort = { turns: 4, between: LEVELS[0].between, rich: 1 }
  /* One picture per drop: the drawing is to be timed, not the memory. */
  const tank = createTank(gl, width / height, { ...LEVELS[0], shares: 1 })

  const pixel = new Uint8Array(4)
  const settle = () => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
  }
  const time = (times: number, work: () => void) => {
    settle()
    const from = performance.now()
    for (let i = 0; i < times; i++) work()
    tank.draw(8, 8, ink, effort)
    settle()
    return (performance.now() - from) / times
  }
  const flow = () => tank.step(0.011)
  const paint = () => tank.draw(w, h, ink, effort)

  try {
    tank.drop({ x: 0, radius: 0.07, speed: 0.8, seed: 1 })
    time(3, () => {
      flow()
      paint()
    })
    return {
      water: Math.min(time(4, flow), time(4, flow)),
      ink: Math.min(time(4, paint), time(4, paint)),
      width,
      height,
      devicePixelRatio,
    }
  } finally {
    tank.free()
  }
}

function start() {
  const element = canvas.value
  if (!element || !window.innerWidth || !window.innerHeight) return giveUp()

  /* Colours before context: a background whose ink we cannot name is one we
     should not draw, and the still ground is already correct. */
  colours = readInkColours(document.documentElement)
  if (!colours) return giveUp()

  /* Ask on a throwaway canvas first; capability.ts says why. */
  if (!webglAvailable()) return giveUp()
  const gl = element.getContext('webgl2', {
    alpha: false,
    antialias: false,
    powerPreference: 'high-performance',
  })
  if (!gl) return giveUp()

  const events = new AbortController()
  let frame = 0
  let tank: Tank | null = null

  stop = () => {
    events.abort()
    cancelAnimationFrame(frame)
    tank?.free()
    tank = null
    gl.getExtension('WEBGL_lose_context')?.loseContext()
  }

  element.addEventListener('webglcontextlost', giveUp, { signal: events.signal })

  let aspect = window.innerWidth / window.innerHeight
  let governor: ReturnType<typeof createGovernor>
  try {
    governor = createGovernor(chooseLevel(timeDevice(gl, colours)))
    tank = createTank(gl, aspect, LEVELS[governor.level])
  } catch {
    return giveUp()
  }

  let clock = 0
  let nextDrop = 0.2
  let last = performance.now()
  let drawn = last
  let pending = 0

  function refill() {
    tank?.free()
    tank = createTank(gl!, aspect, LEVELS[governor.level])
  }

  function pour() {
    const side = Math.random() < 0.5 ? -1 : 1
    const x = 0.12 + Math.random() * 0.6 - side * 0.08
    tank!.drop({
      x: (x - 0.5) * aspect,
      radius: (aspect < 0.8 ? 0.054 : 0.066) + Math.random() * 0.01,
      speed: 0.85,
      seed: Math.floor(Math.random() * 1e6),
    })
    nextDrop = clock + 9 + Math.random() * 7
  }

  function render(now: number) {
    const passed = now - last
    last = now
    const width = window.innerWidth
    const height = window.innerHeight
    if (!width || !height) {
      drawn = now
      return
    }

    pending += Math.min(passed / 1000, 0.05)
    if (pending < PACES[governor.pace].gap) return
    const delta = Math.min(pending, LONGEST_STEP)
    pending = 0
    clock += delta

    /* The tank is as wide as the screen. A turned phone gets a new one. */
    if (Math.abs(width / height - aspect) > 0.15) {
      aspect = width / height
      refill()
    }

    const verdict = governor.observe(clock, now - drawn)
    drawn = now
    if (verdict === 'give up') return giveUp()

    /* A finer or coarser tank starts empty. Swapping it with ink inside would be
       a restart in plain sight, so no drop falls until the water is clear. */
    const clearing = verdict === 'coarser level'
    if (clearing && tank!.empty()) {
      governor.stepDown(clock)
      refill()
      nextDrop = clock + 0.3
    }
    if (clock > nextDrop && !clearing) pour()

    tank!.step(delta * SLOW)

    const [w, h] = pictureSize(governor.level, width, height, window.devicePixelRatio)
    if (element!.width !== w) element!.width = w
    if (element!.height !== h) element!.height = h
    if (gl!.drawingBufferWidth !== w || gl!.drawingBufferHeight !== h) return giveUp()
    tank!.draw(w, h, colours!, effortOf(governor.level, governor.pace))

    /* Announced only once the first frame is actually on screen. Until then the
       page is in its still state, which is a correct page. */
    setBackgroundRunning(true)
  }

  function loop(now: number) {
    try {
      render(now)
    } catch {
      return giveUp()
    }
    if (!events.signal.aborted) frame = requestAnimationFrame(loop)
  }

  /* Time in a hidden tab counts neither for the drops nor for the budget. */
  function onVisibility() {
    cancelAnimationFrame(frame)
    if (document.hidden) return
    last = drawn = performance.now()
    frame = requestAnimationFrame(loop)
  }
  document.addEventListener('visibilitychange', onVisibility, { signal: events.signal })
  onVisibility()
}
</script>
