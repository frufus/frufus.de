import { oklchToLinearSrgb, parseOklch } from '@/colour.mjs'

/** The two colours the display shader mixes between, in linear sRGB. */
export interface InkColours {
  thin: number[]
  core: number[]
}

/*
 * A custom property's computed value is the token text as it was written, not a
 * resolved colour — so what comes back here is the `oklch(...)` string, and the
 * same parser the measurement tool uses turns it into numbers. One
 * implementation, in src/colour.mjs, used by the page and by the tools.
 */
export function readInkColours(element: Element): InkColours | null {
  const styles = getComputedStyle(element)
  const token = (name: string) => styles.getPropertyValue(name).trim()

  try {
    return {
      thin: oklchToLinearSrgb(parseOklch(token('--fds-ink-subtle'))),
      core: oklchToLinearSrgb(parseOklch(token('--fds-ink'))),
    }
  } catch {
    /*
     * The tokens are missing or in a form we do not understand — which means
     * the stylesheet did not load, or the design system changed its notation.
     * Returning null keeps the background off rather than inventing a colour;
     * the still ground is a correct page, a guessed ink is not.
     */
    return null
  }
}
