/*
 * Colour maths for the reading-ground measurement.
 *
 * Deliberately dependency-free and deliberately not exported to the
 * application: nothing here runs in the browser. It exists so a number in
 * src/style.css can be derived and re-derived rather than judged.
 *
 * Two conventions matter and are easy to get wrong:
 *
 *   1. Alpha compositing happens in GAMMA-ENCODED sRGB, because that is what a
 *      browser does when it paints one layer over another on an ordinary page.
 *      Compositing in linear light would give a different — and prettier —
 *      answer than the one the visitor actually sees.
 *   2. Relative luminance is computed from LINEAR sRGB, per WCAG. So the order
 *      is: convert to encoded sRGB, composite there, then decode for luminance.
 */

const NUMBER = String.raw`([+-]?(?:\d*\.\d+|\d+\.?\d*)(?:e[+-]?\d+)?)(%|deg)?`
const OKLCH = new RegExp(
  String.raw`^oklch\(\s*${NUMBER}\s+${NUMBER}\s+${NUMBER}\s*(?:/\s*[^)]*)?\)$`,
  'i',
)

/**
 * Parse `oklch(L C H)` into `{ l, c, h }`. Throws on anything else.
 *
 * Both spellings have to work, and the difference is not cosmetic:
 *
 *   authored   oklch(0.606 0.02 214)     — what the token stylesheet says
 *   computed   oklch(60.6% .02 214)      — what getComputedStyle gives back
 *
 * The browser normalises lightness to a percentage when it hands a custom
 * property back, so a parser that accepts only the authored form works
 * perfectly against the stylesheet on disk and fails silently in the browser —
 * which is exactly how it failed here, by switching the background off.
 *
 * Per CSS Color 4: for oklch, 100% lightness is 1 and 100% chroma is 0.4. An
 * alpha component is accepted and dropped; these colours are used opaque.
 */
export function parseOklch(value) {
  const match = OKLCH.exec(String(value).trim())
  if (!match) throw new Error(`not an oklch() colour: ${value}`)

  const scale = (raw, unit, full) => (unit === '%' ? (Number(raw) / 100) * full : Number(raw))

  return {
    l: scale(match[1], match[2], 1),
    c: scale(match[3], match[4], 0.4),
    h: Number(match[5]),
  }
}

/** OKLCh to linear sRGB, clamped into gamut. */
export function oklchToLinearSrgb({ l, c, h }) {
  const hRad = (h * Math.PI) / 180
  const a = c * Math.cos(hRad)
  const b = c * Math.sin(hRad)

  const lCube = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const mCube = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const sCube = (l - 0.0894841775 * a - 1.291485548 * b) ** 3

  return [
    4.0767416621 * lCube - 3.3077115913 * mCube + 0.2309699292 * sCube,
    -1.2684380046 * lCube + 2.6097574011 * mCube - 0.3413193965 * sCube,
    -0.0041960863 * lCube - 0.7034186147 * mCube + 1.707614701 * sCube,
  ].map((channel) => Math.min(1, Math.max(0, channel)))
}

const encode = (channel) =>
  channel <= 0.0031308 ? channel * 12.92 : 1.055 * channel ** (1 / 2.4) - 0.055

const decode = (channel) =>
  channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4

/** OKLCh to gamma-encoded sRGB, each channel 0..1. */
export function oklchToSrgb(colour) {
  return oklchToLinearSrgb(colour).map(encode)
}

/** WCAG relative luminance of a gamma-encoded sRGB triple. */
export function luminance(srgb) {
  const [r, g, b] = srgb.map(decode)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG contrast ratio between two gamma-encoded sRGB triples. */
export function contrast(a, b) {
  const [lighter, darker] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (lighter + 0.05) / (darker + 0.05)
}

/** `over` painted at `alpha` on top of `under`, both gamma-encoded sRGB. */
export function composite(over, under, alpha) {
  return over.map((channel, i) => alpha * channel + (1 - alpha) * under[i])
}

/**
 * The smallest coverage at which every text colour clears `floor` against the
 * reading ground composited over the worst case the background can render.
 *
 * Returns `null` when no coverage below 1 suffices — which would mean the
 * palette, not the coverage, is the problem.
 */
export function requiredCoverage({ ground, worstCase, textColours, floor = 4.5, step = 0.001 }) {
  for (let alpha = 0; alpha <= 1.0000001; alpha += step) {
    const background = composite(ground, worstCase, Math.min(alpha, 1))
    const worst = Math.min(...textColours.map((text) => contrast(text, background)))
    if (worst >= floor) return Math.round(alpha * 1000) / 1000
  }
  return null
}

/**
 * The other direction, and the one the still ground needs.
 *
 * The still ground is not blank water — it is a picture of ink. So the question
 * is not how much cover to add but how much ink may be there at all before
 * unblended text stops clearing its floor. Returns the largest ink density that
 * still holds, or `null` when even blank water fails.
 *
 * `roles` is a list of `{ colour, floor }`, because text and affordances answer
 * to different numbers and the binding one is whichever gives out first.
 */
export function maximumInkDensity({ water, ink, roles, step = 0.001 }) {
  const holds = (density) => {
    const background = composite(ink, water, density)
    return roles.every(({ colour, floor }) => contrast(colour, background) >= floor)
  }

  if (!holds(0)) return null

  let best = 0
  for (let density = 0; density <= 1.0000001; density += step) {
    if (!holds(Math.min(density, 1))) break
    best = Math.min(density, 1)
  }
  return Math.round(best * 1000) / 1000
}
