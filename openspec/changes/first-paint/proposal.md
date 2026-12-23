## Why

The built page was an empty element until its script had run. Without the script —
blocked, failed, or never fetched — a site that consists of a name and three links
showed neither. And a visitor whose browser asks for English before German got German.

## What Changes

- **Added:** the build writes the page itself into `index.html`, in both languages.
  The app replaces it once it runs.
- **Added:** `check:release` fails when that is missing.
- **Changed:** the browser's list of languages is followed in its order.

**User-visible outcome:** name, sentence and links are there at once, and without
JavaScript at all; the first language is the one the visitor prefers.

### Non-Goals

- **No hydration.** The page is small; replacing it is simpler than matching it.
- **No switches without the script.** They would switch nothing, so they are hidden.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `page`: complete without its script.
- `language`: the order of the preferences counts.

## Impact

- **Code:** `src/prerender.ts`, `tools/prerender.mjs`, `tools/check-build.mjs`,
  `src/i18n/resolveLanguage.ts`, `npm run build`.
- **Risk — a decision made twice.** The language has to be chosen before the first
  paint, so a small inline script repeats `resolveLanguage()`. A unit test runs both
  on the same cases.
