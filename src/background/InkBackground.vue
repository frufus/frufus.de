<template>
  <canvas v-if="mounted" ref="canvas" class="site-background" aria-hidden="true"></canvas>
</template>

<script setup lang="ts">
import * as THREE from 'three'
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

import { appearance } from '@/appearance/useAppearance'
import { webglAvailable } from '@/background/capability'
import { backgroundLost, setBackgroundLost, setBackgroundRunning } from '@/background/state'
import { chooseLevel, isOverBudget, LEVELS, stepDown } from '@/background/budget'
import { entryFor, nextDropDelay, placeDrop, TOP_ENTRY, type Span } from '@/background/dropPlacement'
import { readInkColours } from '@/background/inkColours'
import { motion } from '@/motion/useMotion'
import { FluidSimulation } from '@/simulation/FluidSimulation'

/*
 * Ink dropped into water, ported from the `ink` project. Two things are
 * different here, and both are the point:
 *
 *   - Its colours come from design tokens, so it repaints with the appearance
 *     like every other surface.
 *   - It is a capability that may be absent. Nothing below assumes it will run;
 *     every path that cannot run ends with the still ground on screen and a
 *     complete page, never a blank one.
 */

const canvas = ref<HTMLCanvasElement | null>(null)
const mounted = ref(false)

let renderer: THREE.WebGLRenderer | null = null
let simulation: FluidSimulation | null = null
let frame = 0
let stop: (() => void) | null = null

function teardown() {
  cancelAnimationFrame(frame)
  stop?.()
  stop = null
  renderer?.dispose()
  renderer = null
  simulation = null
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
  /* The canvas is created by the render above; wait for it to exist. */
  requestAnimationFrame(() => {
    if (alive && motion.value === 'on' && !renderer) start()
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

watch(appearance, () => {
  const colours = simulation && canvas.value ? readInkColours(document.documentElement) : null
  if (colours && simulation) simulation.setInkColours(colours.thin, colours.core)
})

function start() {
  const element = canvas.value
  if (!element) return giveUp()

  /* Colours before context: a background whose ink we cannot name is one we
     should not draw, and the still ground is already correct. */
  const colours = readInkColours(document.documentElement)
  if (!colours) return giveUp()

  let level = chooseLevel({
    width: window.innerWidth,
    height: window.innerHeight,
    devicePixelRatio: window.devicePixelRatio,
    deviceMemory: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
    hardwareConcurrency: navigator.hardwareConcurrency,
  })

  /* Ask on a throwaway canvas first; capability.ts says why. */
  if (!webglAvailable()) return giveUp()

  try {
    renderer = new THREE.WebGLRenderer({ canvas: element, alpha: true, antialias: false })
  } catch {
    return giveUp()
  }
  if (!renderer) return giveUp()

  const onContextLost = (event: Event) => {
    event.preventDefault()
    giveUp()
  }
  element.addEventListener('webglcontextlost', onContextLost)

  const build = () => {
    const { simulation: sim, dye, pixelRatio } = LEVELS[level]
    renderer!.setSize(window.innerWidth, window.innerHeight)
    renderer!.setPixelRatio(Math.min(window.devicePixelRatio, pixelRatio))
    simulation = new FluidSimulation(renderer!, window.innerWidth, window.innerHeight, sim, dye)
    simulation.setInkColours(colours.thin, colours.core)
  }

  build()

  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), simulation!.displayMat)
  scene.add(quad)

  const onResize = () => {
    if (!renderer || !simulation) return
    renderer.setSize(window.innerWidth, window.innerHeight)
    simulation.splatMat.uniforms.u_aspectRatio.value = window.innerWidth / window.innerHeight
    measureReadingEdge()
    measureWaterline()
    measureName()
  }
  window.addEventListener('resize', onResize)

  stop = () => {
    element.removeEventListener('webglcontextlost', onContextLost)
    window.removeEventListener('resize', onResize)
  }

  /* --- drops ----------------------------------------------------------- */

  interface Drop {
    x: number
    timer: number
    duration: number
    headDuration: number
    strength: number
    size: number
    drift: number
    /** Where the head goes in, in simulation units. */
    headY: number
    /** Whether a strand hangs from the top edge down to a head in the water. */
    strand: boolean
    /** Where the strand and the thread leave the top edge. */
    threadX: number
    /** Down to this height the strand hangs straight below threadX; below it,
        it slants to the head. */
    knee: number
    /** Whether the strand continues from the knee to the head. */
    slant: boolean
  }

  /*
   * The Vector3 handed to splat() below is dye DENSITY, not colour: the
   * simulation carries a scalar amount of ink and the display shader decides
   * what that amount looks like, from the tokens. Three equal components are
   * how the sketch expressed one number; they are not a grey.
   */
  const drops: Drop[] = []
  let clock = 0
  let nextDrop = 0.4
  let dropsSoFar = 0

  /*
   * The reading column's right edge, measured from the rendered page rather
   * than assumed, and measured again on resize. Null below 48rem, where the
   * column is the whole width and a drop crossing the text is the concept.
   * Read here and on resize only: a layout read inside the frame loop would
   * force a reflow every frame.
   */
  const wideQuery = window.matchMedia('(min-width: 48rem)')
  let readingEdge: number | null = null
  const measureReadingEdge = () => {
    const column = document.querySelector('[data-reading-edge]')
    readingEdge = wideQuery.matches && column ? column.getBoundingClientRect().right : null
  }
  measureReadingEdge()

  /*
   * Where a head opens, measured the same way and for the same reason: below
   * the waterline on a wide screen, where the column leaves the water free;
   * below the links on a phone, where the column is the whole width and the
   * only free water is under it.
   */
  let entry = entryFor(null, window.innerHeight)
  /* The line itself, in simulation units. */
  let waterline = TOP_ENTRY
  const measureWaterline = () => {
    const below = wideQuery.matches
      ? document.querySelector('[data-waterline]')?.getBoundingClientRect().top
      : document.querySelector('[data-reading-edge]')?.getBoundingClientRect().bottom
    entry = entryFor(below ?? null, window.innerHeight)
    const line = document.querySelector('[data-waterline]')?.getBoundingClientRect().top
    waterline = line && line > 0 ? 1 - line / window.innerHeight : TOP_ENTRY
  }
  measureWaterline()

  /* The name's rendered text, not its box: the box runs the column's width.
     Measured again at each drop, because the display face may arrive after
     mount and set the name narrower than the fallback did. */
  let name: Span | null = null
  /* Where the name's text ends, in simulation units: the knee of a name drop's
     strand, below which it slants to its head. */
  let nameBottom = TOP_ENTRY
  const measureName = () => {
    const heading = document.querySelector('[data-ink-name]')
    if (!heading) return void (name = null)
    const range = document.createRange()
    range.selectNodeContents(heading)
    const box = range.getBoundingClientRect()
    name = box.width > 0 ? { left: box.left, right: box.right } : null
    nameBottom = box.width > 0 ? Math.min(TOP_ENTRY, 1 - box.bottom / window.innerHeight) : TOP_ENTRY
  }
  measureName()

  const spawn = () => {
    measureName()
    const placement = placeDrop({ width: window.innerWidth, readingEdge, name, index: dropsSoFar })
    const { x, drift, threadX } = placement
    drops.push({
      /* On a phone the head opens below the links, so a strand down to it would
         hang across the sentence and every row: there it stops at the line,
         in the air, and the head appears under the links on its own. */
      knee: !wideQuery.matches
        ? Math.min(TOP_ENTRY, waterline)
        : placement.kind === 'name' ? Math.max(nameBottom, entry.head) : entry.head,
      slant: wideQuery.matches,
      headY: entry.head,
      strand: entry.head < TOP_ENTRY,
      threadX,
      x,
      timer: 0,
      duration: 0.45 + Math.random() * 0.3,
      headDuration: 0.09 + Math.random() * 0.05,
      strength: 6 + Math.random() * 2.5,
      size: 0.0006 + Math.random() * 0.0005,
      drift,
    })
    dropsSoFar += 1
  }

  /* --- the loop -------------------------------------------------------- */

  const frames: number[] = []
  let last = performance.now()
  let running = false

  /*
   * Degrading in two stages, cheapest first.
   *
   * Dropping the pixel ratio costs nothing visually here — the ink has no edges
   * to soften — and, crucially, keeps the simulation alive. Rebuilding the grids
   * is the second resort precisely because it starts the water empty: every
   * plume in it is lost, which a visitor reads as the effect breaking rather
   * than as the machine coping.
   *
   * The cooldown covers the frames right after a start or a rebuild, which are
   * slow for reasons that have nothing to do with the steady state.
   */
  const COOLDOWN_FRAMES = 90
  let cooldown = COOLDOWN_FRAMES
  let loweredPixelRatio = false

  const animate = () => {
    if (!renderer || !simulation) return

    const now = performance.now()
    const delta = Math.min((now - last) / 1000, 0.033)
    frames.push(now - last)
    if (frames.length > 180) frames.shift()
    last = now

    if (cooldown > 0) {
      cooldown -= 1
      frames.length = 0
    } else if (isOverBudget(frames)) {
      frames.length = 0
      cooldown = COOLDOWN_FRAMES

      if (!loweredPixelRatio) {
        loweredPixelRatio = true
        renderer.setPixelRatio(1)
      } else {
        const next = stepDown(level)
        if (next === null) return giveUp()
        level = next
        build()
        quad.material = simulation.displayMat
      }

      return void (frame = requestAnimationFrame(animate))
    }

    clock += delta

    if (clock > nextDrop) {
      spawn()
      nextDrop = clock + nextDropDelay(dropsSoFar)
    }

    for (let i = drops.length - 1; i >= 0; i--) {
      const drop = drops[i]
      drop.timer += delta
      if (drop.timer > drop.duration) {
        drops.splice(i, 1)
        continue
      }

      const x = drop.x + drop.drift * drop.timer
      const lateral = drop.drift * drop.strength * 3

      /* A head that opens in the water was never seen falling, so the path it
         came down is drawn as a strand for as long as the drop lasts: thin ink
         between the top edge and the head, sinking slowly. It is what makes
         the first ink read as a drop rather than a stain. */
      if (drop.strand) {
        const fade = 1 - drop.timer / drop.duration
        for (let k = 0; k < 4; k++) {
          /* Half the strand hangs straight from the top edge to the knee, half
             slants from the knee to the head; for a drop beside the column the
             two are one vertical line. */
          const along = Math.random()
          const straight = k % 2 === 0 || !drop.slant
          simulation.splat(
            (straight ? drop.threadX : drop.x + (drop.threadX - drop.x) * along) + (Math.random() - 0.5) * 0.002,
            straight ? drop.knee + along * (TOP_ENTRY - drop.knee) : drop.headY + along * (drop.knee - drop.headY),
            0,
            -drop.strength * 0.03 * delta,
            new THREE.Vector3(0.2 * fade, 0.2 * fade, 0.2 * fade),
            drop.size * 0.015,
          )
        }
      }

      if (drop.timer < drop.headDuration) {
        for (let k = 0; k < 2; k++) {
          simulation.splat(
            x + (Math.random() - 0.5) * 0.012,
            drop.headY + (Math.random() - 0.5) * 0.006,
            (lateral + (Math.random() - 0.5) * 1.6) * delta,
            -drop.strength * (0.8 + Math.random() * 0.4) * delta,
            new THREE.Vector3(0.35, 0.35, 0.35),
            drop.size * (0.6 + Math.random() * 0.8),
          )
        }
      } else {
        const fade = 1 - (drop.timer - drop.headDuration) / (drop.duration - drop.headDuration)
        simulation.splat(
          drop.threadX + drop.drift * drop.timer + (Math.random() - 0.5) * 0.002,
          entry.thread,
          (lateral * 0.3 + (Math.random() - 0.5) * 0.2) * delta,
          -drop.strength * 0.08 * delta,
          new THREE.Vector3(0.22 * fade, 0.22 * fade, 0.22 * fade),
          drop.size * 0.1,
        )
      }
    }

    /* A light drift, wandering slowly, so plumes lean differently
       depending on when they land. */
    simulation.wind = 0.07 + 0.08 * Math.sin(clock * 0.31) + 0.05 * Math.sin(clock * 0.83 + 1.7)

    /* Slight slow motion: the sketch's macro-footage feel. */
    simulation.step(delta * 0.55)
    simulation.displayMat.uniforms.u_texture.value = simulation.density.read.texture

    renderer.setRenderTarget(null)
    renderer.clear()
    renderer.render(scene, camera)

    /* Announced only once the first frame is actually on screen. Until then the
       page is in its still state, which is a correct page. */
    if (!running) {
      running = true
      setBackgroundRunning(true)
    }

    frame = requestAnimationFrame(animate)
  }

  frame = requestAnimationFrame(animate)
}
</script>
