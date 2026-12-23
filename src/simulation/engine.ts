/*
 * Which technique draws the ink on this device.
 *
 * WebGPU where the browser offers it, WebGL 2 everywhere else. Both give the
 * same Tank, so nothing outside this file has to know which one it got. Each is
 * loaded only when it is used.
 */
import type { Tank, TankDetail } from './tank'

export interface Engine {
  readonly name: 'webgpu' | 'webgl'
  /** Rejects where the device cannot hold such a tank. */
  create(aspect: number, detail: TankDetail): Promise<Tank>
  /** Milliseconds the graphics card takes for this work. */
  measure(work: () => void): Promise<number>
  /** Pictures go to the canvas from now on; until then nobody sees them. */
  show(): void
  /** To be called around the work for one picture. */
  begin(): void
  sent(): void
  /** Milliseconds the graphics card took for a recent picture; 0 when unknown. */
  load(): number
  /** Whether the graphics card is too far behind; the next picture has to wait. */
  busy(): boolean
  /** Whether the canvas really has this size. */
  fits(width: number, height: number): boolean
  free(): void
}

/** Pictures the graphics card may really be behind before the page stops asking. */
const QUEUE = 2
/** The longest a browser may take to say that it is done, if there is no other clock. */
const PROMPT = 30

/**
 * Opens the best engine for this canvas, or `null` when there is none. `lost` is
 * called when the graphics card goes away later on.
 */
export async function openEngine(
  canvas: HTMLCanvasElement,
  lost: () => void,
  { webgpu = true } = {},
): Promise<Engine | null> {
  return (
    (webgpu ? await openWebGPU(canvas, lost) : null) ?? (await openWebGL(canvas, lost))
  )
}

/**
 * How long the browser takes to say that the graphics card is done when there was
 * nothing to do. Firefox looks only every 100 ms, so this message is no clock.
 */
async function messageDelay(device: GPUDevice): Promise<number> {
  let longest = 0
  for (let i = 0; i < 2; i++) {
    const from = performance.now()
    device.queue.submit([device.createCommandEncoder().finish()])
    await device.queue.onSubmittedWorkDone()
    longest = Math.max(longest, performance.now() - from)
  }
  return longest
}

/** Times work by the graphics card's own clock: one piece of work at a time. */
function createStopwatch(device: GPUDevice) {
  const marks = device.createQuerySet({ type: 'timestamp', count: 2 })
  /* QUERY_RESOLVE | COPY_SRC, MAP_READ | COPY_DST */
  const resolved = device.createBuffer({ size: 16, usage: 0x204 })
  const readable = device.createBuffer({ size: 16, usage: 0x9 })
  let running = false

  const mark = (encoder: GPUCommandEncoder, at: 'begin' | 'end') =>
    encoder
      .beginComputePass({
        timestampWrites:
          at === 'begin'
            ? { querySet: marks, beginningOfPassWriteIndex: 0 }
            : { querySet: marks, endOfPassWriteIndex: 1 },
      })
      .end()

  return {
    /** False while the last time has not been read yet. */
    start(): boolean {
      if (running) return false
      running = true
      const encoder = device.createCommandEncoder()
      mark(encoder, 'begin')
      device.queue.submit([encoder.finish()])
      return true
    },
    async stop(): Promise<number> {
      const encoder = device.createCommandEncoder()
      mark(encoder, 'end')
      encoder.resolveQuerySet(marks, 0, 2, resolved, 0)
      encoder.copyBufferToBuffer(resolved, 0, readable, 0, 16)
      device.queue.submit([encoder.finish()])
      await readable.mapAsync(1)
      const [from, to] = new BigUint64Array(readable.getMappedRange())
      readable.unmap()
      running = false
      return Math.max(0, Number(to - from) / 1e6)
    },
  }
}

async function openWebGPU(
  canvas: HTMLCanvasElement,
  lost: () => void,
): Promise<Engine | null> {
  /* Typed as always there; in a browser without WebGPU it is not. */
  const gpu = navigator.gpu as GPU | undefined
  if (!gpu) return null

  let device: GPUDevice
  let delay: number
  const { createTank, WANTED } = await import('./webgpu/tank')
  try {
    const adapter = await gpu.requestAdapter({ powerPreference: 'high-performance' })
    /* A fallback adapter is the processor pretending. WebGL may do better. */
    if (!adapter || adapter.info.isFallbackAdapter) return null
    const requiredFeatures = WANTED.filter((feature) => adapter.features.has(feature))
    device = await adapter.requestDevice({ requiredFeatures })
    delay = await messageDelay(device)
  } catch {
    return null
  }

  /* Without any usable clock the page could not tell what this device can do. */
  const stopwatch = device.features.has('timestamp-query')
    ? createStopwatch(device)
    : null
  if (!stopwatch && delay > PROMPT) {
    device.destroy()
    return null
  }

  /* From here on the canvas belongs to WebGPU; it cannot change its mind. */
  const context = canvas.getContext('webgpu') as GPUCanvasContext | null
  if (!context) {
    device.destroy()
    return null
  }
  const format = gpu.getPreferredCanvasFormat()
  context.configure({ device, format, alphaMode: 'opaque' })

  let freed = false
  const fail = () => {
    if (!freed) lost()
  }
  void device.lost.then(fail)
  device.addEventListener('uncapturederror', (event) => {
    event.preventDefault()
    fail()
  })

  /* RENDER_ATTACHMENT; see webgpu/tank.ts on the missing constants. */
  const unseen = device.createTexture({ size: [8, 8], format, usage: 0x10 })
  let shown = false
  let behind = 0
  let timing = false
  let load = 0
  /* The message comes late, so pictures seem to be behind that are long done. */
  const most = QUEUE + Math.ceil(Math.min(delay, 130) / 16)
  const target = () => (shown ? context.getCurrentTexture() : unseen).createView()

  return {
    name: 'webgpu',
    create: (aspect, detail) => createTank(device, format, target, aspect, detail),
    measure: async (work) => {
      if (stopwatch?.start()) {
        work()
        return stopwatch.stop()
      }
      await device.queue.onSubmittedWorkDone()
      const from = performance.now()
      work()
      await device.queue.onSubmittedWorkDone()
      return Math.max(0, performance.now() - from - delay)
    },
    show: () => {
      shown = true
    },
    begin: () => {
      timing = stopwatch?.start() ?? false
    },
    sent: () => {
      behind++
      const done = () => {
        behind--
      }
      device.queue.onSubmittedWorkDone().then(done, done)
      /* A device that is gone cannot answer; `lost` takes care of that. */
      if (timing)
        stopwatch?.stop().then(
          (ms) => (load = ms),
          () => {},
        )
      timing = false
    },
    load: () => load,
    busy: () => behind >= most,
    fits: () => true,
    free: () => {
      freed = true
      context.unconfigure()
      device.destroy()
    },
  }
}

async function openWebGL(
  canvas: HTMLCanvasElement,
  lost: () => void,
): Promise<Engine | null> {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    powerPreference: 'high-performance',
  })
  if (!gl) return null
  const { createTank } = await import('./tank')
  canvas.addEventListener('webglcontextlost', lost)

  /* Reading a pixel is what makes the browser wait for the graphics card. */
  const pixel = new Uint8Array(4)
  const settle = () => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
  }
  return {
    name: 'webgl',
    /* Async so that what it throws becomes a rejection. */
    // eslint-disable-next-line @typescript-eslint/require-await
    create: async (aspect, detail) => createTank(gl, aspect, detail),
    measure: (work) => {
      settle()
      const from = performance.now()
      work()
      settle()
      return Promise.resolve(performance.now() - from)
    },
    show: () => {},
    begin: () => {},
    sent: () => {},
    load: () => 0,
    busy: () => false,
    fits: (width, height) =>
      gl.drawingBufferWidth === width && gl.drawingBufferHeight === height,
    free: () => {
      canvas.removeEventListener('webglcontextlost', lost)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}
