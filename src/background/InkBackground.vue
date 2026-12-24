<template>
  <!-- Unseen until there is a picture: an empty canvas is black, whatever the appearance. -->
  <canvas
    v-if="mounted"
    :key="attempt"
    ref="canvas"
    class="site-background"
    :style="{ visibility: backgroundRunning ? 'visible' : 'hidden' }"
    aria-hidden="true"
  ></canvas>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

import { appearance } from '@/appearance/useAppearance'
import {
  chooseLevel,
  createGovernor,
  effortOf,
  finestEffort,
  LEVELS,
  PACES,
  pictureSize,
  type Timing,
} from '@/background/budget'
import { webglAvailable } from '@/background/capability'
import { readInkColours } from '@/background/inkColours'
import { approach, watchLens, WHOLE } from '@/background/lens'
import { band, watchRows } from '@/background/parting'
import {
  backgroundLost,
  backgroundRunning,
  setBackgroundLost,
  setBackgroundRunning,
  setLook,
} from '@/background/state'
import { motion, motionChosen } from '@/motion/useMotion'
import { openEngine, type AnyTank, type Engine } from '@/simulation/engine'
import type { Effort, TankColours } from '@/simulation/tank'

/*
 * Ink dropped into water. The tank is a simulation of the real thing, on WebGPU
 * or on WebGL 2 (src/simulation/engine.ts decides); this file pours a drop every nine to sixteen seconds, keeps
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
/* How often a drop comes as twins: rarely enough to be a find. */
const TWINS = 0.12
/* The longest step the ink takes at once, in seconds. */
const LONGEST_STEP = 0.04

const canvas = ref<HTMLCanvasElement | null>(null)
const mounted = ref(false)
/* A canvas belongs to the first technique that used it; a second try needs a new one. */
const attempt = ref(0)

let colours: TankColours | null = null
let stop: (() => void) | null = null

/** What the running simulation lets others do with its time. */
interface Hold {
  /** Stops it where it is; false when there is nothing worth keeping. */
  hold(): boolean
  /** Shows the held picture in new colours. */
  recolour(): void
  resume(): void
}
let running: Hold | null = null

function teardown() {
  stop?.()
  stop = null
  running = null
  mounted.value = false
  setBackgroundRunning(false)
  setLook('none')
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
 * WebGPU is young, and a driver that fails on it may do well on WebGL. So when it
 * fails, or turns out too slow, the ink starts once more without it; only when
 * that fails too is it over.
 */
let withoutWebGPU = false

function fail(engine: Engine | null) {
  if (engine?.name !== 'webgpu' || withoutWebGPU) return giveUp()
  withoutWebGPU = true
  teardown()
  begin()
}

/*
 * Motion off is not "slower", it is no frames at all. Who asked for it decides what
 * remains.
 *
 * The reader's own press stops time: the ink stays as it is, and goes on from there.
 * The system's reduced-motion setting, or a pause remembered from an earlier visit,
 * leaves the still ground: nobody chose that moment, and ink that happened to stand in
 * the text would stand there for good.
 */
let alive = false

function begin() {
  if (motion.value !== 'on' || mounted.value || backgroundLost.value) return
  attempt.value += 1
  mounted.value = true
  /* The canvas is created by the render above; wait for it to exist. A page in
     a hidden tab gets no frame, so nothing is timed before anyone looks. */
  requestAnimationFrame(() => {
    if (alive && motion.value === 'on' && !stop) void start()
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
    if (value === 'on') {
      if (running && mounted.value) running.resume()
      else begin()
    } else if (!motionChosen() || !running?.hold()) {
      teardown()
    }
  },
  { flush: 'sync' },
)

/* The next picture is drawn in the new colours, ink already in the water too. */
watch(appearance, () => {
  if (!stop) return
  colours = readInkColours(document.documentElement) ?? colours
  running?.recolour()
})

/** Times water and ink on the smallest tank. */
async function timeDevice(engine: Engine, ink: TankColours): Promise<Timing> {
  const width = window.innerWidth
  const height = window.innerHeight
  const devicePixelRatio = window.devicePixelRatio
  const [w, h] = pictureSize(0, width, height, devicePixelRatio)
  const effort = { turns: 4, between: LEVELS[0].between, rich: 1 }
  /* One picture per drop: the drawing is to be timed, not the memory. */
  const tank = await engine.create(width / height, { ...LEVELS[0], shares: 1 })

  const time = (times: number, work: () => void) =>
    engine.measure(() => {
      for (let i = 0; i < times; i++) work()
      tank.draw(8, 8, ink, effort)
    })
  const cost = async (work: () => void) => {
    const few = Math.min(await time(4, work), await time(4, work))
    /* A graphics card that has just been idle runs slowly. WebGPU hands it the work
       all at once, so a longer piece is what gets it up to speed. */
    if (engine.name === 'webgl' || few > 40) return few / 4
    return Math.min(await time(16, work), await time(16, work)) / 16
  }
  const flow = () => tank.step(0.011)
  const paint = () => tank.draw(w, h, ink, effort)

  try {
    tank.drop({ x: 0, radius: 0.07, speed: 0.8, seed: 1 })
    await time(3, () => {
      flow()
      paint()
    })
    return {
      water: await cost(flow),
      ink: await cost(paint),
      width,
      height,
      devicePixelRatio,
    }
  } finally {
    tank.free()
  }
}

async function start() {
  const element = canvas.value
  if (!element || !window.innerWidth || !window.innerHeight) return giveUp()

  /* Colours before context: a background whose ink we cannot name is one we
     should not draw, and the still ground is already correct. */
  colours = readInkColours(document.documentElement)
  if (!colours) return giveUp()

  /* Ask on a throwaway canvas first; capability.ts says why. */
  if (!webglAvailable()) return giveUp()

  const events = new AbortController()
  const { signal } = events
  let frame = 0
  let engine: Engine | null = null
  let tank: AnyTank | null = null

  stop = () => {
    events.abort()
    cancelAnimationFrame(frame)
    tank?.free()
    tank = null
    engine?.free()
  }

  /* Whatever goes wrong after someone else has already stopped this is no news. */
  const failed = () => {
    if (!signal.aborted) fail(engine)
  }

  let aspect = window.innerWidth / window.innerHeight
  let governor: ReturnType<typeof createGovernor>
  try {
    const opened = await openEngine(element, failed, { webgpu: !withoutWebGPU })
    if (signal.aborted) return opened?.free()
    if (!opened) return giveUp()
    engine = opened
    const choice = chooseLevel(await timeDevice(opened, colours))
    if (signal.aborted) return
    governor = createGovernor(choice)
    await refill()
  } catch {
    return failed()
  }
  if (signal.aborted) return
  engine.show()

  /* Puts a fresh tank in place of the old one. Until it is there, the canvas keeps
     its last picture. */
  async function refill() {
    tank?.free()
    tank = null
    const made = await engine!.create(aspect, LEVELS[governor.level])
    if (signal.aborted) return made.free()
    tank = made
  }

  watchRows(signal)

  let clock = 0
  let nextDrop = 0.2
  let last = performance.now()
  let drawn = last
  let pending = 0

  function pour() {
    const room = tank!.room?.() ?? 1
    /* Only after twins can a drop be due while all of them are still to be seen. */
    if (room === 0) return
    const side = Math.random() < 0.5 ? -1 : 1
    const x = 0.12 + Math.random() * 0.6 - side * 0.08
    const drop = {
      x: (x - 0.5) * aspect,
      radius: (aspect < 0.8 ? 0.054 : 0.066) + Math.random() * 0.01,
      speed: 0.85,
      seed: Math.floor(Math.random() * 1e6),
    }
    nextDrop = clock + 9 + Math.random() * 7
    if (tank!.twins && room >= 3 && Math.random() < TWINS) {
      /* Both in sight, and together not much more ink than one drop. */
      const reach = Math.max(0, aspect / 2 - 0.17)
      tank!.twins(
        {
          ...drop,
          x: Math.max(-reach, Math.min(reach, drop.x)),
          radius: drop.radius * 0.82,
        },
        0.19,
      )
      nextDrop += 5
    } else {
      tank!.drop(drop)
    }
  }

  /** Draws the ink as it is. False when the canvas cannot have its size. */
  function paint(effort: Effort): boolean {
    const { innerWidth, innerHeight, devicePixelRatio } = window
    const [w, h] = pictureSize(governor.level, innerWidth, innerHeight, devicePixelRatio)
    if (element!.width !== w) element!.width = w
    if (element!.height !== h) element!.height = h
    if (!engine!.fits(w, h)) return false
    tank!.draw(w, h, colours!, effort)
    engine!.sent()
    return true
  }

  function render(now: number) {
    const passed = now - last
    last = now
    const width = window.innerWidth
    const height = window.innerHeight
    if (!width || !height || !tank) {
      drawn = now
      return
    }

    pending += Math.min(passed / 1000, 0.05)
    if (pending < PACES[governor.pace].gap || engine!.busy()) return
    const delta = Math.min(pending, LONGEST_STEP)
    pending = 0
    clock += delta

    /* The tank is as wide as the screen. A turned phone gets a new one. */
    if (Math.abs(width / height - aspect) > 0.15) {
      aspect = width / height
      refill().catch(failed)
      return
    }

    const verdict = governor.observe(clock, now - drawn)
    drawn = now
    if (verdict === 'give up') return failed()

    /* A finer or coarser tank starts empty. Swapping it with ink inside would be
       a restart in plain sight, so no drop falls until the water is clear. */
    const clearing = verdict === 'coarser level'
    if (clearing && tank.empty()) {
      governor.stepDown(clock)
      nextDrop = clock + 0.3
      refill().catch(failed)
      return
    }
    if (clock > nextDrop && !clearing) pour()

    tank.part?.(band(element!, aspect))
    tank.step(delta * SLOW)

    if (!paint(effortOf(governor.level, governor.pace))) return failed()

    /* Announced only once the first frame is actually on screen. Until then the
       page is in its still state, which is a correct page. */
    setBackgroundRunning(true)
  }

  function loop(now: number) {
    try {
      render(now)
    } catch {
      return failed()
    }
    if (!signal.aborted) frame = requestAnimationFrame(loop)
  }

  /* Held still. A settled drop is drawn in thirds, so three pictures bring all of it
     to the same moment, and there is time to draw it as finely as the level goes. */
  let held: AbortController | null = null
  let owing = 0

  /* Where the reader looks, and where they are on the way to. */
  let camera = WHOLE
  let goal = WHOLE
  let movedAt = 0

  function lookThrough() {
    camera = approach(camera, goal, 0.24)
    const [w, h] = [element!.width, element!.height]
    const resting = camera === goal && performance.now() - movedAt > 140
    const done = tank!.closeUp!(w, h, colours!, camera, resting)
    engine!.sent()
    return done && resting
  }

  function settle() {
    if (signal.aborted || !tank || !window.innerWidth || !window.innerHeight) return
    try {
      if (owing === 0) {
        if (engine!.busy() || !lookThrough()) frame = requestAnimationFrame(settle)
        return
      }
      if (!engine!.busy()) {
        if (!paint(finestEffort(governor.level))) return failed()
        owing -= 1
      }
    } catch {
      return failed()
    }
    if (owing > 0 || goal !== WHOLE) frame = requestAnimationFrame(settle)
  }

  function redraw() {
    if (!held || document.hidden) return
    cancelAnimationFrame(frame)
    owing = 3
    frame = requestAnimationFrame(settle)
  }

  /** New colours need no new ink, whatever is being looked at. */
  function recolour() {
    if (goal === WHOLE && camera === WHOLE) return redraw()
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(settle)
  }

  /* What is seen close up was drawn for the old size: back to the whole of it. */
  function resized() {
    if (!held) return
    camera = goal = WHOLE
    setLook('whole')
    redraw()
  }
  window.addEventListener('resize', resized, { signal })

  function watchCamera(until: AbortSignal) {
    if (!tank?.closeUp) return
    const stage = element!.closest<HTMLElement>('.site')!
    setLook('whole')
    const ratio = () => window.innerWidth / window.innerHeight
    watchLens(
      stage,
      element!,
      until,
      ratio,
      () => goal,
      (next, atOnce) => {
        goal = next.zoom === 1 ? WHOLE : next
        if (atOnce) camera = goal
        movedAt = performance.now()
        setLook(goal === WHOLE ? 'whole' : 'close')
        cancelAnimationFrame(frame)
        frame = requestAnimationFrame(settle)
      },
    )
  }
  running = {
    hold() {
      if (!tank || tank.empty()) return false
      held = new AbortController()
      signal.addEventListener('abort', () => held?.abort())
      watchCamera(held.signal)
      redraw()
      return true
    },
    recolour,
    resume() {
      held?.abort()
      held = null
      camera = goal = WHOLE
      setLook('none')
      onVisibility()
    },
  }

  /* Time in a hidden tab counts neither for the drops nor for the budget. */
  function onVisibility() {
    cancelAnimationFrame(frame)
    if (document.hidden) return
    if (held) return recolour()
    last = drawn = performance.now()
    frame = requestAnimationFrame(loop)
  }
  document.addEventListener('visibilitychange', onVisibility, { signal })
  onVisibility()
}
</script>
