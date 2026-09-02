## Why

frufus.de is an empty scaffold. The visual direction is settled and recorded as
artboards under `docs/design/` — a reading column on the left, no opaque plate,
legibility carried by a gradient in water colour, one hairline separating air
from water, and the ink drifting into the free space beside the text.

This change builds that page. It is the whole product, not a first slice of it:
after it, the site is finished until its scope is deliberately reconsidered.

The hard part is not the layout. It is that a **contrast floor over a moving
background is not something the design system can assert for us.** Its suite
measures token against token; a simulation is neither.

The page answers that deliberately rather than defensively: the content layer
blends with the background, so the ink passes through the letterforms, and the
transient collapse this produces where the backdrop reaches mid grey — measured
at 1.01:1 — is accepted **because the backdrop moves**. The whole weight of that
decision rests on the word *moves*, which is why the states where it does not
move are specified separately and owe real numbers. See `design.md`.

## What Changes

- **New:** the page itself — a name, one sentence, three links and the two
  switches (appearance, language). One screen, no routing.
- **New:** `src/simulation/` and `src/postprocessing/`, ported from the `ink`
  project, with the shader's two hardcoded `vec3` replaced by uniforms fed from
  computed `--fds-*` values.
- **New:** two project-level tokens that the design system does not have and
  this project may add: the display step above 40 px, and the reading ground's
  minimum coverage. Both are values, both are measured, neither redefines an
  `--fds-*` name.
- **New:** German and English message catalogues, and the switch between them.
- **New:** an appearance switch that writes `data-theme` on the document, which
  repaints the primitives and the simulation alike.
- **Changed:** `vite.config.ts` — a relative base, so the built directory works
  wherever it is uploaded.

**User-visible outcome:** a visitor arriving at frufus.de reads who this is and
can reach GitHub, mail or LinkedIn within five seconds — in their language,
in their appearance, on a phone or a desktop, with or without WebGL, and
without the background ever making the text hard to read.

### Non-Goals

- **No project list, no blog, no about section.** The scope is one screen with
  one sentence. Anything that needs a second screen is a different product and
  a different change.
- **No pointer interaction with the fluid.** Dragging the water and spawning a
  drop under the cursor was direction C, and it was not chosen. The idea is
  recorded in the artboards and can arrive later without disturbing anything
  this change builds — but it is not built here, because it has no answer on
  touch and would need its own change to get one.
- **No imprint.** The page is treated as rein privat: employed author, nothing
  offered, no advertising. One was built and then removed; the reasoning and the
  trigger that would bring it back are in `docs/adr/0002-no-imprint.md`.
- **No analytics, no consent banner, no embeds.** Nothing is fetched from a
  third party, so there is nothing to consent to. This is a property of the
  build, asserted by a test, not a promise in a privacy policy.
- **No CI or deploy automation.** Deployment is a manual FTP upload of the built
  directory. Automating it is a decision about credentials and infrastructure
  that this change does not need to make.
- **No extraction of the simulation into a shared package.** It has exactly one
  consumer. See `design.md`.
- **No SEO, Open Graph or social card work.** Worth doing, cheap to add later,
  and it would dilute a change whose risk is concentrated somewhere else.

## Capabilities

### New Capabilities

- `page`: what the page shows, in what order, and the guarantee that no text
  ever sits on a ground whose contrast has not been measured.
- `ink-background`: the simulation — where its colours come from, and how it
  degrades when WebGL is missing, when motion is unwelcome, or when the device
  cannot afford it.
- `appearance`: light and dark as equal ranks, how one is chosen, and the fact
  that the choice reaches the background too.
- `language`: German and English as equal ranks, how one is chosen, and the
  absence of any hardcoded user-facing string.
- `build-output`: what `npm run build` produces, and what has to be true of it
  for a manual upload to work.

### Modified Capabilities

None. This is the project's first change.

## Impact

- **New files:** `src/simulation/`, `src/postprocessing/`,
  `src/components/`, `src/locales/`, and their tests.
- **Dependencies:** none added — `three`, `vue-i18n` and the design system are
  already installed by the scaffold.
- **Consumers:** none. This project is a leaf.
- **Risk — WebGL.** The simulation is the one part that depends on the visitor's
  hardware rather than on our code. It is treated as a capability that may be
  absent, never as one that will be present. See `design.md`.
- **Risk — the design system is a moving git dependency.** Pinned to a commit by
  ADR-0001, so it moves only when someone moves it. A token value changing under
  this page is therefore a reviewable event, not a surprise.
- **Risk — placeholders ship if nobody replaces them.** The mail address and the
  profile URLs are represented by explicit placeholders until they are known.
  The release gate fails while any of them is still in place, so the site cannot
  be released in that state.
