## Why

The rows are the page's only job, and they did little to show it: three destinations
at three different edges, a barely visible answer to the pointer, and a link that ink
could make unreadable at the very moment someone aims at it. The sentence did not say
that the ink is the owner's own work.

## What Changes

- **Changed:** the sentence ends in "zum Beispiel das hier." / "This, for example."
- **Changed:** the destinations share one edge.
- **Added:** a row that is pointed at or focused lets a little ink rise from its line,
  sets its destination in full ink and moves its arrow.
- **Added:** the ink makes way for that row. Clear water streams in along it, in the
  simulation, and parts the ink.
- **Added:** browser bars in the colour of the water, selected text in ink.

**User-visible outcome:** the links are easier to read, answer when met, and stay
readable while ink passes.

### Non-Goals

- **No clearing for the sentence or the name.** Ink runs through them on purpose.
- **No parting on WebGL 2.** That tank is frozen; the ink stays where it is.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `page`: how the link rows look and answer.
- `ink-background`: the ink can be asked to make way.

## Impact

- **Code:** `src/style.css`, `src/background/parting.ts`, `src/simulation/webgpu/`,
  `src/simulation/engine.ts`, `src/appearance/useAppearance.ts`, `index.html`.
- **Risk — the visitor changes the drop.** Meeting a link stretches the ink for good.
  That is what water does, and it is the only thing on the page that lets one touch it.
