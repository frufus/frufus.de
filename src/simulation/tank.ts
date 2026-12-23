/*
 * A tank of water in three dimensions, and ink in it.
 *
 * This is the WebGL 2 version, for browsers without WebGPU. It is finished: it gets
 * fixes, no new features. Those go into webgpu/tank.ts.
 *
 * The water is an incompressible flow on a grid: advection, viscosity, pressure.
 * Ink is a body of heavier liquid, followed as many nested layers of equal
 * volume. The flow carries and stretches them; every piece of a layer keeps its
 * ink, so spread over more area it is paler. Darkness is the ink along the line
 * of sight. Specks inside a drop tell the water where the weight is.
 *
 * There is no blur, and nothing about a drop's shape depends on its age. The
 * only thing age decides is when its last traces are rinsed out, before its
 * place in memory is used again, and how much work its picture may cost.
 *
 * Unit: screen height. y = 0 is the bottom edge of the screen, 1 the top; the
 * tank is a little larger than the screen on every side.
 */
import {
  COVER,
  tankShaders,
  VERSION,
  type Grid,
  type Layout,
  type ProgramName,
  type Source,
  type Vec3,
} from './shaders'

/** What the water and the ink are made of; the finer, the dearer. */
export interface TankDetail {
  /** Water cells per screen height. */
  flow: number
  /** Points of one ink layer, around and along the drop. */
  around: number
  along: number
  /** Layers stored per drop. */
  layers: number
  /** Specks per drop. */
  specks: number
  /** In how many parts a settled drop is renewed; one picture is kept for each. */
  shares: number
  /** Age in seconds from which a drop counts as fading and is drawn more coarsely. */
  keep: number
}

/** Gamma-encoded sRGB, 0 to 1. */
export interface TankColours {
  water: number[]
  thin: number[]
  core: number[]
}

export interface Drop {
  x: number
  /** Radius, if the drop were a ball. */
  radius: number
  speed: number
  seed: number
}

export interface Effort {
  /** How many drops are drawn afresh in this picture. */
  turns: number
  /** Layers drawn for each one stored. */
  between: number
  /** How many times more of them a young drop gets. */
  rich: number
}

export interface Tank {
  drop(drop: Drop): void
  step(seconds: number): void
  draw(width: number, height: number, colours: TankColours, effort: Effort): void
  /** Whether the water has cleared. */
  empty(): boolean
  free(): void
}

interface Program {
  program: WebGLProgram
  uniforms: Record<string, WebGLUniformLocation | null>
}

interface Target {
  texture: WebGLTexture
  frame: WebGLFramebuffer
  w: number
  h: number
}

/** Anything a pass can draw into. */
type Surface = Pick<Target, 'frame' | 'w' | 'h'>

/** The pictures of all drops, one per drop and share, in one texture array. */
interface Pictures {
  texture: WebGLTexture
  frames: WebGLFramebuffer[]
  w: number
  h: number
  /** Scale at which each one was drawn, and when. */
  scale: Float32Array
  drawn: Float64Array
}

/** How a new drop pushes the water it lands in. */
interface Push {
  origin: number[]
  uneven: number[]
  velocity: number[]
  spin: number[]
}

interface Slot {
  age: number
  volume: number
  /** Where the up to three pieces of the drop end, as shares of its volume. */
  cut: number[]
  push: Push | null
  /** Number of the last redraw; 0 is never. */
  seen: number
  /** Whether its picture is one whole, rather than one per share. */
  whole: boolean
  /** The share whose turn is next. */
  share: number
}

const MARGIN = 0.12
const FLOOR = -0.14
const TANK_HEIGHT = 1.46
const TANK_DEPTH = 0.5

const SLOTS = 4
const LIFE = 11.4
const SPECKS_WIDE = 1024
const LAYERS_WIDE = 8

const GRAVITY = 0.55
const VISCOSITY = 0.0001
const ABSORPTION = 75
const PRESSURE_ITERATIONS = 24
const STIR = 0.006
const UNEVEN = 0.13

/* Water moves smoothly and needs fewer steps than the ink in it. */
const WATER_STEP = 0.0095
/* While the newest drop is this young it moves fast and is drawn more often. */
const QUICK = 2.5
/* A drop younger than this is always drawn whole. */
const WHOLE = 1.2
/* Edge smoothing, in pixels. */
const SOFT = 0.12
/* Fewer layers do not show any more in ink that is fading out, but standing still
   between redraws does: it gets few layers, and two of its three shares at a time. */
const FADING_SHARES = 2
const FADING_BETWEEN = 3

/** What is left of a drop, by age: fresh water takes the last traces. */
export function remains(age: number): number {
  if (age > LIFE) return 0
  const t = Math.min(1, Math.max(0, (age - LIFE * 0.6) / (LIFE * 0.4)))
  return 1 - t ** 2 * (3 - 2 * t)
}

/**
 * Layers to draw for each one stored. Cheap where they show most: a young drop
 * covers few pixels, but its thin parts betray every single layer.
 */
export function layersBetween(age: number, { between, rich }: Effort): number {
  if (rich <= 1) return Math.max(1, Math.min(between, 2 + Math.floor(age * 3)))
  const more = Math.max(1, rich - ((rich - 1) * Math.max(0, age - 1)) / 3.5)
  return Math.max(1, Math.round(between * more))
}

/** Lays the slices of a grid out in a texture no larger than `max`. */
export function layOutGrid(size: Vec3, perHeight: number, max: number): Grid {
  const n = size.map((length) => Math.round(length * perHeight)) as Vec3
  let tx = Math.ceil(Math.sqrt((n[2] * n[1]) / n[0]))
  while (tx * n[0] > max) tx--
  const ty = Math.ceil(n[2] / tx)
  if (ty * n[1] > max) throw new Error('the tank does not fit into a texture')
  return {
    n,
    tx,
    w: tx * n[0],
    h: ty * n[1],
    d: n.map((cells, i) => size[i] / cells) as Vec3,
  }
}

/** Throws where the device cannot do it. What was allocated by then is released. */
export function createTank(
  gl: WebGL2RenderingContext,
  aspect: number,
  detail: TankDetail,
): Tank {
  if (!gl.getExtension('EXT_color_buffer_float'))
    throw new Error('no float render targets')

  const programs: WebGLProgram[] = []
  const shaders: WebGLShader[] = []
  const targets = new Set<Target>()
  const vertices = gl.createVertexArray()
  let pictures: Pictures | null = null

  function release(target: Target) {
    gl.deleteFramebuffer(target.frame)
    gl.deleteTexture(target.texture)
    targets.delete(target)
  }

  function releasePictures() {
    if (!pictures) return
    for (const frame of pictures.frames) gl.deleteFramebuffer(frame)
    gl.deleteTexture(pictures.texture)
    pictures = null
  }

  function free() {
    releasePictures()
    for (const target of targets) release(target)
    for (const program of programs.splice(0)) gl.deleteProgram(program)
    gl.deleteVertexArray(vertices)
  }

  try {
    return build()
  } catch (error) {
    free()
    throw error
  } finally {
    /* Once linked, the programs no longer need them. */
    for (const shader of shaders.splice(0)) gl.deleteShader(shader)
  }

  function build(): Tank {
    /* --- what goes where ------------------------------------------------- */

    const largest = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number
    const viewport = gl.getParameter(gl.MAX_VIEWPORT_DIMS) as Int32Array
    const smooth = Boolean(gl.getExtension('OES_texture_float_linear'))
    const blends32 = Boolean(gl.getExtension('EXT_float_blend'))

    const size: Vec3 = [aspect + 2 * MARGIN, TANK_HEIGHT, TANK_DEPTH]
    const grid = layOutGrid(size, detail.flow, largest)
    const quarter = Math.ceil(grid.n[0] / 4)
    const pressure: Grid = {
      ...grid,
      n: [quarter, grid.n[1], grid.n[2]],
      w: quarter * grid.tx,
    }

    const { around, along, layers, shares } = detail
    const specksHigh = Math.max(8, Math.round(detail.specks / SPECKS_WIDE))
    const specks = SPECKS_WIDE * specksHigh
    const layerRows = along * Math.ceil(layers / LAYERS_WIDE)
    const mapWide = Math.ceil(grid.n[0] / 2)
    const mapHigh = Math.ceil(grid.n[1] / 2)

    const layout: Layout = {
      water: grid,
      pressure,
      origin: [-aspect / 2 - MARGIN, FLOOR, -TANK_DEPTH / 2],
      size,
      slots: SLOTS,
      shares,
      life: LIFE,
      specksWide: SPECKS_WIDE,
      specksHigh,
      specks,
      around,
      along,
      layers,
      layersWide: LAYERS_WIDE,
      layerRows,
      mapWide,
      mapHigh,
      smooth,
    }

    /* --- WebGL, made bearable -------------------------------------------- */

    function compile(type: number, source: string): WebGLShader {
      const shader = gl.createShader(type)
      if (!shader) throw new Error('no shader')
      shaders.push(shader)
      gl.shaderSource(shader, VERSION + source)
      gl.compileShader(shader)
      return shader
    }

    const cover = compile(gl.VERTEX_SHADER, COVER)

    function link({ vertex, fragment }: Source): Program {
      const program = gl.createProgram()
      programs.push(program)
      const vs = vertex === undefined ? cover : compile(gl.VERTEX_SHADER, vertex)
      const fs = compile(gl.FRAGMENT_SHADER, fragment)
      gl.attachShader(program, vs)
      gl.attachShader(program, fs)
      gl.linkProgram(program)
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        const logs = [
          gl.getProgramInfoLog(program),
          gl.getShaderInfoLog(vs),
          gl.getShaderInfoLog(fs),
        ]
        throw new Error(logs.join('\n'))
      }
      const uniforms: Program['uniforms'] = {}
      const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) as number
      for (let i = 0; i < count; i++) {
        const name = gl.getActiveUniform(program, i)?.name
        if (name) uniforms[name] = gl.getUniformLocation(program, name)
      }
      return { program, uniforms }
    }

    function target(
      { w, h }: { w: number; h: number },
      format: number,
      filter: number = gl.NEAREST,
    ): Target {
      const fits = w > 0 && h > 0 && w <= largest && h <= largest
      if (!fits || w > viewport[0] || h > viewport[1])
        throw new Error('no such target size')
      const made: Target = {
        texture: gl.createTexture(),
        frame: gl.createFramebuffer(),
        w,
        h,
      }
      targets.add(made)
      gl.bindTexture(gl.TEXTURE_2D, made.texture)
      gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.bindFramebuffer(gl.FRAMEBUFFER, made.frame)
      gl.framebufferTexture2D(
        gl.FRAMEBUFFER,
        gl.COLOR_ATTACHMENT0,
        gl.TEXTURE_2D,
        made.texture,
        0,
      )
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
        throw new Error('incomplete render target')
      }
      wipe(made.frame)
      return made
    }

    function wipe(frame: WebGLFramebuffer) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
    }

    /** A target of the given size, kept for as long as the size stays. */
    function screenSized(old: Target | null, w: number, h: number): Target {
      if (old && old.w === w && old.h === h) return old
      if (old) release(old)
      return target({ w, h }, gl.R16F)
    }

    const cover3 = () => gl.drawArrays(gl.TRIANGLES, 0, 3)

    /**
     * One pass: textures and float uniforms by name, then `draw`. Without a
     * surface it goes to the screen, whose viewport is the caller's business.
     */
    function run(
      { program, uniforms }: Program,
      surface: Surface | null,
      textures: Record<string, Target>,
      values: Record<string, number | number[]>,
      draw: (uniforms: Program['uniforms']) => void = cover3,
    ) {
      gl.useProgram(program)
      Object.entries(textures).forEach(([name, { texture }], unit) => {
        gl.activeTexture(gl.TEXTURE0 + unit)
        gl.bindTexture(gl.TEXTURE_2D, texture)
        gl.uniform1i(uniforms[name], unit)
      })
      for (const [name, value] of Object.entries(values)) {
        const at = uniforms[name]
        if (typeof value === 'number') gl.uniform1f(at, value)
        else if (value.length === 2) gl.uniform2fv(at, value)
        else if (value.length === 3) gl.uniform3fv(at, value)
        else gl.uniform4fv(at, value)
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, surface ? surface.frame : null)
      if (surface) gl.viewport(0, 0, surface.w, surface.h)
      draw(uniforms)
    }

    function adding(draw: () => void) {
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE)
      draw()
      gl.disable(gl.BLEND)
    }

    const swap = (pair: Target[]) => pair.reverse()

    /* --- programs and memory --------------------------------------------- */

    const sources: Record<ProgramName, Source> = tankShaders(layout)
    const P = Object.fromEntries(
      Object.entries(sources).map(([name, source]) => [name, link(source)]),
    ) as Record<ProgramName, Program>

    const velocity = [0, 1, 2, 3].map(() => target(grid, gl.RGBA16F, gl.LINEAR))
    const weight = target(grid, gl.R16F, gl.LINEAR)
    const divergence = target(grid, gl.R32F)
    const packedDivergence = target(pressure, gl.RGBA32F)
    const pressures = [0, 1].map(() => target(pressure, gl.RGBA32F))
    const speckRows = { w: SPECKS_WIDE, h: specksHigh * SLOTS }
    const layerGrid = { w: around * LAYERS_WIDE, h: layerRows * SLOTS }
    const inkSpecks = [0, 1].map(() => target(speckRows, gl.RGBA32F))
    const inkLayers = [0, 1].map(() => target(layerGrid, gl.RGBA32F))
    const motion = target({ w: mapWide * 2, h: mapHigh * 2 }, gl.RGBA16F, gl.LINEAR)
    let light: Target | null = null
    let calmed: Target | null = null

    gl.bindVertexArray(vertices)
    gl.disable(gl.BLEND)

    const slots = Array.from({ length: SLOTS }, (): Slot => ({
      age: Infinity,
      volume: 0,
      cut: [1, 1, 1],
      push: null,
      seen: 0,
      whole: false,
      share: 0,
    }))
    const ages = () => slots.map((slot) => Math.min(slot.age, 1e9))
    let nextSlot = 0
    let clock = 0
    let owed = 0
    let redraws = 0
    let round = 0

    /* --- pouring --------------------------------------------------------- */

    function drop({ x, radius, speed, seed }: Drop) {
      let state = seed * 7919 + 13
      const random = () => {
        state = (state * 1103515245 + 12345) % 2147483648
        return state / 2147483648
      }
      const either = () => random() * 2 - 1
      random()
      random()

      /* One body, or two or three that fell together; long, round or flat;
         upright or slanting. */
      const count = random() < 0.5 ? 1 : random() < 0.65 ? 2 : 3
      const parts = Array.from({ length: count }, (_, k) =>
        k ? 0.18 + 0.5 * random() : 1,
      )
      const total = parts.reduce((a, b) => a + b, 0)
      const centres: number[][] = []
      const shapes: number[][] = []
      const uneven: number[][] = []
      const cut: number[] = []
      let sum = 0
      let lowest = Infinity

      for (let k = 0; k < 3; k++) {
        const share = parts[Math.min(k, count - 1)] / total
        const long = Math.exp(either() * 0.75)
        const extent = (radius * Math.cbrt(share)) / Math.cbrt(long)
        const tilt = either() * (long > 1 ? 1.1 : 0.6)
        if (k < count) sum += share
        cut.push(k < count - 1 ? sum : 1)
        const half = extent * Math.max(1, long) * 1.2
        const angle = random() * 6.283
        const away = k ? radius * (0.7 + 0.7 * random()) : 0
        centres.push([
          x + Math.cos(angle) * away,
          k ? either() * radius * 0.8 : 0,
          Math.sin(angle) * away * 0.6,
          0,
        ])
        shapes.push([extent, long, tilt, random() * 6.283])
        uneven.push([
          UNEVEN * (0.6 + 0.9 * random()),
          random() * 6.28,
          random() * 6.28,
          random() * 6.28,
        ])
        if (k < count) lowest = Math.min(lowest, centres[k][1] - half)
      }
      for (const centre of centres) centre[1] += 1.01 - lowest

      const pour = (program: Program, into: Target, w: number, rows: number) =>
        run(program, into, {}, { uSeed: seed % 65521, uCut: cut }, (uniforms) => {
          gl.uniform4fv(uniforms['uC[0]'], centres.flat())
          gl.uniform4fv(uniforms['uE[0]'], shapes.flat())
          gl.uniform4fv(uniforms['uS[0]'], uneven.flat())
          gl.uniform1i(uniforms.uRow, nextSlot * rows)
          gl.viewport(0, nextSlot * rows, w, rows)
          gl.enable(gl.SCISSOR_TEST)
          gl.scissor(0, nextSlot * rows, w, rows)
          cover3()
          gl.disable(gl.SCISSOR_TEST)
        })
      pour(P.fill, inkSpecks[0], SPECKS_WIDE, specksHigh)
      pour(P.wrap, inkLayers[0], layerGrid.w, layerRows)

      const fall = speed * (0.55 + 0.75 * random())
      const aside = either() * 0.45
      slots[nextSlot] = {
        age: 0,
        volume: 4.18879 * radius ** 3 * 1.3,
        cut,
        push: {
          origin: centres[0].slice(0, 3),
          uneven: uneven[0],
          velocity: [aside * fall, -fall, either() * 0.25 * fall],
          spin: [either() * 3, either() * 4, either() * 3],
        },
        seen: 0,
        whole: false,
        share: 0,
      }
      nextSlot = (nextSlot + 1) % SLOTS
    }

    /* --- moving ---------------------------------------------------------- */

    /** Weighs the ink into the water's cells, each drop by its factor. */
    function weigh(factor: (slot: Slot) => number) {
      const cell = grid.d[0] * grid.d[1] * grid.d[2]
      const each = slots.map((slot) => (factor(slot) * slot.volume) / specks / cell)
      wipe(weight.frame)
      run(P.weigh, weight, { uQ: inkSpecks[0] }, {}, (uniforms) => {
        gl.uniform1fv(uniforms['uT[0]'], ages())
        gl.uniform1fv(uniforms['uM[0]'], each)
        adding(() =>
          each.forEach((value, i) => {
            if (value > 0) gl.drawArrays(gl.POINTS, i * specks, specks)
          }),
        )
      })
    }

    function moveWater(dt: number) {
      const [now, forth, home, next] = velocity
      run(P.advect, forth, { uV: now, uQ: now }, { dt })
      run(P.advect, home, { uV: now, uQ: forth }, { dt: -dt })
      run(P.correct, next, { uV: now, uQ: now, uF: forth, uB: home }, { dt })

      for (const slot of slots) {
        if (!slot.push) continue
        const { origin, uneven, velocity: uU, spin } = slot.push
        slot.push = null
        weigh((other) => (other === slot ? 1 : 0))
        run(P.stir, forth, { uV: next }, { uS: uneven, uA: STIR })
        run(P.pour, next, { uV: forth, uD: weight }, { uU, uW: spin, uO: origin })
      }

      weigh((slot) => remains(slot.age))
      run(P.force, forth, { uV: next, uD: weight }, { dt, uNu: VISCOSITY, uG: GRAVITY })
      run(P.divergence, divergence, { uV: forth }, {})
      run(P.pack, packedDivergence, { uR: divergence }, {})
      for (let i = 0; i < PRESSURE_ITERATIONS; i++) {
        run(P.jacobi, pressures[1], { uP: pressures[0], uR: packedDivergence }, {})
        swap(pressures)
      }
      run(P.project, now, { uP: pressures[0], uV: forth }, {})
    }

    /** Lets the water carry the ink. Rows of drops that are gone are left out. */
    function carry(program: Program, pair: Target[], rows: number, dt: number) {
      const age = ages()
      run(program, pair[1], { uV: velocity[0], uQ: pair[0] }, { dt }, (uniforms) => {
        gl.uniform1fv(uniforms['uT[0]'], age)
        for (let i = 0; i < SLOTS;) {
          const first = i++
          if (age[first] > LIFE) continue
          while (i < SLOTS && age[i] <= LIFE) i++
          gl.viewport(0, first * rows, pair[1].w, (i - first) * rows)
          cover3()
        }
      })
      swap(pair)
    }

    function step(dt: number) {
      owed += dt
      if (owed >= WATER_STEP || slots.some((slot) => slot.push)) {
        moveWater(owed)
        owed = 0
      }
      clock += dt
      for (const slot of slots) slot.age += dt
      carry(P.carrySpecks, inkSpecks, specksHigh, dt)
      carry(P.carryLayers, inkLayers, layerRows, dt)
    }

    /* --- drawing --------------------------------------------------------- */

    /* 32 bits where the device can add them up: with 16 the many small amounts
       get lost in the sum and dark ink turns pale. */
    function makePictures(w: number, h: number): Pictures {
      releasePictures()
      if (!(w > 0 && h > 0 && w <= largest && h <= largest))
        throw new Error('no such picture size')
      const texture = gl.createTexture()
      const count = SLOTS * shares
      const filter = smooth ? gl.LINEAR : gl.NEAREST
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, texture)
      gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, blends32 ? gl.R32F : gl.R16F, w, h, count)
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, filter)
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, filter)
      const frames = Array.from({ length: count }, (_, i) => {
        const frame = gl.createFramebuffer()
        gl.bindFramebuffer(gl.FRAMEBUFFER, frame)
        gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, texture, 0, i)
        return frame
      })
      pictures = {
        texture,
        frames,
        w,
        h,
        scale: new Float32Array(count).fill(1),
        drawn: new Float64Array(count),
      }
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
        throw new Error('incomplete picture')
      }
      return pictures
    }

    /**
     * Draws every `skip`-th layer of one drop, beginning with number `share`,
     * into its picture of that number.
     */
    function drawLayers(
      into: Pictures,
      index: number,
      share: number,
      skip: number,
      effort: Effort,
    ) {
      const slot = slots[index]
      const sub = layersBetween(slot.age, effort)
      const count = Math.ceil((layers * sub - share) / skip)
      const capacity = SLOTS * Math.ceil(layers / LAYERS_WIDE) * LAYERS_WIDE

      /* Ink that is fading out is soft enough for a coarser picture. */
      const fading = skip > 1 && slot.age >= detail.keep
      const scale = !fading ? 1 : remains(slot.age) > 0.6 ? 0.8 : 0.6
      const picture = index * shares + share
      const w = Math.ceil(into.w * scale)
      const h = Math.ceil(into.h * scale)
      into.scale[picture] = scale
      into.drawn[picture] = clock
      wipe(into.frames[picture])

      /* These are the stored layers themselves; no need to interpolate. */
      const direct = sub === 1 || (sub === 3 && skip === 3 && share === 1)

      for (let first = 0; first < count; first += capacity) {
        const batch = Math.min(capacity, count - first)
        const which = (uniforms: Program['uniforms']) => {
          gl.uniform1i(uniforms.uStart, first)
          gl.uniform1i(uniforms.uSkip, skip)
          gl.uniform1i(uniforms.uPhase, share)
          gl.uniform1i(uniforms.uRow, index * layerRows)
          gl.uniform1i(uniforms.uSub, sub)
          gl.uniform3fv(uniforms.uCut, slot.cut)
        }
        if (!direct) {
          run(P.interpolate, inkLayers[1], { uQ: inkLayers[0] }, {}, (uniforms) => {
            gl.viewport(0, 0, layerGrid.w, along * Math.ceil(batch / LAYERS_WIDE))
            which(uniforms)
            cover3()
          })
        }
        const surface = { frame: into.frames[picture], w, h }
        const read = { uQ: inkLayers[direct ? 0 : 1] }
        run(P.layer, surface, read, { uRes: [w, h] }, (uniforms) => {
          which(uniforms)
          gl.uniform1i(uniforms.uDirect, direct ? 1 : 0)
          gl.uniform1f(uniforms.uK, (ABSORPTION * slot.volume) / sub)
          adding(() =>
            gl.drawArraysInstanced(
              gl.TRIANGLE_STRIP,
              0,
              2 * around + 2,
              (along - 1) * batch,
            ),
          )
        })
      }
    }

    /**
     * Whose picture is renewed this time. The newest drop has precedence while
     * it is fast; the others take turns, the one that waited longest first.
     */
    function choose(live: number[], turns: number, all: boolean): number[] {
      const chosen: number[] = []
      if (all || live.length <= turns) {
        chosen.push(...live)
      } else {
        const quick = slots[live[0]].age < QUICK
        const waiting = live
          .slice(quick ? 1 : 0)
          .sort((a, b) => slots[a].seen - slots[b].seen)
        round++
        if (quick && (turns > 1 || round % 2)) chosen.push(live[0])
        chosen.push(...waiting.slice(0, turns - chosen.length))
      }
      for (const i of live) if (slots[i].seen === 0 && !chosen.includes(i)) chosen.push(i)
      return chosen
    }

    /**
     * A settled drop renews only a third of its layers at a time; the other two
     * thirds are carried along with the water until their turn comes.
     */
    function renew(into: Pictures, index: number, inParts: boolean, effort: Effort) {
      const slot = slots[index]
      const split = inParts && shares > 1 && slot.seen > 0 && slot.age > WHOLE
      slot.seen = ++redraws
      if (!split) {
        drawLayers(into, index, 0, 1, effort)
        slot.whole = true
      } else if (slot.whole) {
        for (let share = 0; share < shares; share++) {
          drawLayers(into, index, share, shares, effort)
        }
        slot.whole = false
        slot.share = 0
      } else {
        const fading = slot.age > detail.keep
        const between = fading ? Math.min(effort.between, FADING_BETWEEN) : effort.between
        for (let n = fading ? FADING_SHARES : 1; n > 0; n--) {
          drawLayers(into, index, slot.share, shares, { ...effort, between })
          slot.share = (slot.share + 1) % shares
        }
      }
    }

    function draw(w: number, h: number, colours: TankColours, effort: Effort) {
      const kept = pictures?.w === w && pictures.h === h ? pictures : null
      const all = kept ?? makePictures(w, h)
      const live = slots
        .map((_, i) => i)
        .filter((i) => remains(slots[i].age) > 0)
        .sort((a, b) => slots[a].age - slots[b].age)

      for (const i of choose(live, effort.turns, !kept))
        renew(all, i, Boolean(kept), effort)

      wipe(motion.frame)
      run(P.motion, motion, { uQ: inkSpecks[0], uV: velocity[0] }, {}, (uniforms) =>
        adding(() => {
          for (const i of live) {
            gl.uniform1i(uniforms.uS, i)
            gl.drawArrays(gl.POINTS, 0, Math.floor(specks / 8) - 1)
          }
        }),
      )

      light = screenSized(light, w, h)
      calmed = screenSized(calmed, w, h)
      const left = slots.map((slot) => remains(slot.age))
      run(P.absorb, light, { uM: motion }, { uRes: [w, h], uF: left }, (uniforms) => {
        gl.activeTexture(gl.TEXTURE1)
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, all.texture)
        gl.uniform1i(uniforms.uT, 1)
        gl.uniform1i(uniforms.uN, shares)
        gl.uniform4iv(
          uniforms.uCount,
          slots.map((slot) => (slot.whole ? 1 : shares)),
        )
        gl.uniform1fv(uniforms['uZ[0]'], all.scale)
        gl.uniform1fv(
          uniforms['uG[0]'],
          Array.from(all.drawn, (at) => clock - at),
        )
        cover3()
      })
      run(P.calm, calmed, { uL: light }, {})

      gl.viewport(0, 0, w, h)
      const { water: uWater, thin: uThin, core: uCore } = colours
      run(P.finish, null, { uL: calmed }, { uSoft: SOFT, uWater, uThin, uCore })
    }

    const empty = () => slots.every((slot) => remains(slot.age) <= 0)

    return { drop, step, draw, empty, free }
  }
}
