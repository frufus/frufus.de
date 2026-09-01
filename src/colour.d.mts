export type Srgb = number[]
export interface Oklch {
  l: number
  c: number
  h: number
}

export function parseOklch(value: string): Oklch
export function oklchToLinearSrgb(colour: Oklch): Srgb
export function oklchToSrgb(colour: Oklch): Srgb
export function luminance(srgb: Srgb): number
export function contrast(a: Srgb, b: Srgb): number
export function composite(over: Srgb, under: Srgb, alpha: number): Srgb

export function requiredCoverage(options: {
  ground: Srgb
  worstCase: Srgb
  textColours: Srgb[]
  floor?: number
  step?: number
}): number | null

export function maximumInkDensity(options: {
  water: Srgb
  ink: Srgb
  roles: Array<{ colour: Srgb; floor: number }>
  step?: number
}): number | null
