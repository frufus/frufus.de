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
    /*
     * Two numbers, because they answer different questions. The drawing is what
     * has to stay simple — a mark that needs a kilobyte of geometry will not
     * survive 16 pixels anyway. The file may be larger than the drawing, and
     * should be: `public/` ships verbatim, so the reasoning travels with it,
     * and a favicon whose comment is longer than its paths is a good trade.
     *
     * The first version of this test measured only the file and failed the day
     * the comment grew. That is a limit that teaches you to raise limits.
     */
    const drawing = svg.replace(/<!--[\s\S]*?-->/g, '')

    expect(Buffer.byteLength(drawing, 'utf8'), 'the drawing itself').toBeLessThan(1400)
    expect(Buffer.byteLength(svg, 'utf8'), 'the whole file').toBeLessThan(4096)
  })
})

describe('the letter crosses the waterline', () => {
  const line = Number(/<rect class="ink" y="(\d+(?:\.\d+)?)"/.exec(svg)?.[1])
  const strokes = [...svg.matchAll(/<path class="(ink|water)stroke"[^>]*stroke-width="([\d.]+)"[^>]*d="([^"]+)"/g)]

  it('draws the same letter twice, once in each half', () => {
    const above = strokes.filter(([, colour]) => colour === 'ink').map(([, , , d]) => d)
    const below = strokes.filter(([, colour]) => colour === 'water').map(([, , , d]) => d)

    expect(above.length).toBeGreaterThan(0)
    expect(below).toEqual(above)
  })

  it('reaches from above the line to below it', () => {
    /* The stem has to cross, or the inversion has nothing to happen to. */
    const ys = strokes.flatMap(([, , , d]) =>
      [...d.matchAll(/(-?[\d.]+)[ ,]+(-?[\d.]+)/g)].map((m) => Number(m[2])),
    )

    expect(Math.min(...ys), 'nothing rises above the waterline').toBeLessThan(line)
    expect(Math.max(...ys), 'nothing reaches below the waterline').toBeGreaterThan(line)
  })

  it('carries far more weight than the page\'s own type', () => {
    /*
     * The weight is the whole reason the letter survives 16 px, and it is the
     * one thing about this mark that is easy to "tidy up" later into something
     * that looks right at 64 and is a smudge in a tab.
     */
    const widths = strokes.map(([, , width]) => Number(width))

    for (const width of widths) expect(width).toBeGreaterThanOrEqual(5)
  })

  it('keeps the whole busy half of the letter above the line', () => {
    /* Putting the waterline on the crossbar was tried: the letter read as a
       hook. The crossbar belongs entirely in the air. */
    const crossbar = strokes.find(([, , , d]) => d.includes('H'))
    expect(crossbar, 'no crossbar').toBeDefined()

    const y = Number(/M\s*[\d.]+\s+([\d.]+)/.exec(crossbar![3])?.[1])
    expect(y).toBeLessThan(line)
  })
})

describe('the mark is a file a browser will parse', () => {
  /*
   * Every other assertion in this file reads the SVG as text. That is why a
   * file no browser could render passed all of them: a regex is happy with
   * malformed XML, and an SVG that fails to parse is not drawn at all - the tab
   * shows nothing, and nothing anywhere reports why.
   *
   * The specific way it failed is worth remembering. The comment explaining
   * that the colours are transcribed token values named those tokens, and a
   * token name begins with two hyphens - which XML forbids inside a comment.
   * The documentation broke the thing it documented.
   */
  it('is well-formed XML', () => {
    // DOMParser is the environment's: these tests already run in jsdom, so the
    // check uses the same parser a browser would rather than a hand-rolled one.
    const doc = new DOMParser().parseFromString(svg, 'image/svg+xml')
    const error = doc.querySelector('parsererror')

    expect(error?.textContent?.replace(/\s+/g, ' ') ?? null, 'the mark does not parse').toBeNull()
  })

  it('has an <svg> root a renderer can find', () => {
    const doc = new DOMParser().parseFromString(svg, 'image/svg+xml')

    expect(doc.documentElement.nodeName).toBe('svg')
  })

  it('carries no double hyphen inside a comment', () => {
    /* The rule XML actually enforces, stated on its own so a failure names the
       cause rather than leaving a parser message to be interpreted. */
    for (const [comment] of svg.matchAll(/<!--([\s\S]*?)-->/g)) {
      const inner = comment.slice(4, -3)
      expect(inner, 'a comment contains "--", which XML forbids').not.toContain('--')
    }
  })
})
