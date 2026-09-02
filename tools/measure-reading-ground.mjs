/*
 * How much the reading ground has to cover, measured rather than judged.
 *
 * The worst case a glyph on this page can meet is NOT the water. It is the
 * densest ink the simulation renders, which is --fds-ink — in the light
 * appearance, the very colour the text is drawn in. Text on text is 1:1, so the
 * ground has to bring back the whole of the 4.5:1 floor by itself.
 *
 * Two floors are measured, because the page draws two kinds of thing over the
 * water: readable text at 4.5:1, and the hairlines, focus ring and link
 * affordances at 3:1. The token takes whichever is larger.
 *
 * Which tokens appear in which list is a DESIGN decision this file records:
 *
 *   - The page's text is drawn in --fds-ink alone. Muting the one sentence to
 *     --fds-ink-muted would nearly double the required coverage (88.7% against
 *     46.6% in the light appearance) and hide the ink behind the thing the ink
 *     exists for. On a page with one sentence there is no hierarchy that muting
 *     would protect.
 *   - --fds-ink-subtle is NOT a text colour. It carries the non-text floor —
 *     it is the same value as --fds-border-strong — and reaches only 3.67:1 on
 *     plain water in the light appearance.
 *   - --fds-accent is not a text colour either. Where the accent has to name
 *     something readable, --fds-accent-ink is the token that is safe to read.
 *
 * Token values are read from the installed design system, never copied here: a
 * copy would agree with the package until the day it quietly stopped.
 *
 * Usage:  node tools/measure-reading-ground.mjs [--json]
 */

import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

import { contrast, maximumInkDensity, oklchToSrgb, parseOklch, requiredCoverage } from '../src/colour.mjs'

const require = createRequire(import.meta.url)

/** Readable text on the page. Floor: 4.5:1. */
const TEXT_TOKENS = ['--fds-ink']

/** Hairlines, focus ring, link affordances. Floor: 3:1. */
const NON_TEXT_TOKENS = ['--fds-border-strong', '--fds-accent', '--fds-focus']

/** The token the reading ground is painted in, and the densest ink beneath it. */
const GROUND_TOKEN = '--fds-canvas'
const WORST_CASE_TOKEN = '--fds-ink'

const APPEARANCES = {
  light: /:root\s*\{([^}]*)\}/,
  dark: /:root\[data-theme='dark'\]\s*\{([^}]*)\}/,
}

function readTokens() {
  const tokensPath = require.resolve('@frufus/design-system/tokens.css')
  const css = readFileSync(tokensPath, 'utf8')

  return Object.fromEntries(
    Object.entries(APPEARANCES).map(([appearance, pattern]) => {
      const block = pattern.exec(css)
      if (!block) throw new Error(`no ${appearance} block in ${tokensPath}`)

      const values = {}
      for (const [, name, value] of block[1].matchAll(/(--fds-[\w-]+)\s*:\s*([^;]+);/g)) {
        values[name] = value.trim()
      }
      return [appearance, values]
    }),
  )
}

/**
 * Per appearance: the coverage each floor demands, and the larger of the two.
 * A `null` anywhere means no coverage below 1 suffices, which would be a
 * palette problem rather than a coverage one.
 */
export function measure() {
  const tokens = readTokens()

  return Object.fromEntries(
    Object.entries(tokens).map(([appearance, values]) => {
      const srgb = (token) => {
        const value = values[token]
        if (!value) throw new Error(`${appearance}: ${token} is not declared`)
        return oklchToSrgb(parseOklch(value))
      }

      const common = { ground: srgb(GROUND_TOKEN), worstCase: srgb(WORST_CASE_TOKEN) }
      const text = requiredCoverage({
        ...common,
        textColours: TEXT_TOKENS.map(srgb),
        floor: 4.5,
      })
      const nonText = requiredCoverage({
        ...common,
        textColours: NON_TEXT_TOKENS.map(srgb),
        floor: 3,
      })

      return [
        appearance,
        { text, nonText, required: text === null || nonText === null ? null : Math.max(text, nonText) },
      ]
    }),
  )
}

/** The one number the token has to clear: the worst appearance's requirement. */
export function requiredEverywhere(result = measure()) {
  const values = Object.values(result).map((appearance) => appearance.required)
  return values.some((value) => value === null) ? null : Math.max(...values)
}

/*
 * The still ground — shown without WebGL and under reduced motion — is where the
 * content does NOT blend, so it is the one place the page owes ordinary contrast
 * floors. And it is not blank water: it is a picture of ink.
 *
 * So the question inverts. Not "how much cover does the text need" but "how much
 * ink may the still picture contain before unblended text stops clearing its
 * floor". The answer is a ceiling the still ground is drawn to.
 */
const STILL_ROLES = [
  { token: '--fds-ink', floor: 4.5 },
  { token: '--fds-ink-muted', floor: 4.5 },
  { token: '--fds-accent-ink', floor: 4.5 },
  { token: '--fds-border-strong', floor: 3 },
  { token: '--fds-accent', floor: 3 },
  { token: '--fds-focus', floor: 3 },
]

export function measureStill() {
  const tokens = readTokens()

  return Object.fromEntries(
    Object.entries(tokens).map(([appearance, values]) => {
      const srgb = (token) => {
        const value = values[token]
        if (!value) throw new Error(`${appearance}: ${token} is not declared`)
        return oklchToSrgb(parseOklch(value))
      }

      const water = srgb('--fds-canvas')
      const ink = srgb('--fds-ink')
      const roles = STILL_ROLES.map((role) => ({ ...role, colour: srgb(role.token) }))

      return [
        appearance,
        {
          onWater: roles.map((role) => ({
            token: role.token,
            floor: role.floor,
            ratio: contrast(role.colour, water),
          })),
          maximumInk: maximumInkDensity({ water, ink, roles }),
        },
      ]
    }),
  )
}

/** The ceiling the still ground must respect in both appearances. */
export function maximumInkEverywhere(result = measureStill()) {
  const values = Object.values(result).map((appearance) => appearance.maximumInk)
  return values.some((value) => value === null) ? null : Math.min(...values)
}

const invokedDirectly =
  process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/'))

if (invokedDirectly && process.argv.includes('--still')) {
  const result = measureStill()
  const ceiling = maximumInkEverywhere(result)

  if (process.argv.includes('--json')) {
    console.log(JSON.stringify({ ...result, maximumInkEverywhere: ceiling }, null, 2))
  } else {
    for (const [appearance, floors] of Object.entries(result)) {
      console.log(`== ${appearance} ==`)
      for (const { token, floor, ratio } of floors.onWater) {
        const verdict = ratio >= floor ? 'ok ' : 'LOW'
        console.log(
          `  ${verdict} ${token.padEnd(22)} ${ratio.toFixed(2).padStart(6)}:1  (floor ${floor})`,
        )
      }
      console.log(
        floors.maximumInk === null
          ? '  no ink at all is affordable here'
          : `  ink ceiling: ${(floors.maximumInk * 100).toFixed(1)}%`,
      )
    }
    console.log(
      ceiling === null
        ? '\nthe still ground cannot carry ink'
        : `\nthe still ground may hold at most ${(ceiling * 100).toFixed(1)}% ink`,
    )
  }

  const failed =
    ceiling === null ||
    Object.values(result).some((a) => a.onWater.some((role) => role.ratio < role.floor))
  process.exit(failed ? 1 : 0)
} else if (invokedDirectly) {
  const result = measure()

  if (process.argv.includes('--json')) {
    console.log(JSON.stringify({ ...result, requiredEverywhere: requiredEverywhere(result) }, null, 2))
  } else {
    const percent = (value) => (value === null ? 'unreachable' : `${(value * 100).toFixed(1)}%`)
    for (const [appearance, floors] of Object.entries(result)) {
      console.log(
        `${appearance.padEnd(6)} text ${percent(floors.text).padStart(11)}` +
          `   non-text ${percent(floors.nonText).padStart(11)}` +
          `   required ${percent(floors.required).padStart(11)}`,
      )
    }
    console.log(`\nthe token must be at least ${percent(requiredEverywhere(result))}`)
  }

  process.exit(requiredEverywhere(result) === null ? 1 : 0)
}
