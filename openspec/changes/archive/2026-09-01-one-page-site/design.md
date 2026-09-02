# Design

## 1. The ink passes through the text, and the text is not protected from it

**Chosen.** There is no reading ground. The content layer renders with
`mix-blend-mode: difference` over the simulation, from a white source, so every
glyph paints as `1 − backdrop`. Over light water the text is dark; over a dark
plume it turns light; the plume is visibly *inside* the letterforms rather than
behind them.

Two consequences fall out of this rather than being designed:

- **One source value serves both appearances.** The inversion performs the
  appearance switch for the text itself, so the content layer is byte-identical
  in light and dark. Only the water and the ink change.
- **Hierarchy comes from source lightness, not from the ink ramp.** Under
  difference every white is equally loud, and the design system's ink ramp means
  nothing — it is built for colour *on* a surface, not colour *against* one. The
  page therefore declares its own short ramp of source values: the name at 1.0,
  the sentence at 0.8, the mono labels at 0.66, the hairlines at 0.28.

**The cost, measured and accepted.** Where the backdrop passes through mid grey,
the rendered glyph lands on mid grey too and contrast reaches **1.01:1** — the
text disappears. This was measured across the ink's whole dilution range in both
appearances, not estimated. It is accepted because the backdrop moves: the
collapse is a state a glyph passes through, not one it rests in. That
justification is the whole of the argument, which is why the next decision
follows from it rather than contradicting it.

**Rejected: a measured reading ground** (`docs/design/Main.dc.html`). Measurement
killed it. The worst case beneath a glyph is not the water but the densest ink,
which in the light appearance is `--fds-ink` — the colour the text is drawn in,
so 1:1 before any ground. Clearing the floors needs **93 %** coverage, driven by
the focus ring in the dark appearance: as the ground fades in, the backdrop
travels through the ring's own lightness, where its contrast collapses. A ground
at 93 % is an opaque plate without an edge.

**Rejected: masking the ink out of the reading column**
(`docs/design/Maske.dc.html`). Technically the cleanest — it makes the backdrop
*known* rather than bounded, turns the guarantee geometric, and keeps the ink at
full strength right up to the text edge. Rejected on how it looks: a rectangular
hole in the ink reads as a hole, and the point was for the ink and the text to
occupy the same space rather than to negotiate over it.

**Rejected: `backdrop-filter: brightness()` as a luminance clamp.** Roughly twice
as much surviving ink structure as the flat ground — 12.3 of 100 against 6.5 in
the light appearance, 9.3 against 6.3 in the dark — so a real improvement over
what it replaces. Still a veil, and still subject to the same structural fact:
any operator that must work against an *unknown* backdrop has to flatten that
backdrop's range almost completely.

**Rejected: measuring against the water.** The water is the *best* case. A floor
computed against it passes while the actual failure — a glyph meeting a dense
plume — goes unmeasured. This is recorded because it is the mistake the
measurement script exists to prevent, and the one most likely to be reintroduced
by someone simplifying it.

## 1b. Where the background stops, the blend stops

**Chosen.** Without WebGL, and under `prefers-reduced-motion: reduce`, the
content layer does not blend. It renders in the ordinary `--fds-*` ink tokens on
the water, where the contrast floors hold as measured values.

This is decision 1's own argument carried to its end rather than an exception to
it. The blend's cost is accepted *because the backdrop moves*; in these two
states the backdrop is a still image, so a glyph that lands on mid grey stays
there for as long as the page is open. The same reasoning that permits the blend
forbids it here.

**Rejected: blending against the still image too.** It would be the consistent
choice visually and the only one that can strand a reader permanently on a
1.01:1 glyph — with no motion to carry them out of it, and no control to change
it.

**Rejected: choosing the still image so no mid grey occurs in it.** Tempting,
because the still image is ours to draw. But it makes legibility depend on an
asset staying carefully shaped forever, which is exactly the kind of promise
that survives until the first time someone redraws it.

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

## 7. There is no imprint

**Chosen.** The page carries none. It was built first — on the design system's
`Dialog`, so the focus trap, the inert page, Escape and focus restoration were
the platform's job — and then removed once the site's owner confirmed the page
is private rather than professional: employed, nothing offered, no advertising.
The reasoning, the trigger that would bring it back, and the fact that this is a
legal posture rather than legal advice are recorded in
`docs/adr/0002-no-imprint.md`, because it governs future content and therefore
outlives this change.

*Rejected: publishing it anyway as the cautious default.* Caution is not free
here — § 5 DDG wants a ladungsfähige Anschrift, so the price is a permanently
published home address.

*Rejected: a second route for it.* Moot now, and it was already the weaker
option: it would have introduced a router to a one-screen site and needed server
rewrite rules that nobody configures by hand for a manual FTP upload.


## Risks that depend on something other than our code

- **WebGL availability and cost varies per device**, and no test we write
  changes that. This is why the three degradations above are specified as
  behaviour rather than as best effort, and why the end-to-end layer asserts the
  page with the background switched off.
- **The design system moves.** It is a git dependency pinned to a commit
  (ADR-0001). A token value changing under this page requires someone to move
  the pin, which is reviewable. Nothing here defends against a token changing
  *within* a pin, because that cannot happen.
- **Placeholder content can ship.** The mail address and the profile URLs were
  unknown at proposal time. Rather than trusting memory, the release gate fails
  while a placeholder is still present, so the failure arrives before the upload
  rather than after it.
