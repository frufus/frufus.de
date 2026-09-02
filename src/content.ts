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

/**
 * The details § 5 DDG requires. They are values rather than messages: an
 * address is not translated, it is transcribed.
 */
export const imprint = {
  name: 'Nico Rößel',
  street: '[redacted]',
  city: '[redacted]',
  country: 'Deutschland',
  email: 'hi@frufus.de',
} as const

/** Every value the release gate has to look at, flattened to dotted paths. */
export const placeholderCandidates: ReadonlyArray<readonly [string, string]> = [
  ...Object.entries(contact).map(([key, value]) => [`contact.${key}`, value] as const),
  ...Object.entries(imprint).map(([key, value]) => [`imprint.${key}`, value] as const),
]

/** The same answer the release gate gives, available to the running page. */
export function remainingPlaceholders(): string[] {
  return placeholderCandidates
    .filter(([, value]) => value.includes(PLACEHOLDER_MARKER))
    .map(([path]) => path)
}
