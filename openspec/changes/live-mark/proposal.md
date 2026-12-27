## Why

The site's owner does not like the `f` in the browser tab. It is a tidy letter on a page
whose whole point is ink that behaves. After three rounds of proposals he chose a drop
with a face that does in 16 by 16 pixels what the ink does on the page.

## What Changes

- **Changed:** the mark is a drop of ink with two eyes instead of an `f` crossing the
  waterline.
- **Added:** while the ink may move, the mark moves too. The drop falls into the tab,
  opens its eyes, looks around, dissolves, and the next one falls.
- **Added:** the mark notices when the visitor leaves the tab. The drop dissolves and
  its veils drift until they return.

**User-visible outcome:** something small happens in the tab, and it is a different thing
when nobody is looking.

### Non-Goals

- **No change to the page.** Its ink, text and switches stay as they are.
- **No home screen icon.** There was none before.
- **No switch of its own.** The one that pauses the ink stops the mark as well.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `page`: what the mark shows, and when it may move.

## Impact

- **New files:** `src/mark/drop.ts` (the picture, pure), `src/mark/liveMark.ts` (puts it
  into the tab), `tests/unit/live-mark.test.ts`, `tests/e2e/mark.spec.ts`.
- **Changed:** `public/favicon.svg`, `src/main.ts`, `tests/unit/favicon.test.ts`.
- **Dependencies:** none.
- **Obsolete:** the requirements on the letter, its weight and the waterline in the mark.
