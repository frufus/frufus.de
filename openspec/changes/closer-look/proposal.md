## Why

The ink is made of surfaces, not of pixels. Stopped, it can be looked at as closely as
one likes, and there is a lot to see that the whole picture hides.

## What Changes

- **Added:** while the ink is held by the pause, wheel, two fingers, double click or
  the keys `+` and `-` magnify it, up to eight times. Dragging moves the view; `Esc`,
  `0` or a second double click show the whole again.
- **Added:** close up, the text steps aside; the switches stay.

**User-visible outcome:** pause, then look into the ink.

### Non-Goals

- **No magnifying while the ink runs.** Time stands still for a closer look.
- **Nothing on WebGL 2.** That tank is frozen; the pause holds the ink there, no more.
- **No hint on the page.** The pointer turns into a magnifying glass; that is all.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ink-background`: held ink can be looked at closely.

## Impact

- **Code:** `src/background/lens.ts`, `src/background/InkBackground.vue`,
  `src/simulation/webgpu/`, `src/components/SitePage.vue`, `src/style.css`.
- **Builds on** `changes/pause-holds`.
- **Risk — the browser's own zoom.** `Ctrl` with the wheel stays the browser's. While
  the ink is held, two fingers magnify the ink and not the page.
