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
  /** Resolves once the graphics card has done everything asked of it. */
  settle(): Promise<void>
  /** Whether `settle` takes noticeable time of its own. */
  readonly settlesLate: boolean
  /** Pictures go to the canvas from now on; until then nobody sees them. */
  show(): void
  /** To be called after a picture was drawn. */
  sent(): void
  /** Whether the graphics card is still behind; the next picture has to wait. */
  busy(): boolean
  /** Whether the canvas really has this size. */
  fits(width: number, height: number): boolean
  free(): void
}

/** Pictures the graphics card may be behind before the page stops asking. */
const QUEUE = 2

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

async function openWebGPU(
  canvas: HTMLCanvasElement,
  lost: () => void,
): Promise<Engine | null> {
  /* Typed as always there; in a browser without WebGPU it is not. */
  const gpu = navigator.gpu as GPU | undefined
  if (!gpu) return null

  let device: GPUDevice
  let wanted: GPUFeatureName[]
  const { createTank, WANTED } = await import('./webgpu/tank')
  try {
    const adapter = await gpu.requestAdapter({ powerPreference: 'high-performance' })
    /* A fallback adapter is the processor pretending. WebGL may do better. */
    if (!adapter || adapter.info.isFallbackAdapter) return null
    wanted = WANTED.filter((feature) => adapter.features.has(feature))
    device = await adapter.requestDevice({ requiredFeatures: wanted })
  } catch {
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
  const target = () => (shown ? context.getCurrentTexture() : unseen).createView()

  return {
    name: 'webgpu',
    create: (aspect, detail) => createTank(device, format, target, aspect, detail),
    settle: () => device.queue.onSubmittedWorkDone(),
    settlesLate: true,
    show: () => {
      shown = true
    },
    sent: () => {
      behind++
      const done = () => {
        behind--
      }
      device.queue.onSubmittedWorkDone().then(done, done)
    },
    busy: () => behind >= QUEUE,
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

  const pixel = new Uint8Array(4)
  return {
    name: 'webgl',
    /* Async so that what it throws becomes a rejection. */
    // eslint-disable-next-line @typescript-eslint/require-await
    create: async (aspect, detail) => createTank(gl, aspect, detail),
    /* Reading a pixel is what makes the browser wait for the graphics card. */
    settle: () => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
      return Promise.resolve()
    },
    settlesLate: false,
    show: () => {},
    sent: () => {},
    busy: () => false,
    fits: (width, height) =>
      gl.drawingBufferWidth === width && gl.drawingBufferHeight === height,
    free: () => {
      canvas.removeEventListener('webglcontextlost', lost)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}
