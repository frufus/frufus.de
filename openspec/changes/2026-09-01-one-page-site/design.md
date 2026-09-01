# Design

## 1. The reading ground is a measured value, not an opaque plate

**Chosen.** The text sits directly on the water. Legibility comes from a
gradient in `--fds-canvas` that is fully opaque under the reading column and
thins toward the free space where the ink drifts. Its minimum coverage under any
text is a project token with a value produced by a measurement script, not by
judgement.

The measurement is deliberately pessimistic: the worst case is not the water, it
is the **densest ink the simulation can produce**, which in the light appearance
is `--fds-ink` — the very colour the text is drawn in. Composite that core under
the scrim at coverage α, and require 4.5:1 between the text and the result. The
script solves for the smallest α that holds in both appearances, and the token
takes that value rounded up.

**Rejected: an opaque plate** (direction A in `docs/design/Platte.dc.html`). It
is the safe answer and it measures itself: an opaque surface is just another
token pair. It was rejected because it puts the ink *behind a box* — effect and
content never share a surface, and the background becomes wallpaper. That is a
real cost paid for a guarantee we can get another way.

**Rejected: a local scrim behind the glyphs only** (direction C,
`docs/design/Tropfen.dc.html`). The weakest guarantee of the three: it protects
exactly what it covers, and every later text change is a new opportunity to
leave something uncovered.

**Rejected: measuring against the water.** It is the obvious thing to measure
and it is the wrong thing. The water is the *best* case; a floor computed
against it passes while the actual failure — text meeting a dense plume — goes
unmeasured.

## 2. The gradient's axis changes with the viewport, its floor does not

**Chosen.** On a wide viewport the gradient thins to the right, into the empty
half where the plume drifts. On a narrow one it thins downward, and the ink
breathes in the lower third (`docs/design/MainPhone.dc.html`). One
breakpoint, one rotation.

**Rejected: keeping the horizontal axis everywhere.** At 390 px there is no free
right half to thin into. The gradient would either cover the whole screen — the
effect gone — or expose the column.

**Rejected: hiding the background below a width.** A phone is where most people
will actually see this page. Removing its one distinctive element there means
designing the site for the case that matters least.

## 3. The hero step is a project token above the system's ramp

**Chosen.** The design system's largest step is `--fds-text-display` at 40 px,
which is a UI scale, not a poster scale. The page declares its own step above it
— 56 px on a wide viewport, falling back to the system's 40 px on a narrow one,
where 56 px would break the name across lines rather than give it presence.

**Rejected: redefining `--fds-text-display` to 56 px.** That is drift wearing a
theme's clothes. The system's ramp is a contract, and a consumer that changes a
value rather than adding one has silently forked it.

**Rejected: staying at 40 px everywhere.** Defensible, and it is what direction A
did. On a page whose entire content is a name and one sentence, it reads as
timid rather than as restrained.

## 4. The shader takes its colours as uniforms read from computed tokens

**Chosen.** `ink/src/simulation/shaders.ts:256-258` currently holds two literal
`vec3` values. They become uniforms. On boot and on every appearance change, the
application reads the computed values of `--fds-canvas`, `--fds-ink-subtle` and
`--fds-ink` from the document and writes them to the material.

**Rejected: leaving the colours in the shader.** The background would be the one
surface on the page that does not repaint with the appearance — dark ink,
invisible on a near-black ground — and the only place where a colour is not a
token.

**Rejected: duplicating the token values as constants in TypeScript.** Two
sources of truth that agree until the day they do not, and nothing that notices.

**Consequence to accept:** reading a computed custom property costs a style
recalculation. It happens on boot and on an appearance change — never per frame.

## 5. The simulation is ported into this repository, not extracted

**Chosen.** `src/simulation/` and `src/postprocessing/` are copied from the
`ink` project and adapted.

**Rejected: extracting a shared `@frufus/ink` package.** It would have exactly
one consumer. The `component` skill's rule applies to more than components: a
second project wanting it unchanged is what justifies the move, and there is no
second project. Extracting now buys a versioning obligation and pays for it with
nothing.

**Consequence to accept:** an improvement made here does not reach `ink`, and
the two will diverge. That is the cheaper of the two divergences — `ink` is a
sketch, this is a site.

## 6. The background is a capability that may be absent

**Chosen.** Three degradations, all of which leave a complete page:

1. **No WebGL** — the canvas is not created at all; a still image drawn from the
   same tokens remains.
2. **`prefers-reduced-motion: reduce`** — the simulation runs no frames; the
   same still image remains. Not "slower", not "fewer drops": stopped.
3. **A device that cannot afford it** — the simulation runs at a reduced grid
   resolution. `ink` runs a 1440 dye grid and a 256 physics grid, which is a
   sketch's budget on a desktop GPU, not a business card's budget on a phone.

**Rejected: an empty background as the fallback.** The page would be visibly
missing something, with no way for the visitor to know what.

**Rejected: a rasterised PNG as the fallback.** It needs two of them, one per
appearance, each large enough not to look soft — and it would be the only image
asset on a page that otherwise ships nothing but text and two subset fonts.

## 7. The imprint is a dialog, not a second page

**Chosen.** The design system's `Dialog` primitive, which is the platform
`<dialog>` element with `showModal()` — so the focus trap, the inert page,
Escape and focus restoration are the platform's job, not ours.

**Rejected: a second route.** It would introduce a router to a site with one
screen, and — because deployment is a manual FTP upload — it would need server
rewrite rules that nobody is going to configure by hand for one page.

**Rejected: an external link.** The imprint has to be reachable from the page
itself; sending it elsewhere is what it exists to prevent.

## Risks that depend on something other than our code

- **WebGL availability and cost varies per device**, and no test we write
  changes that. This is why the three degradations above are specified as
  behaviour rather than as best effort, and why the end-to-end layer asserts the
  page with the background switched off.
- **The design system moves.** It is a git dependency pinned to a commit
  (ADR-0001). A token value changing under this page requires someone to move
  the pin, which is reviewable. Nothing here defends against a token changing
  *within* a pin, because that cannot happen.
- **Placeholder content can ship.** The mail address, the LinkedIn URL and the
  imprint details are unknown at proposal time. Rather than trusting memory,
  a test fails while a placeholder is still present, so the failure arrives
  before the upload rather than after it.
