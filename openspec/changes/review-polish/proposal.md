## Why

A design review of the built site (screenshots of the running build in both
appearances, at 390, 768 and 1440 pixels, and as a time series up to a minute)
found that the page breaks two of its own non-negotiables and loses the five
seconds it exists for:

- Without WebGL and under reduced motion the still ground is an empty surface.
  `StillGround.vue` renders an element no rule styles, and the measured ceiling
  `--site-still-ink-max` is declared and never used.
- The drops land anywhere from 4% to 80% of the width, so on a wide screen the
  ink most often falls onto the reading column and stays there as a dense mass
  over the sentence and the links, while the free space the artboards give it
  stays empty. `config.yaml` accepts 1.01:1 only because the collapse is a
  state a glyph passes through; the screenshots show it resting.
- In the first five seconds there is one drop, cut off at the top edge. The
  next arrives nine to sixteen seconds later.
- The focus ring sits inside the difference-blended layer and renders coral in
  the light appearance — not the design system's colour, and below 3:1.
- The ink renders as a near-solid silhouette; the veil the vocabulary promises
  barely shows.
- The mail address is readable nowhere, and the mail link opens a new tab.
- There is no way to stop the motion on the page itself (WCAG 2.2.2); only the
  system's reduced-motion setting does it.
- Smaller findings: the drops enter at the top edge although the page draws a
  waterline; the language switch's "DE" starts 8 px right of the column edge;
  blended text turns warm on dark water and leaves a brown fringe where a
  glyph meets ink.

## What Changes

- **Changed:** the still ground becomes a picture of ink — a plume drawn from
  `--fds-ink` and `--fds-ink-subtle`, in the free space beside the reading
  column on wide screens and below the links on a phone, held at
  `--site-still-ink-max`.
- **Changed:** from 48rem up, drops enter to the right of the reading column
  and lean toward it, so the plumes brush the text rather than bury it. The
  edge is measured from the column itself and followed on resize. Phones are
  unchanged.
- **Changed:** the second drop follows the first after two to three seconds;
  the interval after that is the one the sketch uses.
- **Changed:** while the text blends, the focus indicator is drawn by an
  element outside the blended layer, in `--fds-focus`, at the focused
  control's bounds. In the still state the native outline stays.
- **Not changed, after trying:** the display shader. A lowered optical depth
  was built and compared at equal simulation time; the "silhouette" was mostly
  the review's screenshots catching the first four seconds of simulation under a
  software renderer (design §5).
- **Changed:** each link row names its destination in the code step
  (`github.com/frufus`, `hi@frufus.de`, `linkedin.com/in/nicoroessel`), derived
  from `src/content.ts`. The mail link no longer opens a new tab.
- **Added:** a motion switch after the language and appearance switches. It
  pauses and starts the simulation, remembers the choice under `frufus.motion`,
  follows `prefers-reduced-motion` until pressed, and is not offered without
  WebGL.
- **Changed:** a drop's head enters at the waterline, measured from the page;
  only the thread comes from the top edge.
- **Changed:** the switch row starts on the column edge.
- **Changed:** the blend sources carry a slight counter-tint, so blended text is
  neutral on water in both appearances.

**User-visible outcome:** the ink is in view within the first seconds, mostly
beside the text rather than on it; the page without motion still shows ink; the
focus ring is the system's colour; the mail address can be read and copied;
the motion can be paused from the page.

### Non-Goals

- **No change to the display shader** (see What Changes).
- **No freeze-frame pause.** Pausing returns to the still ground rather than
  holding the last frame, whose contrast nobody measured (design §7).
- **No change to the reading concept.** The contradiction between the reading
  ground gradient (`Main.dc.html`, the `Product` paragraph of `config.yaml`)
  and the unprotected blend (the non-negotiable, `Blend.dc.html`) is not
  resolved here. The build keeps the blend.
- **No change on phones' drop placement.** The column spans the whole width; a
  drop that crosses the text is the concept there.
- **No pre-roll of the simulation.** Stepping seconds of simulation before the
  first frame would move the cost to the moment the page is weakest on slow
  devices.
- **No change to the eyebrow.** The review mentioned it; it is not a finding.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ink-background`: the still ground is a picture of ink rather than any
  ground; drops land beside the reading column on wide screens; the second
  drop follows within the decision window; the visitor can stop and start the
  motion, which reduced motion now defers to; the reading order includes the
  third switch; drops enter at the waterline.
- `page`: the focus ring keeps the design system's colour while the text
  blends; each link row names its destination; the mail link opens in place;
  blended text is neutral on water.

## Impact

- **Code:** `src/background/StillGround.vue`, `src/background/InkBackground.vue`,
  `src/components/SitePage.vue`, `src/style.css`, `src/App.vue`,
  `src/content.ts`, `src/i18n/de.ts`, `src/i18n/en.ts`; new
  `src/background/dropPlacement.ts`, `src/background/capability.ts`,
  `src/components/FocusRing.vue`, `src/components/MotionSwitch.vue`,
  `src/focusRing.ts`, `src/motion/`.
- **Tests:** new unit tests for drop placement and entry height, destinations,
  the focus ring's geometry, motion resolution and blend tone; e2e assertions
  for a still ground that is not blank water, the focus ring's colour while
  blending, the motion switch (including unavailable storage and no WebGL),
  accessibility with motion paused, one-line link rows at 390 px and the switch
  row's alignment.
- **Dependencies:** none.
- **Risk — the focus indicator is now drawn by script while blending.** If the
  ring component fails while the text blends, there is no focus indicator,
  because the control's own outline is put away for that state. Both hang off
  the same `backgroundRunning` flag, and the e2e test asserts the ring renders.
- **Risk — the motion switch overrides the system setting** once pressed. That
  is the intent (design §7), and it only ever happens by the visitor's hand.
