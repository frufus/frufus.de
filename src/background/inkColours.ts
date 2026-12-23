import { oklchToSrgb, parseOklch } from '@/colour.mjs'

import type { TankColours } from '@/simulation/tank'

/*
 * A custom property's computed value is the token text as it was written, not a
 * resolved colour — so what comes back here is the `oklch(...)` string, and the
 * same parser the measurement tool uses turns it into numbers. One
 * implementation, in src/colour.mjs, used by the page and by the tools.
 *
 * Gamma-encoded, because that is what the last pass writes to the screen: the
 * water in the picture has to be the water around it.
 */
export function readInkColours(element: Element): TankColours | null {
  const styles = getComputedStyle(element)
  const token = (name: string) =>
    oklchToSrgb(parseOklch(styles.getPropertyValue(name).trim()))

  try {
    return {
      water: token('--fds-canvas'),
      thin: token('--fds-ink-subtle'),
      core: token('--fds-ink'),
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
