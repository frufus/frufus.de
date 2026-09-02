## Why

The site ships the Vite logo. It arrived with the scaffold, nobody chose it, and
it is the one thing a visitor sees before the page has painted — in the tab, in
a bookmark, in a history list.

## What Changes

- **Changed:** `public/favicon.svg` becomes the site's own mark: the drop
  crossing the waterline, inverting as it does. Above the line the ink is dark
  on water; below it the water is light on ink.
- **New:** a test that the mark's colours are still the design system's, because
  a favicon is fetched on its own — with no stylesheet, so no custom property
  resolves and the values have to be transcribed. Transcribed values drift
  silently; this is what notices.

**User-visible outcome:** the tab shows the site rather than its build tool.

### Non-Goals

- **No raster fallback, no `apple-touch-icon`, no web manifest.** They matter
  for a site people install or pin. This is a card someone visits once, and
  every one of them is another file to keep in step with the mark.
- **No wordmark.** An "f" at 16 pixels is a smudge; see `design.md`.

## Capabilities

### Modified Capabilities

- `page`: gains the requirement that the site carries a mark of its own, drawn
  from the same tokens as everything else.

## Impact

- **New files:** `tests/unit/favicon.test.ts`.
- **Dependencies:** none.
- **Risk — the mark's colours are a copy.** Every other colour on this site
  resolves through a token at runtime. A favicon cannot: it is a separate
  document with no stylesheet. The copy is therefore checked against the
  package's shipped values rather than trusted, which is the same posture the
  measurement tool takes.
