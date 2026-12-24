/*
 * Values that are the same in every language.
 *
 * `npm run check:release` fails while any of them still carries a placeholder
 * marker, so a build with one in it cannot be uploaded by accident. Markers are
 * written out literally rather than composed from a constant, because a marker
 * that cannot be found with grep is not a marker — which also means this
 * comment must describe the shape without spelling it, or the check trips over
 * its own documentation.
 */

export const PLACEHOLDER_MARKER = 'TODO'

export const contact = {
  github: 'https://github.com/frufus',
  email: 'hi@frufus.de',
  linkedin: 'https://www.linkedin.com/in/nicoroessel',
} as const

/** Where the page itself can be read. */
export const source = 'https://github.com/frufus/frufus.de'

/** Every value the release gate has to look at, flattened to dotted paths. */
export const placeholderCandidates: ReadonlyArray<readonly [string, string]> = Object.entries(
  contact,
).map(([key, value]) => [`contact.${key}`, value] as const)

/** The same answer the release gate gives, available to the running page. */
export function remainingPlaceholders(): string[] {
  return placeholderCandidates
    .filter(([, value]) => value.includes(PLACEHOLDER_MARKER))
    .map(([path]) => path)
}

/**
 * Where a link goes, as a visitor would write it down: no scheme, no `www.`,
 * no trailing slash, and a mail link as its bare address.
 *
 * Derived from the link rather than written beside it, so the text a visitor
 * reads and the place the link actually goes cannot disagree.
 */
export function destinationOf(href: string): string {
  if (href.startsWith('mailto:')) return href.slice('mailto:'.length)
  return href.replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/+$/, '')
}
