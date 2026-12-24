## Why

Pressing pause took the ink away and showed a picture of other ink. Whoever pauses
usually does so because of what is there at that moment.

## What Changes

- **Changed:** the switch stops time. The ink stays where it is, is drawn once more as
  finely as the device can, and goes on from there when the switch is pressed again.
- **Not changed:** the still ground for reduced motion, for a pause remembered from an
  earlier visit, and where the ink cannot run.

**User-visible outcome:** pause means pause.

### Non-Goals

- **No contrast floor for ink held by the reader.** See `design.md`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ink-background`: what a pause does.
- `page`: when the content blends.

## Impact

- **Code:** `src/background/InkBackground.vue`, `src/background/budget.ts`,
  `src/motion/useMotion.ts`.
- **Cost:** the graphics memory stays in use while paused; nothing is computed.
