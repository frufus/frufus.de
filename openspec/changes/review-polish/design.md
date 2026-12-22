# Design

Every decision below was checked against the built site in a browser, not only
in a test. Images and measurements are named where they settle a question.

One method note first, because it changed one of the review's findings: the
simulation clock advances by at most 0.033 s per frame. Under a software
renderer (SwiftShader, the only GPU a headless check here has) the page runs at
two to eight frames per second, so a screenshot taken fifteen seconds after load
shows about four seconds of simulation. Every comparison for this change is
therefore sampled by frame count (`t / 0.033` frames), with `Math.random`
seeded so before and after see the same sequence of draws.

## 1. The still ground is a picture of ink

**Chosen.** `StillGround.vue` draws the plume of the `Main.dc.html` artboard as
SVG — veil ellipses in `--fds-ink-subtle` under a haze filter, a core and a
thread in `--fds-ink` under a finer one — without the artboard's animation. On
wide screens it occupies the free space right of the column (`inset-inline-start:
34rem`), on a phone the lower 55 % of the screen, below the links. The whole
element is held at `opacity: var(--site-still-ink-max)`, so the ceiling the
measurement tool computed is applied to the densest point by construction.

**Rejected: holding each shape at the ceiling separately.** Overlapping shapes
would then add up past it. Applying the ceiling to the composited picture is the
only form in which the measured number is the number on screen.

**Rejected: a raster image.** It would carry its colours baked in and need one
file per appearance; the SVG takes `--fds-ink` and `--fds-ink-subtle` through
`stop-color` and repaints with the appearance like everything else.

**Two traps, both fixed and both commented in place.** The displaced haze is
clipped at the SVG viewport unless the SVG has `overflow: visible` and the
filter regions are generous — the result was straight cut edges. And an
absolutely positioned SVG takes its width from its `viewBox` rather than from
`right: 0`, so the wide-screen rule sets the width explicitly.

## 2. The drops fall as they always did

**Chosen (Nico, 22.12.2026).** Where, when and how a drop falls is the sketch's
own behaviour, unchanged from before this change: the whole drop enters at the
top edge, anywhere from 4% to 80% of the width, every nine to sixteen seconds,
and passes through the name, the sentence and the links on its way.

**Rejected after building it: placing the drops.** Two rounds moved the head
beside the column and below the waterline, brought the second drop forward, and
drew a strand from the top edge to the head, every third one through the name.
The strand rendered as a row of dots and the drop fell apart into two events.
Judged on the running page, the result was worse than what it replaced, and the
placement code is gone.

**The cost, named.** Ink can come to rest on the sentence and the links, and in
the first seconds the drop is cut by the top edge. Both were findings of the
review; both are accepted. The motion switch (§7) is the way out for a reader
the ink disturbs.

## 4. The focus ring is drawn outside the blend

**Chosen.** While the content layer blends, `FocusRing.vue` places an element
with the design system's own outline (`--fds-focus`, its width and offset) at
the focused control's box, as a sibling of the content layer rather than inside
it, and the control's own outline is put away for as long as that lasts. It
follows focus, resize and the control's size, appears only for
`:focus-visible`, and goes away the moment the background stops — at which point
the control's own outline, unblended, is correct again.

**Rejected: a pre-inverted focus colour.** Choosing a source whose difference
against the water comes out as `--fds-focus` would work for one water colour.
The content layer's values do not change with the appearance (the blend
requirement says so), so one source would have to invert into the right focus
colour on two waters at once; it cannot. It would also redeclare a design
system value, which this project does not do.

**Rejected: `mix-blend-mode: normal` on the focused control.** A child cannot
leave its parent's blend group; the control would still composite with the
blended layer as a whole.

## 5. The display shader is deliberately left as it is

The review read the ink as a near-solid silhouette. With the clock sampled
correctly (see the method note) the ink shows halftones and veil by about
fifteen seconds of simulation; the silhouette was mostly the review's screenshots
catching the first four. A lowered optical depth (`d * 4.0`, ramp
`smoothstep(0.1, 0.95)`) was built and compared at equal simulation time: the
head in the first seconds stays black either way, and later the plume looks
washed out. The shader's own comment says the hard tone curve is deliberate.
Reverted; no shader change ships.

## 6. Each link names its destination; mail opens in place

**Chosen.** `destinationOf()` in `content.ts` derives the visible text from the
link itself — the address for `mailto:`, the host and path without scheme or
`www.` otherwise — so the text cannot disagree with where the link goes. It is
set in the code step, in the label colour, on the label's baseline, always
shown, and truncates with an ellipsis rather than wrapping. The mail link loses
`target="_blank"`: a mail program is not a tab.

**Rejected: the destination only on hover**, as in the `Main.dc.html` hover row.
A phone has no hover, and the phone is where an unknown destination costs most.

**Rejected: a separate destination string in the catalogues.** It would be a
second place that has to agree with `content.ts` — and could stop agreeing.

## 7. The motion switch

**Chosen.** A third switch, after language and appearance, drawn and sized like
the appearance switch (pause bars or a play triangle, 16 px, inside the 44 px
target), focused by the same ring. Its name says what pressing it does, from the
catalogue. The state lives in `src/motion/` in the same shape as the
appearance: `resolveMotion(stored, prefersReduced, chosenThisVisit)` is pure.
A choice pressed during this visit wins; then a stored `off`; then the system.
Anything else stored — including an `on` an earlier version wrote — counts as no
choice, and storage that throws counts as empty.

Two differences from the appearance, both on purpose:

- **Nothing is written until the switch is pressed.** The appearance writes its
  resolved value on load; doing that here would turn the system's
  reduced-motion answer into a stored choice, and the system could no longer
  change its mind during or after the visit.
- **A pause is stored, a start is not** (decided by Nico, second polish round).
  `off` is written and holds on every later visit. Pressing play under
  `reduce` starts the ink for this visit only; it writes nothing, and on a
  system that allows motion it removes a stored `off`. A stored `on` would
  outlive the reason the system setting was switched on and override it on a
  later day without anyone deciding that again. (The first version stored `on`
  and let it win over `reduce`.)
- **The visit's choice is held in memory, not only in storage.** With storage
  blocked, or a value in it that we did not write, a change of the system
  setting during the visit used to overrule what the reader had just pressed:
  the listener asked storage whether there was a choice, got none, and followed
  the system. It now asks the in-memory choice first.

Pausing tears the simulation down — the same path context loss and the frame
budget use — so no further frame is requested, the canvas and its context go,
the still ground is what remains, and `backgroundRunning` flips the content
layer to unblended in the same tick. Playing starts from empty water, like a
first visit.

**When the background gives up, the switch goes.** Context loss, a context
that cannot be made, and a frame budget exhausted at the lowest level all end
in `giveUp()`, which tears down like a pause and sets `backgroundLost`. The
switch is then withdrawn rather than left showing "pause" over a still page.
Offering "start again" instead was rejected: on a device that just ran out of
budget it would start, stutter for 90 frames and give up again, a loop a
reader can trigger but not escape. A pause is not a loss and keeps the switch.

**Without WebGL the switch is not rendered.** There is nothing to pause; a
switch that changes nothing is a promise the page cannot keep, and a disabled
one asks the reader why. The probe is the same one the background uses, moved
to `capability.ts` so both ask the same question.

**Rejected: freezing the last frame instead of tearing down.** Cheaper to
resume, but a frozen plume is exactly the "bad spot made permanent" the still
state exists to prevent: the text would have to stop blending over an arbitrary
picture whose contrast nobody measured.

## 9. The switch row starts on the column edge

The language switch's own padding put the "D" at 72 px while everything else
starts at 64 px. The first switch in the row is pulled back by the same
`--fds-space-2`; its target keeps its full size (asserted ≥ 44 px in e2e).

## 10. Blend sources carry a counter-tint

Difference blending turns the water's blue into its complement. Measured as red
minus blue in sRGB, a grey source gave text that was cool on light water
(−0.022) and warm on dark water (+0.029) — the brown fringe the review saw on the
"l" where a glyph met ink. A small chroma at the ramp's hue (214) on each source
pulls both toward neutral: every source now lands within 0.010 of neutral on
both waters, and the fringe on dark ink drops from 0.031 to 0.003. Contrast on
water barely moves (name in dark 18.75 → 18.51:1; sentence in light 10.48 →
10.51:1).

**The compromise, named.** One source serves both appearances (the blend
requirement), so the two cannot be tuned separately: the light appearance gives
up its slight coolness to cure the dark one's warmth. Neutral in both was chosen
over cool in light and warm in dark. `tests/unit/blend-tone.test.ts` holds the
line at 0.012.

## 11. Second polish round (19.12.2026)

**Still ceiling per appearance.** Light 10 %, dark 7 %, each its own measured
ceiling. The dark one stays where it is: above 7 % the sentence's grey falls
below 4.5:1 on the ink, and the still state owes that floor.

**Legibility is the blend's alone.** `config.yaml` no longer describes a
reading-ground gradient; the term now names only the measurement of the still
ceiling. The gradient under the column in `docs/design/Main.dc.html` is
superseded by this change and deliberately left in the artboard as a record.

**Mail row without an arrow.** The arrow says "leaves the site"; mail opens the
mail program in place.

## Risks

- **Third-party behaviour: SwiftShader timing.** Every visual comparison here
  ran on a software renderer at a few frames per second. Frame-count sampling
  corrects the simulation time, but nothing here measured a real GPU's frame
  rate.
- **The focus ring is script while blending.** If `FocusRing.vue` fails, the
  control's own outline is hidden while the text blends. The ring renders
  whenever `backgroundRunning` is true; both are set by the same code path.
- **Storage.** A browser that refuses `localStorage` gets a working switch that
  forgets; the system setting decides again on the next visit. Writing the e2e
  scenario for this found a bug older than this change: reading the
  `localStorage` property itself throws in a browser that blocks site data, and
  the stores' default parameters read it outside their `try`, so the page never
  mounted. All three stores now go through `localStore()` in `src/storage.ts`.
