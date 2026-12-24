/*
 * The programs of the WebGPU tank (tank.ts), in WGSL.
 *
 * Water lives in three-dimensional textures, ink in storage buffers; both are
 * moved by compute shaders. Only the picture itself is drawn: the layers, how
 * each drop moves, and three passes that turn ink into colour.
 *
 * No colour is written down here. `finish` gets water, thin and core from the
 * design tokens (src/background/inkColours.ts).
 */

export type Vec3 = [number, number, number]

export interface Layout {
  /** Cells of the water. */
  cells: Vec3
  origin: Vec3
  size: Vec3
  slots: number
  /** In how many parts a settled drop is renewed. */
  shares: number
  /** Seconds until a drop's last traces are rinsed out. */
  life: number
  /** Specks per drop. */
  specks: number
  /** Points of one layer, around and along the drop, and the layers stored. */
  around: number
  along: number
  layers: number
  /** The motion map of one drop, in pixels. */
  map: [number, number]
  /** Whether the pictures can be read with interpolation. */
  smooth: boolean
}

/** What a program can be given; tank.ts makes the matching bindings. */
export const KINDS = {
  flow: 'texture_3d<f32>',
  flowOut: 'texture_storage_3d<rgba16float, write>',
  packed: 'texture_3d<f32>',
  packedOut: 'texture_storage_3d<rgba32float, write>',
  points: 'array<vec4f>',
  pointsOut: 'array<vec4f>',
  weight: 'array<u32>',
  weightOut: 'array<atomic<u32>>',
  pictures: 'texture_2d_array<f32>',
  image: 'texture_2d<f32>',
} as const

export type Kind = keyof typeof KINDS

export interface Source {
  uses: Record<string, Kind>
  compute?: string
  vertex?: string
  fragment?: string
}

/*
 * One block of parameters for every pass, so there is one way to write it.
 * PARAMS is the single list: the WGSL struct and the writer in tank.ts both
 * come from it. Every entry is a number of vec4s.
 */
export const PARAMS = {
  /** dt, seed, mass or optical depth of a layer, edge softness or number of steps */
  step: 1,
  /** first layer, layers between, skip, phase */
  batch: 1,
  /** slot, offset into the points, whether to interpolate */
  which: 1,
  /** width and height of the picture */
  screen: 1,
  cut: 1,
  left: 1,
  counts: 1,
  centres: 3,
  forms: 3,
  uneven: 3,
  velocity: 1,
  spin: 1,
  water: 1,
  thin: 1,
  core: 1,
  scale: 3,
  gap: 3,
  /** Where clear water streams in: middle x and y, half width and half height. */
  spring: 1,
  /** What the picture shows: its middle in the tank, and how many times magnified. */
  camera: 1,
  /** From this picture's pixels to those of the one it is made from: offset and scale. */
  lens: 1,
} as const

const WHOLE_NUMBERS = new Set(['batch', 'which', 'counts'])

/** Ink in a cell is added up in whole numbers; this many are one unit. */
export const WEIGHT_UNIT = 2 ** 20

const number = (v: number) => (Number.isInteger(v) ? `${v}.0` : String(v))
const vec3f = (v: number[]) => `vec3f(${v.map(number).join(', ')})`
const vec3i = (v: number[]) => `vec3i(${v.join(', ')})`

function common(layout: Layout): string {
  const fields = Object.entries(PARAMS).map(([name, count]) => {
    const type = WHOLE_NUMBERS.has(name) ? 'vec4i' : 'vec4f'
    return `  ${name}: ${count === 1 ? type : `array<${type}, ${count}>`},`
  })
  return `
struct Params {
${fields.join('\n')}
}
@group(0) @binding(0) var<uniform> p: Params;
@group(0) @binding(1) var linear: sampler;

const CELLS = ${vec3i(layout.cells)};
const PACKED = ${vec3i([Math.ceil(layout.cells[0] / 4), layout.cells[1], layout.cells[2]])};
const ORIGIN = ${vec3f(layout.origin)};
const SIZE = ${vec3f(layout.size)};
const CELL = SIZE / vec3f(CELLS);
const SLOTS = ${layout.slots};
const SHARES = ${layout.shares};
const SPECKS = ${layout.specks};
const AROUND = ${layout.around};
const ALONG = ${layout.along};
const LAYERS = ${layout.layers};
const LAYER_POINTS = AROUND * ALONG;
const AXES = array<vec3i, 3>(vec3i(1, 0, 0), vec3i(0, 1, 0), vec3i(0, 0, 1));

fn place(c: vec3i) -> vec3f { return ORIGIN + (vec3f(c) + 0.5) * CELL; }
fn inside(c: vec3i) -> bool { return all(c >= vec3i(0)) && all(c < CELLS); }
fn cell_index(c: vec3i) -> i32 {
  let k = clamp(c, vec3i(0), CELLS - 1);
  return k.x + CELLS.x * (k.y + CELLS.y * k.z);
}
/* The value in a cell; beyond the wall, that of the last cell before it. */
fn at(t: texture_3d<f32>, c: vec3i) -> vec3f {
  return textureLoad(t, clamp(c, vec3i(0), CELLS - 1), 0).xyz;
}
fn packed_at(t: texture_3d<f32>, c: vec3i) -> vec4f {
  return textureLoad(t, clamp(c, vec3i(0), PACKED - 1), 0);
}
/* The value at a place in the tank. */
fn sample_at(t: texture_3d<f32>, x: vec3f) -> vec3f {
  return textureSampleLevel(t, linear, (x - ORIGIN) / SIZE, 0.0).xyz;
}
/* Which of the drop's pieces a share of its volume belongs to. */
fn piece_of(f: f32) -> i32 { return select(select(2, 1, f < p.cut.y), 0, f < p.cut.x); }
`
}

/*
 * How a drop arrives: up to three pieces, each stretched or squashed, tilted,
 * bent and uneven. body() turns a direction and a depth inside piece k into a
 * place in the tank.
 */
const BODY = `
fn turn(v: vec2f, a: f32) -> vec2f { return vec2f(cos(a) * v.x - sin(a) * v.y, sin(a) * v.x + cos(a) * v.y); }
fn body(k: i32, a: f32, c: f32, depth: f32) -> vec3f {
  let s = sqrt(max(1.0 - c * c, 0.0));
  let q = p.uneven[k];
  let e = p.forms[k];
  let g = 1.0 + s * q.x * (sin(2.0 * a + q.y) + 0.8 * sin(3.0 * a + q.z + c * 2.0)
    + 0.6 * s * sin(5.0 * a + q.w) + 0.7 * sin(c * 3.0 + 2.0 * a + q.w)) + q.x * 0.5 * sin(c * 4.0 + q.y);
  var v = vec3f(cos(a) * s, c, sin(a) * s) * g * depth * vec3f(e.x, e.x * e.y, e.x);
  v.x += q.x * 1.5 * sin(v.y / e.x * 1.6 + q.z) * e.x;
  v.z += q.x * 1.5 * sin(v.y / e.x * 1.4 + q.w) * e.x;
  let upright = turn(v.xy, e.z);
  v = vec3f(upright, v.z);
  let turned = turn(v.xz, e.w);
  return p.centres[k].xyz + vec3f(turned.x * p.centres[k].w, v.y, turned.y);
}
`

/* Where the ink in a cell came from. */
const BACK = `
  let x = place(c);
  let y = x - p.step.x * sample_at(flow, x - 0.5 * p.step.x * sample_at(flow, x));
`

/* The first and last stored layer of the piece that layer l belongs to. */
const BOUNDS = `
fn bounds(l: i32) -> vec2i {
  let k = piece_of((f32(l) + 0.5) / f32(LAYERS));
  var lo = 0;
  if (k > 0) { lo = i32(ceil(p.cut[k - 1] * f32(LAYERS) - 0.5)); }
  return vec2i(lo, i32(ceil(p.cut[k] * f32(LAYERS) - 0.5)) - 1);
}
`

/** A compute pass over the cells of the water, or over its packed texels. */
const overCells = (body: string, before = '', extent = 'CELLS') => `
${before}
@compute @workgroup_size(4, 4, 4)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let c = vec3i(id);
  if (any(c >= ${extent})) { return; }
  ${body}
}`

/** A compute pass over a list. */
const overList = (length: string, body: string, before = '') => `
${before}
@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let i = i32(id.x);
  if (i >= ${length}) { return; }
  ${body}
}`

/** One triangle that covers the whole target. */
const COVER = `
@vertex fn cover(@builtin(vertex_index) v: u32) -> @builtin(position) vec4f {
  return vec4f(f32((v << 1u) & 2u) * 2.0 - 1.0, f32(v & 2u) * 2.0 - 1.0, 0.0, 1.0);
}`

/* Carried by the water, with the flow halfway along the step. */
const carried = (length: string, stays: string) =>
  overList(
    length,
    `let k = p.which.x * ${length} + i;
  let q = points[k];
  ${stays}
  var x = q.xyz;
  for (var n = 0; n < i32(p.step.w); n++) {
    x += p.step.x * sample_at(flow, x + 0.5 * p.step.x * sample_at(flow, x));
  }
  points[k] = vec4f(x, q.w);`,
  )

export function tankShaders(layout: Layout) {
  const lastChannel = (layout.cells[0] - 1) % 4
  const [mapWide, mapHigh] = layout.map

  return {
    common: common(layout),
    programs: {
      /* --- the water ----------------------------------------------------- */

      /* MacCormack: carry forward, carry back, take half the error off, and
         never leave the range of the cells it came from. */
      advect: {
        uses: { flow: 'flow', carried: 'flow', out: 'flowOut' },
        compute: overCells(
          `${BACK} textureStore(out, c, vec4f(sample_at(carried, y), 0.0));`,
        ),
      },

      correct: {
        uses: { flow: 'flow', forth: 'flow', home: 'flow', out: 'flowOut' },
        compute: overCells(`${BACK}
  let r = at(forth, c) + 0.5 * (at(flow, c) - at(home, c));
  let b = vec3i(floor((y - ORIGIN) / CELL - 0.5));
  var lo = vec3f(1e9);
  var hi = vec3f(-1e9);
  for (var i = 0; i < 8; i++) {
    let q = at(flow, b + vec3i(i & 1, (i >> 1) & 1, i >> 2));
    lo = min(lo, q);
    hi = max(hi, q);
  }
  textureStore(out, c, vec4f(clamp(r, lo, hi), 0.0));`),
      },

      /* Viscosity (velocity.w), and the weight of the ink (spin.w). */
      force: {
        uses: { flow: 'flow', weight: 'weight', out: 'flowOut' },
        compute: overCells(`
  let v = at(flow, c);
  var l = -6.0 * v;
  for (var i = 0; i < 3; i++) { l += at(flow, c + AXES[i]) + at(flow, c - AXES[i]); }
  let ink = f32(weight[cell_index(c)]) / ${number(WEIGHT_UNIT)};
  var a = p.velocity.w * l / (CELL.x * CELL.x);
  a.y -= p.spin.w * min(ink, 1.0);
  textureStore(out, c, vec4f(v + p.step.x * a, 0.0));`),
      },

      /* Four neighbouring cells along x in one texel: a quarter of the reads
         for the pressure. */
      divergence: {
        uses: { flow: 'flow', out: 'packedOut' },
        compute: overCells(
          `var d = vec4f(0.0);
  for (var i = 0; i < 4; i++) { d[i] = divergence(min(vec3i(c.x * 4 + i, c.yz), CELLS - 1)); }
  textureStore(out, c, d);`,
          `
fn through(c: vec3i, e: vec3i, axis: i32) -> f32 {
  if (!inside(c + e)) { return -at(flow, c)[axis]; }
  return at(flow, c + e)[axis];
}
fn divergence(c: vec3i) -> f32 {
  var s = 0.0;
  for (var i = 0; i < 3; i++) { s += through(c, AXES[i], i) - through(c, -AXES[i], i); }
  return 0.5 * s * CELL.x - CELL.x * CELL.x * p.step.y * (inflow(place(c)) - p.step.z);
}
/* Clear water that streams in along a band, at every depth: it parts the ink. What
   comes in leaves evenly everywhere (step.z), because the tank is closed. */
fn inflow(x: vec3f) -> f32 {
  let d = (x.xy - p.spring.xy) / p.spring.zw;
  return exp(-d.y * d.y) * smoothstep(1.15, 0.9, abs(d.x));
}`,
          'PACKED',
        ),
      },

      /* One Jacobi iteration towards the pressure that keeps the water together. */
      jacobi: {
        uses: { pressure: 'packed', divergence: 'packed', out: 'packedOut' },
        compute: overCells(
          `let m = packed_at(pressure, c);
  var before = vec4f(packed_at(pressure, c - AXES[0]).w, m.xyz);
  var after = vec4f(m.yzw, packed_at(pressure, c + AXES[0]).x);
  if (c.x == 0) { before.x = m.x; }
  if (c.x == PACKED.x - 1) { after[${lastChannel}] = m[${lastChannel}]; }
  var s = before + after - packed_at(divergence, c);
  s += packed_at(pressure, c + AXES[1]) + packed_at(pressure, c - AXES[1]);
  s += packed_at(pressure, c + AXES[2]) + packed_at(pressure, c - AXES[2]);
  textureStore(out, c, s / 6.0);`,
          '',
          'PACKED',
        ),
      },

      project: {
        uses: { flow: 'flow', pressure: 'packed', out: 'flowOut' },
        compute: overCells(
          `var g = vec3f(0.0);
  for (var i = 0; i < 3; i++) { g[i] = pressure_at(c + AXES[i]) - pressure_at(c - AXES[i]); }
  textureStore(out, c, vec4f(at(flow, c) - 0.5 * g / CELL.x, 0.0));`,
          `
fn pressure_at(c: vec3i) -> f32 {
  let k = clamp(c, vec3i(0), CELLS - 1);
  return textureLoad(pressure, vec3i(k.x / 4, k.yz), 0)[k.x % 4];
}`,
        ),
      },

      /* A little unrest where a drop goes in, so that no two unfold alike. */
      stir: {
        uses: { flow: 'flow', out: 'flowOut' },
        compute: overCells(
          `let x = place(c);
  let s = p.uneven[0];
  let unrest = roll(x * 9.0, s.yzw) + 0.7 * roll(x.yzx * 21.0, s.wyz).zxy;
  textureStore(out, c, vec4f(at(flow, c) + p.step.z * unrest, 0.0));`,
          `
fn roll(v: vec3f, s: vec3f) -> vec3f {
  return vec3f(sin(v.z + s.x) + cos(v.y + s.y), sin(v.x + s.y) + cos(v.z + s.z), sin(v.y + s.z) + cos(v.x + s.x));
}`,
        ),
      },

      /* The water a drop arrives in moves with it; not perfectly even. */
      pour: {
        uses: { flow: 'flow', weight: 'weight', out: 'flowOut' },
        compute: overCells(`
  var sum = 0.0;
  for (var z = -1; z < 2; z++) { for (var y = -1; y < 2; y++) { for (var x = -1; x < 2; x++) {
    sum += f32(weight[cell_index(c + vec3i(x, y, z))]) / ${number(WEIGHT_UNIT)};
  } } }
  let m = smoothstep(0.05, 0.7, sum / 27.0);
  let push = p.velocity.xyz + cross(p.spin.xyz, place(c) - p.centres[0].xyz);
  textureStore(out, c, vec4f(mix(at(flow, c), push, m), 0.0));`),
      },

      /* --- the ink ------------------------------------------------------- */

      /* A new drop's specks fill its body evenly ... */
      fill: {
        uses: { points: 'pointsOut' },
        compute: overList(
          'SPECKS',
          `let a = vec3u(3518319153u, 2882110345u, 2360945575u);
  let r = vec3f((u32(i) * a + vec3u(u32(p.step.y))) >> vec3u(8u)) / 16777216.0;
  let k = piece_of((f32(i) + 0.5) / f32(SPECKS));
  points[p.which.x * SPECKS + i] = vec4f(body(k, 6.2831853 * r.x, 2.0 * r.y - 1.0, pow(r.z, 1.0 / 3.0)), 0.0);`,
          BODY,
        ),
      },

      /* ... and its layers are nested in it, rows packed towards the tip, which
         the flow pulls apart most. w is the share of the drop's ink that belongs
         to this point. */
      wrap: {
        uses: { points: 'pointsOut' },
        compute: overList(
          'LAYERS * LAYER_POINTS',
          `let l = i / LAYER_POINTS;
  let j = f32((i % LAYER_POINTS) / AROUND);
  let f = (f32(l) + 0.5) / f32(LAYERS);
  let k = piece_of(f);
  var lo = 0.0;
  if (k > 0) { lo = p.cut[k - 1]; }
  let depth = pow((f - lo) / (p.cut[k] - lo), 1.0 / 3.0);
  let ink = (cos(row(j - 0.5)) - cos(row(j + 0.5))) / f32(2 * AROUND * LAYERS);
  let angle = 6.2831853 * f32(i % AROUND) / f32(AROUND);
  points[p.which.x * LAYERS * LAYER_POINTS + i] = vec4f(body(k, angle, -cos(row(j)), depth), ink);`,
          `${BODY}
fn row(j: f32) -> f32 {
  let t = clamp(j / f32(ALONG - 1), 0.0, 1.0);
  if (t <= 0.0) { return 0.0; }
  if (t >= 1.0) { return 3.1415927; }
  if (t < 0.36) { return 0.8 * exp((t / 0.36 - 1.0) * 5.5); }
  return mix(0.8, 3.1415927, (t - 0.36) / 0.64);
}`,
        ),
      },

      carrySpecks: {
        uses: { flow: 'flow', points: 'pointsOut' },
        compute: carried('SPECKS', 'if (q.y < -0.13) { return; }'),
      },

      carryLayers: {
        uses: { flow: 'flow', points: 'pointsOut' },
        compute: carried('LAYERS * LAYER_POINTS', ''),
      },

      /* How much ink sits in each cell of water. */
      weigh: {
        uses: { points: 'points', weight: 'weightOut' },
        compute: overList(
          'SPECKS',
          `let c = vec3i(floor((points[p.which.x * SPECKS + i].xyz - ORIGIN) / CELL));
  if (inside(c)) { atomicAdd(&weight[cell_index(c)], u32(p.step.z * ${number(WEIGHT_UNIT)} + 0.5)); }`,
        ),
      },

      /* --- the picture --------------------------------------------------- */

      /* Between the stored layers more are drawn, smoothly interpolated, so that
         no single one shows. */
      interpolate: {
        uses: { points: 'points', out: 'pointsOut' },
        compute: overList(
          'p.which.w * LAYER_POINTS',
          `let g = (p.batch.x + i / LAYER_POINTS) * p.batch.z + p.batch.w;
  let limits = bounds(g / p.batch.y);
  let x = (f32(g) + 0.5) / f32(p.batch.y) - 0.5;
  let b = i32(floor(x));
  let f = x - f32(b);
  let n = clamp(vec4i(b - 1, b, b + 1, b + 2), vec4i(limits.x), vec4i(limits.y));
  let w = vec4f(f * (-0.5 + f * (1.0 - 0.5 * f)), 1.0 + f * f * (-2.5 + 1.5 * f),
    f * (0.5 + f * (2.0 - 1.5 * f)), f * f * (-0.5 + 0.5 * f));
  let k = p.which.x * LAYERS * LAYER_POINTS + i % LAYER_POINTS;
  out[p.which.y + i] = w.x * points[k + n.x * LAYER_POINTS] + w.y * points[k + n.y * LAYER_POINTS]
    + w.z * points[k + n.z * LAYER_POINTS] + w.w * points[k + n.w * LAYER_POINTS];`,
          BOUNDS,
        ),
      },

      /* Ink per area as seen from the front: the ink of a piece over the area it
         covers. A layer seen edge-on covers little and is dark, but never thinner
         than the layer itself. One value for the two triangles between four points:
         the ink of both over the area of both, so none is lost or invented. */
      layer: {
        uses: { points: 'points' },
        vertex: `
${BOUNDS}
struct Corner { @builtin(position) position: vec4f, @location(0) @interpolate(flat, first) ink: f32 }
fn seen_area(a: vec3f, b: vec3f, c: vec3f) -> f32 {
  let n = 0.5 * cross(b - a, c - a);
  return sqrt(n.z * n.z + 0.03 * dot(n, n) + 1e-26);
}
@vertex fn draw(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32) -> Corner {
  let v = i32(vertex);
  var l = i32(instance);
  let g = (p.batch.x + l) * p.batch.z + p.batch.w;
  if (p.which.z == 1) {
    /* a drawn layer that is a stored one: read it where it lies */
    let limits = bounds(g / p.batch.y);
    l = clamp(g / p.batch.y, limits.x, limits.y);
  }
  let base = p.which.y + l * LAYER_POINTS;
  let a = points[base + v];
  var o: Corner;
  o.ink = 0.0;
  if (v < LAYER_POINTS - AROUND) {
    let beside = select(v + 1, v + 1 - AROUND, v % AROUND == AROUND - 1);
    let b = points[base + v + AROUND];
    let c = points[base + beside];
    let d = points[base + beside + AROUND];
    let ink = p.step.z * (2.0 * a.w + b.w + c.w + 2.0 * d.w) / 6.0;
    let area = seen_area(a.xyz, b.xyz, d.xyz) + seen_area(a.xyz, d.xyz, c.xyz);
    o.ink = min(ink / area, 1.0 / f32(p.batch.y));
  }
  /* every layer a fraction of a pixel aside, so their edges do not line up */
  let aside = (fract(f32(g) * vec2f(0.7548777, 0.5698403)) - 0.5) * 2.0 / p.screen.xy;
  let seen = (a.xy - p.camera.xy) * 2.0 * p.camera.z;
  o.position = vec4f(seen.x * p.screen.y / p.screen.x + aside.x, seen.y + aside.y, 0.0, 1.0);
  return o;
}`,
        fragment: `
@fragment fn paint(@location(0) @interpolate(flat, first) ink: f32) -> @location(0) vec4f {
  return vec4f(ink, 0.0, 0.0, 1.0);
}`,
      },

      /* How each drop moves across the screen, for carrying its older parts along
         between redraws (temporal reprojection, as clouds in games do it). One
         small map per drop: a pale drop must not be towed by a dense one in front
         of it. Every eighth speck tells where the water takes it; a few cast a
         wide, faint net for thin veils that have no speck nearby. */
      motion: {
        uses: { points: 'points', flow: 'flow' },
        vertex: `
struct Dot { @builtin(position) position: vec4f, @location(0) velocity: vec3f, @location(1) corner: vec2f }
/* One triangle around each dot, all in one go: an instance per dot would cost the
   graphics card more than the dots themselves. */
const CORNERS = array<vec2f, 3>(vec2f(-0.5, -0.5), vec2f(1.5, -0.5), vec2f(-0.5, 1.5));
@vertex fn dot_at(@builtin(vertex_index) vertex: u32) -> Dot {
  let n = i32(vertex / 3u);
  let x = points[p.which.x * SPECKS + n * 8 + n % 8].xyz;
  let wide = n % 16 == 0;
  let q = (x.xy - ORIGIN.xy) / SIZE.xy;
  var o: Dot;
  o.velocity = vec3f(sample_at(flow, x).xy, select(1.0, 0.004, wide));
  o.corner = CORNERS[vertex % 3u];
  if (any(q < vec2f(0.0)) || any(q > vec2f(1.0))) { o.position = vec4f(9.0, 9.0, 9.0, 1.0); return o; }
  let reach = select(3.0, 17.0, wide) / vec2f(${mapWide}.0, ${mapHigh}.0);
  o.position = vec4f((q + o.corner * reach) * 2.0 - 1.0, 0.0, 1.0);
  return o;
}`,
        fragment: `
@fragment fn paint(@location(0) velocity: vec3f, @location(1) corner: vec2f) -> @location(0) vec4f {
  if (any(corner > vec2f(0.5))) { discard; }
  return vec4f(velocity.xy, 1.0, 0.0) * velocity.z * exp(-9.0 * dot(corner, corner));
}`,
      },

      /* All drops together: ink along the line of sight, and what it lets through.
         Rows count downwards here, the tank counts upwards. */
      absorb: {
        uses: { pictures: 'pictures', motion: 'image' },
        vertex: COVER,
        fragment: `
fn older(q: vec2f, l: i32) -> f32 {
  ${
    layout.smooth
      ? 'return textureSampleLevel(pictures, linear, (q + 0.5) / p.screen.xy, l, 0.0).x;'
      : `let b = vec2i(q);
  let f = q - vec2f(b);
  let above = mix(textureLoad(pictures, b, l, 0).x, textureLoad(pictures, b + vec2i(1, 0), l, 0).x, f.x);
  let below = mix(textureLoad(pictures, b + vec2i(0, 1), l, 0).x, textureLoad(pictures, b + 1, l, 0).x, f.x);
  return mix(above, below, f.y);`
  }
}
@fragment fn paint(@builtin(position) position: vec4f) -> @location(0) vec4f {
  let f = position.xy;
  let x = vec2f(f.x / p.screen.y - 0.5 * p.screen.x / p.screen.y, 1.0 - f.y / p.screen.y);
  var h = (x - ORIGIN.xy) / SIZE.xy;
  h.y = 1.0 - h.y;
  let half_texel = 0.5 / vec2f(${mapWide}.0, ${mapHigh}.0);
  h = clamp(h, half_texel, 1.0 - half_texel);
  var d = 0.0;
  for (var i = 0; i < SLOTS; i++) {
    if (p.left[i] <= 0.0) { continue; }
    let m = textureSampleLevel(motion, linear, (h + vec2f(f32(i % 2), f32(i / 2))) * 0.5, 0.0).xyz;
    var v = vec2f(0.0);
    if (m.z > 1e-6) { v = vec2f(m.x, -m.y) / m.z * p.screen.y; }
    for (var k = 0; k < p.counts[i]; k++) {
      let l = i * SHARES + k;
      let z = p.scale[l / 4][l % 4];
      let g = v * p.gap[l / 4][l % 4];
      if (z > 0.99 && dot(g, g) < 0.01) { d += p.left[i] * textureLoad(pictures, vec2i(f), l, 0).x; }
      else { d += p.left[i] * older(clamp((f - g) * z - 0.5, vec2f(0.0), floor(p.screen.xy * z) - 1.0), l); }
    }
  }
  return vec4f(1.0 - exp(-max(d, 0.0)), 0.0, 0.0, 1.0);
}`,
      },

      /* A speck of ink smaller than a pixel is hit or missed by chance. A pixel
         darker or lighter than everything around it is such a hit; it gets the
         value of its nearest neighbour in darkness. */
      calm: {
        uses: { light: 'image' },
        vertex: COVER,
        fragment: `
@fragment fn paint(@builtin(position) position: vec4f) -> @location(0) vec4f {
  let last = vec2i(textureDimensions(light)) - 1;
  let f = vec2i(position.xy);
  var lo = 1.0;
  var hi = 0.0;
  for (var i = 0; i < 9; i++) {
    if (i == 4) { continue; }
    let v = textureLoad(light, clamp(f + vec2i(i % 3 - 1, i / 3 - 1), vec2i(0), last), 0).x;
    lo = min(lo, v);
    hi = max(hi, v);
  }
  return vec4f(clamp(textureLoad(light, f, 0).x, lo, hi), 0.0, 0.0, 1.0);
}`,
      },

      /* Edges smoothed by less than a pixel, and the colours. */
      finish: {
        uses: { light: 'image', whole: 'image' },
        vertex: COVER,
        fragment: `
@fragment fn paint(@builtin(position) position: vec4f) -> @location(0) vec4f {
  let last = vec2i(textureDimensions(light)) - 1;
  let f = vec2i(position.xy);
  let near = vec3f(p.step.w, 1.0 - 2.0 * p.step.w, p.step.w);
  var a = 0.0;
  if (p.lens.z > 0.0) {
    /* On the way to a closer look: what there is already, enlarged, and around it the
       whole picture. The exact one follows when the camera rests. */
    let res = vec2f(textureDimensions(light));
    let q = (position.xy - 0.5 * res) * p.lens.z + 0.5 * res + p.lens.xy;
    let inside = all(q >= vec2f(0.5)) && all(q <= res - 0.5);
    let w = (position.xy - 0.5 * res) / p.camera.z + 0.5 * res + vec2f(p.camera.x, 0.5 - p.camera.y) * res.y;
    let near = textureSampleLevel(light, linear, q / res, 0.0).x;
    let far = textureSampleLevel(whole, linear, w / res, 0.0).x;
    a = select(far, near, inside);
    let ink = mix(p.thin.xyz, p.core.xyz, smoothstep(0.05, 0.7, a));
    return vec4f(mix(p.water.xyz, ink, a), 1.0);
  }
  for (var y = 0; y < 3; y++) { for (var x = 0; x < 3; x++) {
    a += near[x] * near[y] * textureLoad(light, clamp(f + vec2i(x - 1, y - 1), vec2i(0), last), 0).x;
  } }
  let ink = mix(p.thin.xyz, p.core.xyz, smoothstep(0.05, 0.7, a));
  return vec4f(mix(p.water.xyz, ink, a), 1.0);
}`,
      },
    } satisfies Record<string, Source>,
  }
}

export type ProgramName = keyof ReturnType<typeof tankShaders>['programs']
