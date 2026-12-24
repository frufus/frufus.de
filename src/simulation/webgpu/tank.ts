/*
 * The tank of water and ink, on WebGPU.
 *
 * It is the simulation described in ../tank.ts, and it starts out with the same
 * look. That one runs on WebGL 2, is kept as it is and serves the browsers
 * without WebGPU; this is the one to develop further. The two need not agree
 * for ever, but whoever changes the picture here has to look at it on a real
 * device, not at a test.
 *
 * Unit: screen height. y = 0 is the bottom edge of the screen, 1 the top.
 */
import {
  layersBetween,
  remains,
  type Drop,
  type Effort,
  type Tank,
  type TankColours,
  type TankDetail,
} from '../tank'
import { shapeDrop, type DropShape } from './drop'
import {
  KINDS,
  PARAMS,
  tankShaders,
  type Kind,
  type Layout,
  type ProgramName,
  type Source,
  type Vec3,
} from './shaders'

/* The browser has these as globals; TypeScript's own DOM library does not. */
const BUFFER = { copyTo: 0x8, index: 0x10, uniform: 0x40, storage: 0x80 }
const TEXTURE = { copy: 0x3, read: 0x4, write: 0x8, draw: 0x10 }
const STAGE = { vertex: 0x1, fragment: 0x2, compute: 0x4 }

const MARGIN = 0.12
const FLOOR = -0.14
const TANK_HEIGHT = 1.46
const TANK_DEPTH = 0.5

const SLOTS = 4
const LIFE = 11.4

const GRAVITY = 0.55
const VISCOSITY = 0.0001
const ABSORPTION = 75
const PRESSURE_ITERATIONS = 24
const STIR = 0.006

/* Water moves smoothly and needs fewer steps than the ink in it. */
const WATER_STEP = 0.0095
/* How fast clear water streams in where the ink is to make way, per second. */
const SPRING = 26
/* Longest step for carrying ink at once, in seconds. */
const INK_STEP = 0.016
/* A drop that is not drawn for this long is carried on all the same: the water it
   would have to follow changes meanwhile. */
const MOST_OWED = 0.05
/* While the newest drop is this young it moves fast and is drawn more often. */
const QUICK = 2.5
/* A drop younger than this is always drawn whole. */
const WHOLE = 1.2
/* Edge smoothing, in pixels. */
const SOFT = 0.12
/* Fewer layers do not show any more in ink that is fading out, but standing still
   between redraws does: it gets few layers, and two of its parts at a time. */
const FADING_SHARES = 2
const FADING_BETWEEN = 3

/* Parameter blocks: their place in the buffer, and how many fit. */
const BLOCK = 512
const BLOCKS = 128
const VEC4 = 16

/** A band across the tank: its middle, and half its width and height. */
export interface Band {
  x: number
  y: number
  width: number
  height: number
}

/** What a picture shows: its middle in the tank, and how many times magnified. */
export interface Camera {
  x: number
  y: number
  zoom: number
}

const WHOLE_VIEW: Camera = { x: 0, y: 0.5, zoom: 1 }

/* Layers drawn in one go for a closer look. Few enough that a gesture stays smooth. */
const CHUNK = 24

/** The work on a closer look at ink that is held still. */
interface CloseUp {
  /** What the finished picture shows. */
  shows: Camera
  /** The picture of everything, for what lies outside of the finished one. */
  whole: Image
  /** The camera being drawn for, and what is still to be drawn. */
  goal: Camera | null
  owing: { index: number; first: number }[]
}

/** A tank in which the ink can be asked to make way. */
export interface PartingTank extends Tank {
  part(band: Band | null): void
  /**
   * Shows ink that is held still through a camera; to be called once per picture. While
   * the camera moves (`resting` is false) it enlarges what there is, afterwards it draws
   * the ink itself, a little each time. True when there is nothing left to do.
   */
  closeUp(
    width: number,
    height: number,
    colours: TankColours,
    camera: Camera,
    resting: boolean,
  ): boolean
  /** Lets two mirror images fall side by side, `apart` from each other. */
  twins(drop: Drop, apart: number): void
  /** How many more drops have room without taking the place of one still visible. */
  room(): number
}

/* The layers of a closer look: as many as the finest level draws. */
const CLOSE: Effort = { turns: 4, between: 5, rich: 1.6 }

/** The features that make a difference, if the device has them. */
export const WANTED: readonly GPUFeatureName[] = [
  'float32-blendable',
  'float32-filterable',
  'timestamp-query',
]

type ParamValues = Partial<Record<keyof typeof PARAMS, readonly number[]>>

/* Where each entry of PARAMS starts, in vec4s. */
const OFFSETS = (() => {
  let next = 0
  return Object.fromEntries(
    Object.entries(PARAMS).map(([name, count]) => {
      const at = next
      next += count
      return [name, at]
    }),
  ) as Record<keyof typeof PARAMS, number>
})()

/** Something a program can read or write, with a number to remember it by. */
interface Resource {
  id: number
  resource: GPUBindingResource
}
interface Image extends Resource {
  texture: GPUTexture
  view: GPUTextureView
}
interface List extends Resource {
  buffer: GPUBuffer
}

interface Program {
  name: ProgramName
  uses: [string, Kind][]
  bindings: GPUBindGroupLayout
  compute?: GPUComputePipeline
  render?: GPURenderPipeline
}

interface Slot {
  age: number
  shape: DropShape | null
  /** Seconds its layers still have to be carried on. */
  owed: number
  /** Whether it still has to push the water it lands in. */
  landing: boolean
  /** Number of the last redraw; 0 is never. */
  seen: number
  /** Whether its picture is one whole, rather than one per share. */
  whole: boolean
  /** The share whose turn is next. */
  share: number
}

/** Layers of one drop that go into one picture. */
interface Planned {
  /** Their parameters. */
  at: number
  batch: number
  /** Whether they are stored layers, read where they lie. */
  direct: boolean
  view: GPUTextureView
  clear: boolean
  w: number
  h: number
}

/** The pictures of all drops, one per drop and share. */
interface Pictures {
  image: Image
  layers: GPUTextureView[]
  light: Image
  calmed: Image
  w: number
  h: number
  /** Scale at which each one was drawn, and when. */
  scale: number[]
  drawn: number[]
}

/**
 * `target` gives the texture the finished picture goes to. Rejects where the
 * device cannot do it; what was allocated by then is released.
 */
export async function createTank(
  device: GPUDevice,
  format: GPUTextureFormat,
  target: () => GPUTextureView,
  aspect: number,
  detail: TankDetail,
): Promise<PartingTank> {
  const owned: { destroy(): void }[] = []
  const free = () => {
    for (const thing of owned.splice(0)) thing.destroy()
  }

  device.pushErrorScope('out-of-memory')
  device.pushErrorScope('validation')
  let made: PartingTank | null = null
  let failure: unknown = null
  try {
    made = await build()
  } catch (error) {
    failure = error
  }
  const invalid = await device.popErrorScope()
  const exhausted = await device.popErrorScope()
  if (made && !invalid && !exhausted) return made
  free()
  throw new Error('no WebGPU tank', { cause: failure ?? invalid ?? exhausted })

  async function build(): Promise<PartingTank> {
    /* --- what there is --------------------------------------------------- */

    const { around, along, layers, shares } = detail
    const blends32 = device.features.has('float32-blendable')
    /* 32 bits where the device can add them up: with 16 the many small amounts
       get lost in the sum and dark ink turns pale. */
    const depthFormat: GPUTextureFormat = blends32 ? 'r32float' : 'r16float'
    const smooth = !blends32 || device.features.has('float32-filterable')

    const size: Vec3 = [aspect + 2 * MARGIN, TANK_HEIGHT, TANK_DEPTH]
    const cells = size.map((length) => Math.round(length * detail.flow)) as Vec3
    const packed: Vec3 = [Math.ceil(cells[0] / 4), cells[1], cells[2]]
    const cellVolume = size.reduce((v, length, i) => v * (length / cells[i]), 1)
    const map: [number, number] = [Math.ceil(cells[0] / 2), Math.ceil(cells[1] / 2)]
    const layerPoints = around * along
    const dropPoints = layers * layerPoints
    const { specks } = detail

    const layout: Layout = {
      cells,
      origin: [-aspect / 2 - MARGIN, FLOOR, -TANK_DEPTH / 2],
      size,
      slots: SLOTS,
      shares,
      life: LIFE,
      specks,
      around,
      along,
      layers,
      map,
      smooth,
    }

    let ids = 0

    function image(
      label: string,
      [width, height, depth]: readonly number[],
      imageFormat: GPUTextureFormat,
      usage: number,
      dimension: GPUTextureDimension = '2d',
    ): Image {
      const texture = device.createTexture({
        label,
        size: [width, height, depth],
        format: imageFormat,
        usage,
        dimension,
      })
      owned.push(texture)
      const view = texture.createView()
      return { id: ++ids, resource: view, texture, view }
    }

    function list(label: string, bytes: number): List {
      const usage = BUFFER.storage | BUFFER.copyTo
      const buffer = device.createBuffer({ label, size: bytes, usage })
      owned.push(buffer)
      return { id: ++ids, resource: { buffer }, buffer }
    }

    const inTank = TEXTURE.read | TEXTURE.write
    const flows = [0, 1, 2, 3].map((i) =>
      image(`flow ${i}`, cells, 'rgba16float', inTank, '3d'),
    )
    const divergence = image('divergence', packed, 'rgba32float', inTank, '3d')
    const pressures = [0, 1].map((i) =>
      image(`pressure ${i}`, packed, 'rgba32float', inTank, '3d'),
    )
    const weight = list('weight', cells[0] * cells[1] * cells[2] * 4)
    const speckPoints = list('specks', SLOTS * specks * VEC4)
    const layerList = list('layers', SLOTS * dropPoints * VEC4)

    /* Interpolated layers are made and drawn in batches: as many as one dispatch
       and one buffer can take. */
    const { maxComputeWorkgroupsPerDimension, maxStorageBufferBindingSize } =
      device.limits
    const batchSize = Math.min(
      SLOTS * layers,
      Math.floor((maxComputeWorkgroupsPerDimension * 64) / layerPoints),
      Math.floor(maxStorageBufferBindingSize / (layerPoints * VEC4)),
    )
    const betweenList = list('layers between', batchSize * layerPoints * VEC4)
    const motion = image(
      'motion',
      [map[0] * 2, map[1] * 2, 1],
      'rgba16float',
      TEXTURE.read | TEXTURE.draw,
    )

    /* The two triangles between four points, both beginning with the first of them.
       In narrow columns, so that a point is still at hand when it is needed again. */
    const indices: number[] = []
    const column = 16
    for (let left = 0; left < around; left += column) {
      for (let row = 0; row < along - 1; row++) {
        for (let i = left; i < Math.min(around, left + column); i++) {
          const a = row * around + i
          const c = row * around + ((i + 1) % around)
          indices.push(a, a + around, c + around, a, c + around, c)
        }
      }
    }
    const corners = device.createBuffer({
      label: 'corners',
      size: indices.length * 4,
      usage: BUFFER.index | BUFFER.copyTo,
    })
    owned.push(corners)
    device.queue.writeBuffer(corners, 0, new Uint32Array(indices))

    /* --- programs -------------------------------------------------------- */

    const sampler = device.createSampler({ magFilter: 'linear', minFilter: 'linear' })
    const paramBuffer = device.createBuffer({
      label: 'parameters',
      size: BLOCK * BLOCKS,
      usage: BUFFER.uniform | BUFFER.copyTo,
    })
    owned.push(paramBuffer)
    const everywhere = STAGE.vertex | STAGE.fragment | STAGE.compute
    const paramLayout = device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: everywhere, buffer: { hasDynamicOffset: true } },
        { binding: 1, visibility: everywhere, sampler: {} },
      ],
    })
    const paramGroup = device.createBindGroup({
      layout: paramLayout,
      entries: [
        { binding: 0, resource: { buffer: paramBuffer, size: BLOCK } },
        { binding: 1, resource: sampler },
      ],
    })

    const unfilterable = { sampleType: 'unfilterable-float' } as const
    const entryOf: Record<
      Kind,
      Omit<GPUBindGroupLayoutEntry, 'binding' | 'visibility'>
    > = {
      flow: { texture: { viewDimension: '3d' } },
      flowOut: { storageTexture: { format: 'rgba16float', viewDimension: '3d' } },
      packed: { texture: { ...unfilterable, viewDimension: '3d' } },
      packedOut: { storageTexture: { format: 'rgba32float', viewDimension: '3d' } },
      points: { buffer: { type: 'read-only-storage' } },
      pointsOut: { buffer: { type: 'storage' } },
      weight: { buffer: { type: 'read-only-storage' } },
      weightOut: { buffer: { type: 'storage' } },
      pictures: {
        texture: { ...(smooth ? {} : unfilterable), viewDimension: '2d-array' },
      },
      image: { texture: {} },
    }

    const { common, programs: sources } = tankShaders(layout)

    const declare = (uses: [string, Kind][]) =>
      uses.map(([name, kind], binding) => {
        const space =
          kind === 'points' || kind === 'weight'
            ? '<storage, read>'
            : kind === 'pointsOut' || kind === 'weightOut'
              ? '<storage, read_write>'
              : ''
        return `@group(1) @binding(${binding}) var${space} ${name}: ${KINDS[kind]};`
      })

    const adding: GPUBlendState = {
      color: { srcFactor: 'one', dstFactor: 'one' },
      alpha: { srcFactor: 'one', dstFactor: 'one' },
    }
    const targets: Partial<Record<ProgramName, GPUColorTargetState>> = {
      layer: { format: depthFormat, blend: adding },
      motion: { format: 'rgba16float', blend: adding },
      absorb: { format: 'r16float' },
      calm: { format: 'r16float' },
      finish: { format },
    }

    async function link(name: ProgramName, source: Source): Promise<Program> {
      const uses = Object.entries(source.uses)
      const visibility = source.compute ? STAGE.compute : STAGE.vertex | STAGE.fragment
      const bindings = device.createBindGroupLayout({
        label: name,
        entries: uses.map(([, kind], binding) => ({
          binding,
          visibility,
          ...entryOf[kind],
        })),
      })
      const pipelineLayout = device.createPipelineLayout({
        bindGroupLayouts: [paramLayout, bindings],
      })
      const parts = [source.compute, source.vertex, source.fragment]
      const code = [common, ...declare(uses), ...parts].join('\n')
      const module = device.createShaderModule({ label: name, code })
      const program: Program = { name, uses, bindings }
      if (source.compute) {
        program.compute = await device.createComputePipelineAsync({
          label: name,
          layout: pipelineLayout,
          compute: { module },
        })
      } else {
        program.render = await device.createRenderPipelineAsync({
          label: name,
          layout: pipelineLayout,
          vertex: { module },
          fragment: { module, targets: [targets[name]!] },
        })
      }
      return program
    }

    const P = Object.fromEntries(
      await Promise.all(
        Object.entries(sources).map(async ([name, source]) => [
          name,
          await link(name as ProgramName, source),
        ]),
      ),
    ) as Record<ProgramName, Program>

    /* --- one submission at a time ---------------------------------------- */

    const block = new ArrayBuffer(BLOCK * BLOCKS)
    const floats = new Float32Array(block)
    const integers = new Int32Array(block)
    const groups = new Map<string, GPUBindGroup>()
    let used = 0
    let encoder: GPUCommandEncoder | null = null

    /** Writes a block of parameters and returns its place in the buffer. */
    function params(values: ParamValues): number {
      if (used === BLOCKS) throw new Error('too many passes in one submission')
      const at = used++ * BLOCK
      floats.fill(0, at / 4, (at + BLOCK) / 4)
      for (const [name, value] of Object.entries(values)) {
        const key = name as keyof typeof PARAMS
        const whole = key === 'batch' || key === 'which' || key === 'counts'
        ;(whole ? integers : floats).set(value, at / 4 + OFFSETS[key] * 4)
      }
      return at
    }

    const record = () => (encoder ??= device.createCommandEncoder())

    function submit() {
      if (!encoder) return
      device.queue.writeBuffer(paramBuffer, 0, block, 0, used * BLOCK)
      device.queue.submit([encoder.finish()])
      encoder = null
      used = 0
    }

    function bind(
      pass: GPUComputePassEncoder | GPURenderPassEncoder,
      program: Program,
      at: number,
      given: Record<string, Resource>,
    ) {
      const key = `${program.name}:${program.uses.map(([name]) => given[name].id).join()}`
      let group = groups.get(key)
      if (!group) {
        group = device.createBindGroup({
          layout: program.bindings,
          entries: program.uses.map(([name], binding) => ({
            binding,
            resource: given[name].resource,
          })),
        })
        groups.set(key, group)
      }
      pass.setBindGroup(0, paramGroup, [at])
      pass.setBindGroup(1, group)
    }

    type Compute = (
      program: Program,
      at: number,
      given: Record<string, Resource>,
      ...groups: number[]
    ) => void

    /** Compute passes that follow each other share one encoder pass. */
    function computing(work: (run: Compute) => void) {
      const pass = record().beginComputePass()
      work((program, at, given, x, y = 1, z = 1) => {
        pass.setPipeline(program.compute!)
        bind(pass, program, at, given)
        pass.dispatchWorkgroups(x, y, z)
      })
      pass.end()
    }

    function drawing(view: GPUTextureView, work: (pass: GPURenderPassEncoder) => void) {
      const pass = record().beginRenderPass({
        colorAttachments: [
          { view, loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 0] },
        ],
      })
      work(pass)
      pass.end()
    }

    function covering(
      program: Program,
      view: GPUTextureView,
      at: number,
      given: Record<string, Resource>,
    ) {
      drawing(view, (pass) => {
        pass.setPipeline(program.render!)
        bind(pass, program, at, given)
        pass.draw(3)
      })
    }

    const overCells = cells.map((n) => Math.ceil(n / 4))
    const overPacked = packed.map((n) => Math.ceil(n / 4))
    const overList = (length: number) => Math.ceil(length / 64)

    /* --- state ----------------------------------------------------------- */

    const slots = Array.from({ length: SLOTS }, (): Slot => ({
      age: Infinity,
      shape: null,
      owed: 0,
      landing: false,
      seen: 0,
      whole: false,
      share: 0,
    }))
    let pictures: Pictures | null = null
    let nextSlot = 0
    let clock = 0
    let owed = 0
    let spring: Band | null = null
    /* Seconds since it began. */
    let sprung = 0
    let stirred = true
    let camera = WHOLE_VIEW
    let close: CloseUp | null = null
    let redraws = 0
    let round = 0
    /* Layers that are to be drawn, and how many places between the stored ones they take. */
    const planned: Planned[] = []
    let taken = 0

    /* --- pouring --------------------------------------------------------- */

    const shapeParams = ({ centres, forms, uneven, cut }: DropShape): ParamValues => ({
      centres: centres.flat(),
      forms: forms.flat(),
      uneven: uneven.flat(),
      cut,
    })

    function drop(what: Drop, mirrored = false) {
      const shape = shapeDrop(what, mirrored)
      const at = params({
        ...shapeParams(shape),
        step: [0, (what.seed % 65521) * 65537],
        which: [nextSlot],
      })
      computing((run) => {
        run(P.fill, at, { points: speckPoints }, overList(specks))
        run(P.wrap, at, { points: layerList }, overList(dropPoints))
      })
      submit()
      slots[nextSlot] = {
        age: 0,
        shape,
        owed: 0,
        landing: true,
        seen: 0,
        whole: false,
        share: 0,
      }
      nextSlot = (nextSlot + 1) % SLOTS
    }

    function twins(what: Drop, apart: number) {
      drop({ ...what, x: what.x - apart / 2 })
      drop({ ...what, x: what.x + apart / 2 }, true)
    }

    const room = () => slots.filter((slot) => remains(slot.age) <= 0).length

    /* --- moving ---------------------------------------------------------- */

    /** Weighs the ink into the water's cells, each drop by its factor. */
    function weigh(factor: (slot: Slot) => number) {
      record().clearBuffer(weight.buffer)
      computing((run) =>
        slots.forEach((slot, i) => {
          const mass = slot.shape ? factor(slot) * slot.shape.volume : 0
          if (mass <= 0) return
          const at = params({ step: [0, 0, mass / specks / cellVolume], which: [i] })
          run(P.weigh, at, { points: speckPoints, weight }, overList(specks))
        }),
      )
    }

    function moveWater(dt: number) {
      const [now, forth, home, next] = flows
      const forwards = params({ step: [dt] })
      const backwards = params({ step: [-dt] })
      computing((run) => {
        run(P.advect, forwards, { flow: now, carried: now, out: forth }, ...overCells)
        run(P.advect, backwards, { flow: now, carried: forth, out: home }, ...overCells)
        run(P.correct, forwards, { flow: now, forth, home, out: next }, ...overCells)
      })

      for (const slot of slots) {
        if (!slot.landing || !slot.shape) continue
        slot.landing = false
        weigh((other) => (other === slot ? 1 : 0))
        const at = params({
          ...shapeParams(slot.shape),
          step: [dt, 0, STIR],
          velocity: slot.shape.velocity,
          spin: slot.shape.spin,
        })
        computing((run) => {
          run(P.stir, at, { flow: next, out: forth }, ...overCells)
          run(P.pour, at, { flow: forth, weight, out: next }, ...overCells)
        })
      }

      weigh((slot) => remains(slot.age))
      /* Strong at first, to make room at once; then just enough to keep it. */
      const inflow = spring ? SPRING * (0.12 + 0.88 * Math.exp(-sprung / 0.14)) : 0
      sprung += dt
      const band = spring ?? { x: 0, y: 0, width: 1, height: 1 }
      /* The band's own volume, as a share of the tank: sqrt(pi) for the Gauss across it. */
      const share =
        (2 * 1.03 * band.width * Math.sqrt(Math.PI) * band.height) / (size[0] * size[1])
      const at = params({
        step: [dt, inflow, share],
        velocity: [0, 0, 0, VISCOSITY],
        spin: [0, 0, 0, GRAVITY],
        spring: [band.x, band.y, band.width, band.height],
      })
      computing((run) => {
        run(P.force, at, { flow: next, weight, out: forth }, ...overCells)
        run(P.divergence, at, { flow: forth, out: divergence }, ...overPacked)
        for (let i = 0; i < PRESSURE_ITERATIONS; i++) {
          const [pressure, out] = pressures
          run(P.jacobi, at, { pressure, divergence, out }, ...overPacked)
          pressures.reverse()
        }
        run(
          P.project,
          at,
          { flow: forth, pressure: pressures[0], out: now },
          ...overCells,
        )
      })
    }

    /** Lets the water carry points on, in as many steps as the time needs. */
    function carry(run: Compute, program: Program, index: number, time: number) {
      const steps = Math.max(1, Math.ceil(time / INK_STEP))
      const at = params({ step: [time / steps, 0, 0, steps], which: [index] })
      const [points, length] =
        program === P.carrySpecks ? [speckPoints, specks] : [layerList, dropPoints]
      run(program, at, { flow: flows[0], points }, overList(length))
    }

    /** Carries the layers of a drop on to the present. */
    function catchUp(run: Compute, index: number) {
      const slot = slots[index]
      if (slot.owed > 0) carry(run, P.carryLayers, index, slot.owed)
      slot.owed = 0
    }

    const floating = () => slots.map((_, i) => i).filter((i) => slots[i].age <= LIFE)

    /**
     * The water moves in steps of its own, and the specks with it: nothing else asks
     * for them. The layers of a drop are carried on when the drop is drawn.
     */
    function step(dt: number) {
      owed += dt
      clock += dt
      if (owed >= WATER_STEP || slots.some((slot) => slot.landing)) {
        computing((run) => {
          for (const i of floating()) carry(run, P.carrySpecks, i, owed)
        })
        moveWater(owed)
        owed = 0
        stirred = true
      }
      for (const slot of slots) {
        slot.age += dt
        slot.owed += dt
      }
      const late = floating().filter((i) => slots[i].owed > MOST_OWED)
      if (late.length) computing((run) => late.forEach((i) => catchUp(run, i)))
      submit()
    }

    /* --- drawing --------------------------------------------------------- */

    function makePictures(w: number, h: number): Pictures {
      if (pictures) {
        for (const { texture } of [pictures.image, pictures.light, pictures.calmed]) {
          owned.splice(owned.indexOf(texture), 1)
          texture.destroy()
        }
        groups.clear()
      }
      const count = SLOTS * shares
      const usage = TEXTURE.read | TEXTURE.draw
      const all = image('pictures', [w, h, count], depthFormat, usage)
      pictures = {
        image: all,
        layers: Array.from({ length: count }, (_, i) =>
          all.texture.createView({
            dimension: '2d',
            baseArrayLayer: i,
            arrayLayerCount: 1,
          }),
        ),
        light: image('light', [w, h, 1], 'r16float', usage),
        calmed: image('calmed', [w, h, 1], 'r16float', usage | TEXTURE.copy),
        w,
        h,
        scale: new Array<number>(count).fill(1),
        drawn: new Array<number>(count).fill(0),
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
      const { cut, volume } = slot.shape!
      const sub = layersBetween(slot.age, effort)
      const count = Math.ceil((layers * sub - share) / skip)

      /* Ink that is fading out is soft enough for a coarser picture. */
      const fading = skip > 1 && slot.age >= detail.keep
      const scale = !fading ? 1 : remains(slot.age) > 0.6 ? 0.8 : 0.6
      const picture = index * shares + share
      const w = Math.ceil(into.w * scale)
      const h = Math.ceil(into.h * scale)
      into.scale[picture] = scale
      into.drawn[picture] = clock

      /* These are the stored layers themselves; no need to interpolate. */
      const direct = sub === 1 || (sub === 3 && skip === 3 && share === 1)
      const most = direct ? count : batchSize

      for (let first = 0; first < count; first += most) {
        const batch = Math.min(most, count - first)
        if (!direct && taken + batch > batchSize) drawPlanned()
        const at = params({
          step: [0, 0, (ABSORPTION * volume) / sub],
          batch: [first, sub, skip, share],
          which: [
            index,
            direct ? index * dropPoints : taken * layerPoints,
            direct ? 1 : 0,
            batch,
          ],
          screen: [w, h],
          cut,
          camera: [camera.x, camera.y, camera.zoom],
        })
        planned.push({
          at,
          batch,
          direct,
          view: into.layers[picture],
          clear: !first,
          w,
          h,
        })
        if (!direct) taken += batch
      }
    }

    /**
     * Draws what has been planned: first every computation, then every picture. A
     * graphics card that has to switch between the two waits each time.
     */
    function drawPlanned() {
      const between = planned.filter((batch) => !batch.direct)
      if (between.length) {
        computing((run) => {
          for (const { at, batch } of between) {
            const given = { points: layerList, out: betweenList }
            run(P.interpolate, at, given, overList(batch * layerPoints))
          }
        })
      }
      for (const { at, batch, direct, view, clear, w, h } of planned) {
        const loadOp = clear ? 'clear' : 'load'
        const pass = record().beginRenderPass({
          colorAttachments: [{ view, loadOp, storeOp: 'store' }],
        })
        pass.setViewport(0, 0, w, h, 0, 1)
        pass.setPipeline(P.layer.render!)
        bind(pass, P.layer, at, { points: direct ? layerList : betweenList })
        pass.setIndexBuffer(corners, 'uint32')
        pass.drawIndexed(indices.length, batch)
        pass.end()
      }
      planned.length = 0
      taken = 0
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
        /* Twins are new at the same time and share the precedence. */
        const quick = live
          .filter((i) => slots[i].age < QUICK)
          .sort((a, b) => slots[a].seen - slots[b].seen)
        round++
        if (quick.length && (turns > 1 || round % 2)) chosen.push(quick[0])
        const waiting = live
          .filter((i) => !chosen.includes(i) && (quick.length !== 1 || i !== quick[0]))
          .sort((a, b) => slots[a].seen - slots[b].seen)
        chosen.push(...waiting.slice(0, turns - chosen.length))
      }
      for (const i of live) if (slots[i].seen === 0 && !chosen.includes(i)) chosen.push(i)
      return chosen
    }

    /**
     * A settled drop renews only a share of its layers at a time; the others are
     * carried along with the water until their turn comes.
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
        const most = fading ? Math.min(effort.between, FADING_BETWEEN) : effort.between
        for (let n = fading ? FADING_SHARES : 1; n > 0; n--) {
          drawLayers(into, index, slot.share, shares, { ...effort, between: most })
          slot.share = (slot.share + 1) % shares
        }
      }
    }

    /** Where the water takes each drop, for the parts that are not redrawn. */
    function drawMotion(live: number[]) {
      drawing(motion.view, (pass) => {
        pass.setPipeline(P.motion.render!)
        for (const i of live) {
          const [x, y] = [(i % 2) * map[0], Math.floor(i / 2) * map[1]]
          pass.setViewport(x, y, map[0], map[1], 0, 1)
          pass.setScissorRect(x, y, map[0], map[1])
          bind(pass, P.motion, params({ which: [i] }), {
            points: speckPoints,
            flow: flows[0],
          })
          pass.draw(3 * (Math.floor(specks / 8) - 1))
        }
      })
    }

    function draw(w: number, h: number, colours: TankColours, effort: Effort) {
      /* After a closer look the pictures show something else. */
      const kept = pictures?.w === w && pictures.h === h && !close ? pictures : null
      leaveCloseUp()
      const all = kept ?? makePictures(w, h)
      const live = slots
        .map((_, i) => i)
        .filter((i) => remains(slots[i].age) > 0)
        .sort((a, b) => slots[a].age - slots[b].age)

      const chosen = choose(live, effort.turns, !kept)
      computing((run) => chosen.forEach((i) => catchUp(run, i)))
      for (const i of chosen) renew(all, i, Boolean(kept), effort)
      drawPlanned()
      if (stirred) drawMotion(live)
      stirred = false

      const at = params({
        step: [0, 0, 0, SOFT],
        screen: [w, h],
        left: slots.map((slot) => remains(slot.age)),
        counts: slots.map((slot) => (slot.whole ? 1 : shares)),
        scale: all.scale,
        gap: all.drawn.map((then) => clock - then),
        water: colours.water,
        thin: colours.thin,
        core: colours.core,
      })
      covering(P.absorb, all.light.view, at, { pictures: all.image, motion })
      covering(P.calm, all.calmed.view, at, { light: all.light })
      covering(P.finish, target(), at, { light: all.calmed, whole: all.calmed })
      submit()
    }

    function leaveCloseUp() {
      if (!close) return
      owned.splice(owned.indexOf(close.whole.texture), 1)
      close.whole.texture.destroy()
      groups.clear()
      close = null
      camera = WHOLE_VIEW
    }

    const layersAbove = (index: number) => layers * layersBetween(slots[index].age, CLOSE)

    /** Draws some layers of one drop, all of them into its first picture. */
    function drawChunk(into: Pictures, index: number, first: number) {
      const slot = slots[index]
      const { cut, volume } = slot.shape!
      const sub = layersBetween(slot.age, CLOSE)
      const batch = Math.min(CHUNK, layers * sub - first)
      const { w, h } = into
      const at = params({
        step: [0, 0, (ABSORPTION * volume) / sub],
        batch: [first, sub, 1, 0],
        which: [index, 0, 0, batch],
        screen: [w, h],
        cut,
        camera: [camera.x, camera.y, camera.zoom],
      })
      const view = into.layers[index * shares]
      planned.push({ at, batch, direct: false, view, clear: first === 0, w, h })
      drawPlanned()
    }

    function closeUp(
      w: number,
      h: number,
      colours: TankColours,
      wanted: Camera,
      resting: boolean,
    ): boolean {
      if (!pictures || pictures.w !== w || pictures.h !== h) return true
      const all = pictures
      const live = slots.map((_, i) => i).filter((i) => remains(slots[i].age) > 0)
      if (!close) {
        const usage = TEXTURE.read | TEXTURE.draw | TEXTURE.copy
        close = {
          shows: WHOLE_VIEW,
          whole: image('whole', [w, h, 1], 'r16float', usage),
          goal: null,
          owing: [],
        }
        const from = { texture: all.calmed.texture }
        record().copyTextureToTexture(from, { texture: close.whole.texture }, [w, h])
      }
      const same = (a: Camera | null, b: Camera) =>
        a !== null && a.x === b.x && a.y === b.y && a.zoom === b.zoom

      if (resting && !same(close.shows, wanted)) {
        if (!same(close.goal, wanted)) {
          close.goal = wanted
          close.owing = live.flatMap((index) =>
            Array.from({ length: Math.ceil(layersAbove(index) / CHUNK) }, (_, n) => ({
              index,
              first: n * CHUNK,
            })),
          )
        }
        camera = wanted
        const next = close.owing.shift()
        if (next) drawChunk(all, next.index, next.first)
        if (close.owing.length === 0) {
          for (const slot of slots) slot.whole = true
          const at = params({
            screen: [w, h],
            left: slots.map((slot) => remains(slot.age)),
            counts: [1, 1, 1, 1],
            scale: all.scale.map(() => 1),
          })
          covering(P.absorb, all.light.view, at, { pictures: all.image, motion })
          covering(P.calm, all.calmed.view, at, { light: all.light })
          close.shows = wanted
          close.goal = null
        }
      } else if (!resting) {
        close.goal = null
      }

      const { shows } = close
      const exact = same(shows, wanted)
      const at = params({
        step: [0, 0, 0, SOFT],
        screen: [w, h],
        camera: [wanted.x, wanted.y, wanted.zoom],
        lens: exact
          ? [0, 0, 0]
          : [
              (wanted.x - shows.x) * shows.zoom * h,
              (shows.y - wanted.y) * shows.zoom * h,
              shows.zoom / wanted.zoom,
            ],
        water: colours.water,
        thin: colours.thin,
        core: colours.core,
      })
      covering(P.finish, target(), at, { light: all.calmed, whole: close.whole })
      submit()
      return exact
    }

    /** Sets where clear water streams in, or stops it. */
    function part(band: Band | null) {
      if (band && !spring) sprung = 0
      spring = band
    }

    const empty = () => slots.every((slot) => remains(slot.age) <= 0)

    return { drop, twins, room, step, draw, closeUp, part, empty, free }
  }
}
