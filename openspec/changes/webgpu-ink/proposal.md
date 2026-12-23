## Why

The ink runs on WebGL 2, where a simulation has to be disguised as drawing.
WebGPU has compute shaders, and is where the ink can be developed further.

## What Changes

- **Added:** the tank on WebGPU (`src/simulation/webgpu/`), with the same look.
- **Added:** `src/simulation/engine.ts` picks WebGPU where the browser offers it
  and WebGL 2 otherwise. If WebGPU fails or is too slow, the ink starts once more
  on WebGL 2 before the page settles for the still ground.
- **Frozen:** the WebGL 2 tank. It gets fixes, no new features.

**User-visible outcome:** none intended yet; the two look alike.

### Non-Goals

- **No new way of drawing the layers.** Adding them up is still where the time
  goes, and WebGPU alone does not change that.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ink-background`: which technique runs, and what happens when it fails.

## Impact

- **Code:** `src/simulation/webgpu/`, `src/simulation/engine.ts`,
  `src/background/InkBackground.vue`. Each technique is loaded only when used.
- **Risk — drivers.** WebGPU is young. The way back to WebGL 2 is part of the
  design, not an afterthought.
