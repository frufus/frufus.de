<template>
  <canvas v-if="mounted" ref="canvas" class="site-background" aria-hidden="true"></canvas>
</template>

<script setup lang="ts">
import * as THREE from 'three'
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

import { appearance } from '@/appearance/useAppearance'
import { setBackgroundRunning } from '@/background/state'
import { chooseLevel, isOverBudget, LEVELS, stepDown } from '@/background/budget'
import { entryFor, nextDropDelay, placeDrop } from '@/background/dropPlacement'
import { readInkColours } from '@/background/inkColours'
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

const reducedMotion =
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null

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

onMounted(() => {
  /* Reduced motion is not "slower". It is no frames at all. */
  if (reducedMotion?.matches) return

  mounted.value = true
  /* The canvas is created by the render above; wait for it to exist. */
  requestAnimationFrame(() => start())
})

onBeforeUnmount(teardown)

reducedMotion?.addEventListener('change', (event) => {
  if (event.matches) teardown()
})

watch(appearance, () => {
  const colours = simulation && canvas.value ? readInkColours(document.documentElement) : null
  if (colours && simulation) simulation.setInkColours(colours.thin, colours.core)
})

function webglAvailable(): boolean {
  try {
    const probe = document.createElement('canvas')
    const gl = probe.getContext('webgl2') ?? probe.getContext('webgl')
    if (!gl) return false
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return true
  } catch {
    return false
  }
}

function start() {
  const element = canvas.value
  if (!element) return teardown()

  /* Colours before context: a background whose ink we cannot name is one we
     should not draw, and the still ground is already correct. */
  const colours = readInkColours(document.documentElement)
  if (!colours) return teardown()

  let level = chooseLevel({
    width: window.innerWidth,
    height: window.innerHeight,
    devicePixelRatio: window.devicePixelRatio,
    deviceMemory: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
    hardwareConcurrency: navigator.hardwareConcurrency,
  })

  /*
   * Ask on a throwaway canvas first.
   *
   * three.js logs an error of its own before throwing when a context cannot be
   * created, so letting it find out leaves a red line in the console of every
   * visitor without WebGL — for a case the page handles perfectly. The probe
   * gets its own canvas because an element can only ever hold one context, and
   * releases it rather than holding one of the browser's few slots.
   */
  if (!webglAvailable()) return teardown()

  try {
    renderer = new THREE.WebGLRenderer({ canvas: element, alpha: true, antialias: false })
  } catch {
    return teardown()
  }
  if (!renderer) return teardown()

  const onContextLost = (event: Event) => {
    event.preventDefault()
    teardown()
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

  /* The waterline, measured the same way and for the same reason. */
  let entry = entryFor(null, window.innerHeight)
  const measureWaterline = () => {
    const line = document.querySelector('[data-waterline]')
    entry = entryFor(line ? line.getBoundingClientRect().top : null, window.innerHeight)
  }
  measureWaterline()

  const spawn = () => {
    const { x, drift } = placeDrop({ width: window.innerWidth, readingEdge })
    drops.push({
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
        if (next === null) return teardown()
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

      if (drop.timer < drop.headDuration) {
        for (let k = 0; k < 2; k++) {
          simulation.splat(
            x + (Math.random() - 0.5) * 0.012,
            entry.head + (Math.random() - 0.5) * 0.006,
            (lateral + (Math.random() - 0.5) * 1.6) * delta,
            -drop.strength * (0.8 + Math.random() * 0.4) * delta,
            new THREE.Vector3(0.35, 0.35, 0.35),
            drop.size * (0.6 + Math.random() * 0.8),
          )
        }
      } else {
        const fade = 1 - (drop.timer - drop.headDuration) / (drop.duration - drop.headDuration)
        simulation.splat(
          x + (Math.random() - 0.5) * 0.002,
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
