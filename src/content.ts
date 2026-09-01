/*
 * Values that are the same in every language, and are not yet known.
 *
 * A placeholder here is not a reminder — `npm run check:release` fails while one
 * is present, so a build carrying one cannot be uploaded by accident. Replace
 * the whole value, marker included.
 *
 * The markers are written out literally rather than composed from a constant,
 * because a marker that cannot be found with grep is not a marker.
 */

export const PLACEHOLDER_MARKER = 'TODO'

export const contact = {
  github: '[TODO: GitHub profile URL]',
  email: '[TODO: e-mail address]',
  linkedin: '[TODO: LinkedIn profile URL]',
} as const

/**
 * The details a German imprint has to carry. They are values rather than
 * messages: an address is not translated, it is transcribed.
 */
export const imprint = {
  name: '[TODO: full name as it must appear]',
  street: '[redacted]',
  city: '[redacted]',
  country: '[TODO: country]',
  email: '[TODO: e-mail address]',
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
