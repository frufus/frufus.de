export interface CoverageResult {
  text: number | null
  nonText: number | null
  required: number | null
}

export interface StillRole {
  token: string
  floor: number
  ratio: number
}

export interface StillResult {
  onWater: StillRole[]
  maximumInk: number | null
}

export function measure(): Record<string, CoverageResult>
export function requiredEverywhere(result?: Record<string, CoverageResult>): number | null

export function measureStill(): Record<string, StillResult>
export function maximumInkEverywhere(result?: Record<string, StillResult>): number | null
