## Why

The background was a two-dimensional fluid sketch: dye pushed over a flat grid
and pushed through a hard tone curve. It moved like a liquid but did not look
like ink. A drop stayed a black mass and then faded as a whole; the thin,
folded veils that make ink in water worth watching never appeared.

## What Changes

- **Changed:** the ink is a simulation of the real thing. Water is an
  incompressible flow in three dimensions; ink is a heavier liquid in it, whose
  layers the flow stretches and folds. A drop falls, opens, rolls up and thins
  out into veils because of that, not because an animation says so.
- **Changed:** no two drops arrive alike — one body or several, long, round or
  flat, upright or slanting.
- **Changed:** the level of detail is chosen by timing the device instead of
  guessing from the screen size, and the drawing effort follows the load while
  the page is open, in both directions, without ever restarting the water.
- **Removed:** three.js. The simulation speaks to WebGL 2 directly.

**User-visible outcome:** the drops look and move like ink in water, smoothly on
a desktop and on a phone.

### Non-Goals

- **No change to where and when drops fall.** Still every nine to sixteen
  seconds, still anywhere from 4% to 80% of the width, still through the text.
- **No change to the still ground.** It keeps its drawn plume and its measured
  ceiling (`changes/review-polish`).
- **No WebGL 1 fallback.** A browser without WebGL 2 or float render targets gets
  the still ground, which is a complete page.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ink-background`: what the ink does in the water, and how its cost adapts.

## Impact

- **Code:** `src/simulation/tank.ts` (new), `src/simulation/shaders.ts`,
  `src/background/InkBackground.vue`, `src/background/budget.ts`,
  `src/background/inkColours.ts`, `src/background/capability.ts`;
  `src/simulation/FluidSimulation.ts` is gone.
- **Dependencies:** `three` and `@types/three` removed.
- **Builds on** `changes/review-polish`, whose motion switch and still ground it
  uses unchanged.
- **Risk — the graphics card.** Nearly all of the time goes into adding up the
  layers of drops that have spread wide. Measured figures are in `design.md`.
