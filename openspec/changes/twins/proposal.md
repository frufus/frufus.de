## Why

The ink is a simulation, and nothing shows that better than two drops that begin as
mirror images and end as two different things.

## What Changes

- **Added:** about one drop in eight comes as twins: the same shape twice, mirrored,
  close enough to disturb each other.

**User-visible outcome:** a rare find for whoever watches for a while.

### Non-Goals

- **No twins on WebGL 2.** That tank is frozen.
- **No change to the ordinary drop.**

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ink-background`: what may fall.

## Impact

- **Code:** `src/simulation/webgpu/`, `src/background/InkBackground.vue`.
- **Cost:** two young drops at once. They fall only when at least three places are
  free, are smaller, and the next drop waits five seconds longer.
