import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

import { describe, expect, it } from 'vitest'

const require = createRequire(import.meta.url)

const svg = readFileSync('public/favicon.svg', 'utf8')

/*
 * The favicon is the one place in this project where a colour is not a token
 * reference, and it cannot be: the icon is fetched as its own document, with no
 * stylesheet, so no custom property resolves. The values are therefore
 * transcribed — and a transcription that nobody checks drifts the first time
 * the design system's pin moves, silently, in the one image a visitor sees
 * before the page has painted.
 */

function tokensFor(appearance: 'light' | 'dark'): Record<string, string> {
  const css = readFileSync(require.resolve('@frufus/design-system/tokens.css'), 'utf8')
  const pattern =
    appearance === 'light' ? /:root\s*\{([^}]*)\}/ : /:root\[data-theme='dark'\]\s*\{([^}]*)\}/

  const block = pattern.exec(css)
  expect(block, `no ${appearance} block in the design system's tokens`).not.toBeNull()

  const values: Record<string, string> = {}
  for (const [, name, value] of block![1].matchAll(/(--fds-[\w-]+)\s*:\s*([^;]+);/g)) {
    values[name] = value.trim()
  }
  return values
}

/** The colours declared before, and inside, the dark-scheme block. */
function declaredColours(): { light: string[]; dark: string[] } {
  const darkBlock = /@media \(prefers-color-scheme: dark\) \{([\s\S]*?)\n\s*\}/.exec(svg)
  expect(darkBlock, 'the mark declares no dark appearance').not.toBeNull()

  const withoutDark = svg.replace(darkBlock![0], '')
  const find = (source: string) => [...source.matchAll(/oklch\([^)]*\)/g)].map((m) => m[0])

  return { light: find(withoutDark), dark: find(darkBlock![1]) }
}

describe('the mark is the design system, transcribed', () => {
  const declared = declaredColours()

  it('uses only --fds-canvas and --fds-ink, in both appearances', () => {
    for (const appearance of ['light', 'dark'] as const) {
      const tokens = tokensFor(appearance)
      const allowed = [tokens['--fds-canvas'], tokens['--fds-ink']]

      for (const colour of declared[appearance]) {
        expect(allowed, `${appearance}: ${colour} is not --fds-canvas or --fds-ink`).toContain(
          colour,
        )
      }
    }
  })

  it('declares both of them in each appearance, not just one', () => {
    for (const appearance of ['light', 'dark'] as const) {
      const tokens = tokensFor(appearance)
      expect(declared[appearance]).toContain(tokens['--fds-canvas'])
      expect(declared[appearance]).toContain(tokens['--fds-ink'])
    }
  })

  it('would notice a colour that drifted by one step', () => {
    const tokens = tokensFor('light')
    const drifted = tokens['--fds-ink'].replace('0.228', '0.229')

    expect(drifted).not.toBe(tokens['--fds-ink'])
    expect([tokens['--fds-canvas'], tokens['--fds-ink']]).not.toContain(drifted)
  })
})

describe('the mark stands on its own', () => {
  it('references nothing outside itself', () => {
    /* The SVG namespace is a name, not an address — nothing is fetched from
       w3.org. Flagging it would be the same false alarm the build check made
       when it reported a URL inside a Tailwind comment. */
    const external = [...svg.matchAll(/https?:\/\/[^\s"')]+/g)]
      .map((match) => match[0])
      .filter((url) => !url.startsWith('http://www.w3.org/'))

    expect(external).toEqual([])
    expect(svg).not.toContain('@import')
    expect(svg).not.toContain('var(--')
    expect(svg).not.toMatch(/<image\b/)
  })

  it('is not the icon the scaffold supplied', () => {
    expect(svg.toLowerCase()).not.toContain('vite')
    expect(svg).not.toContain('paint0_linear')
  })

  it('stays small enough to be free', () => {
    expect(Buffer.byteLength(svg, 'utf8')).toBeLessThan(2048)
  })
})

describe('the drop crosses the waterline, and steps sideways doing it', () => {
  const line = Number(/<rect class="ink" y="(\d+(?:\.\d+)?)"/.exec(svg)?.[1])
  const halves = [...svg.matchAll(/<circle[^>]*cx="([\d.]+)"[^>]*cy="([\d.]+)"[^>]*r="([\d.]+)"/g)].map(
    (m) => ({ cx: Number(m[1]), cy: Number(m[2]), r: Number(m[3]) }),
  )

  it('is drawn as two halves of one drop', () => {
    expect(halves).toHaveLength(2)
    expect(halves[0].cy).toBe(halves[1].cy)
    expect(halves[0].r).toBe(halves[1].r)
  })

  it('sits astride the line rather than resting above it', () => {
    /* The first version put the circle mostly above the line and read as a
       sunrise; the inversion was invisible at 16 px. This holds the correction. */
    for (const half of halves) {
      expect(half.cy + half.r - line, 'does not reach into the water').toBeGreaterThan(half.r * 0.6)
      expect(line - (half.cy - half.r), 'does not rise out of the water').toBeGreaterThan(
        half.r * 0.6,
      )
    }
  })

  it('displaces the submerged half, so the silhouette catches on itself', () => {
    /* Without the offset the outline runs straight through and the mark is
       inert. The refraction is the whole reason it reads at 16 px. */
    const offset = Math.abs(halves[0].cx - halves[1].cx)

    expect(offset, 'the halves are not displaced').toBeGreaterThan(halves[0].r * 0.4)
    expect(offset, 'they are displaced so far they no longer read as one drop').toBeLessThan(
      halves[0].r,
    )
  })
})
