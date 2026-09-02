## 1. The floors the page still owes, before anything stands on them

The blended state owes no floor by decision (`design.md` §1). The still state
owes both of them, and this group is what makes that checkable.

- [x] 1.1 Write `tools/colour.mjs` and `tools/measure-reading-ground.mjs`: OKLCh
      to sRGB, compositing in gamma-encoded sRGB, WCAG luminance from linear,
      and a solver over the ink's dilution range. Token values are read from the
      installed design system rather than copied.
      **Verified by:** `node tools/measure-reading-ground.mjs` prints a figure
      per appearance and exits non-zero when no answer exists.
      *Result that changed the design: 93 % coverage would have been required,
      driven by the focus ring in the dark appearance.*
- [x] 1.2 Repoint the tool at the still state: report the contrast of every text
      and affordance colour used unblended, against the still ground, in both
      appearances — no compositing, because nothing is composited there.
      **Verified by:** `node tools/measure-reading-ground.mjs --still` prints one
      row per colour and exits non-zero if any is below its floor.
- [x] 1.3 Write `tests/unit/still-ground-contrast.test.ts` asserting those floors
      from the same module the tool uses.
      **Verified by:** `npm run test -- still-ground` fails when a text role is
      switched to `--fds-ink-subtle`, which measures 3.67:1 in the light
      appearance and is not a text colour.
- [x] 1.4 Add the project tokens to `src/style.css`: the hero step, and the blend
      source ramp (name, sentence, mono label, hairline). Assert that none of
      them redefines an `--fds-*` name.
      **Verified by:** the same run; the assertion fails if a name matching
      `--fds-` is declared in project CSS.

## 2. Language, before there is anything to say

- [x] 2.1 Write `src/locales/de.ts` and `src/locales/en.ts` with every string the
      page needs, including the accessible names of both switches and the
      imprint's content.
      **Verified by:** `tests/unit/locales.test.ts` — the two key sets are equal,
      and no value is an empty string.
- [x] 2.2 Write the language resolution as a pure function: stored choice, else
      browser preference, else English.
      **Verified by:** `npm run test -- locales` covers a stored choice, an
      unreadable store, a German-preferring browser and any other browser.
- [x] 2.3 Add the enforcement check for user-facing string literals in templates.
      **Verified by:** `npm run lint` fails when readable text is added to a
      template outside a message lookup.

## 3. Appearance, as a pure decision

- [x] 3.1 Write the appearance resolution as a pure function: stored choice, else
      system preference; anything other than `light` or `dark` in storage is
      treated as absent.
      **Verified by:** `tests/unit/appearance.test.ts` covers all four inputs
      including a corrupt stored value.
- [x] 3.2 Apply the resolved appearance to `data-theme` before first paint, from
      an inline script in `index.html`.
      **Verified by:** `tests/e2e/appearance.spec.ts` asserts no frame renders
      with the wrong appearance after a reload.
- [x] 3.3 Add the enforcement check that no component takes an appearance prop.
      **Verified by:** `npm run lint` fails when a prop named `theme`,
      `appearance`, `mode` or `isDark` is declared.

## 4. The page, still without a background

- [x] 4.1 Build the page's markup and layout against a plain canvas-coloured
      ground: name, sentence, three link rows, imprint control, two switches.
      **Verified by:** `tests/unit/page.test.ts` — the three links render with
      the catalogue's labels, and each row's activation area is at least 44 px.
- [x] 4.2 Put the content in a layer that blends with `difference` over the
      background, inside one isolated stacking context with the canvas, driven by
      the blend source ramp.
      **Verified by:** `tests/e2e/blend.spec.ts` samples a glyph where a plume
      crosses it and asserts the rendered pixel is the inverse of the backdrop —
      and that no element between the two isolates them.
- [x] 4.3 Switch the content layer out of the blend whenever the background is
      not running, in the same frame the background stops.
      **Verified by:** `tests/e2e/blend.spec.ts` covers boot without WebGL, boot
      under reduced motion, and both transitions mid-session, asserting no frame
      renders blended text over a still ground.
- [~] 4.4 ~~Wire the imprint to the design system's `Dialog`.~~ Built, then
      removed: the page is treated as rein privat. See ADR-0002.
- [x] 4.5 Put explicit placeholders in for the mail address and the profile URLs,
      and write the check that fails while one remains.
      **Verified by:** `npm run check:release`, against a fixture that still
      carries placeholders and against this project, which no longer does.

## 5. The simulation, ported and put on tokens

- [x] 5.1 Copy `src/simulation/` and `src/postprocessing/` from the `ink` project
      unchanged, and get them building and typechecking here.
      **Verified by:** `npm run typecheck` and `npm run build` pass with the
      files present but not yet mounted.
- [x] 5.2 Replace the two literal `vec3` in the display shader with uniforms, and
      feed them from the computed `--fds-canvas`, `--fds-ink-subtle` and
      `--fds-ink`.
      **Verified by:** `tests/unit/ink-uniforms.test.ts` — the uniforms hold the
      parsed token values, and the parse is asserted against a known input.
- [x] 5.3 Update the uniforms on an appearance change without recreating the
      simulation, and read no computed style per frame.
      **Verified by:** the same test file spies on the style read and asserts it
      happens on boot and on change only.
- [x] 5.4 Add the enforcement check for colour literals in the simulation
      sources.
      **Verified by:** `npm run lint` fails when a numeric colour triple is
      reintroduced into a shader.

## 6. The three degradations

- [x] 6.1 Draw the still ground from the same tokens, and show it wherever the
      simulation is not running.
      **Verified by:** `tests/unit/still-ground.test.ts` — it renders with no
      WebGL context available.
- [x] 6.2 Detect an unavailable or lost WebGL context and fall back without
      throwing.
      **Verified by:** `tests/e2e/no-webgl.spec.ts` runs the whole page with
      WebGL disabled and asserts every content and accessibility assertion from
      task 4 still holds, and that the console carries no error.
- [x] 6.3 Request no animation frame under `prefers-reduced-motion: reduce`, and
      stop within one frame if the preference changes during a session.
      **Verified by:** `tests/e2e/reduced-motion.spec.ts` asserts zero animation
      frames over a sampled interval.
- [x] 6.4 Choose grid resolutions and a pixel-ratio cap from the device, with the
      chosen values documented in the source, and step down or stop when the
      frame budget is persistently missed.
      **Verified by:** `tests/unit/sim-budget.test.ts` covers the selection as a
      pure function; the step-down is asserted by driving the monitor with
      synthetic frame times.
- [x] 6.5 Make the background inert to assistive technology.
      **Verified by:** `tests/e2e/a11y.spec.ts` asserts the accessibility tree
      contains no node for it and that the reading order is the specified one.

## 7. The build a person uploads

- [x] 7.1 Set a relative base and confirm the output loads from a subdirectory.
      **Verified by:** `tests/e2e/subdirectory.spec.ts` serves `dist/` from a
      nested path and asserts stylesheet, script and both fonts resolve.
- [x] 7.2 Write the build check: no absolute asset path, no external origin, both
      vendored `woff2` present and no other face referenced.
      **Verified by:** `npm run test -- build-output` run against a fresh `dist/`.

## 8. Both appearances, both languages, measured

- [x] 8.1 Run an axe scan against the built page in both appearances and both
      languages, at phone and desktop widths.
      **Verified by:** `npm run test:e2e` — zero violations at the levels the
      design system holds itself to.
- [x] 8.2 Assert the layout's promises hold in the language whose sentence wraps
      to more lines.
      **Verified by:** `tests/e2e/reading-ground.spec.ts` parameterised over both
      languages.

## Deviations, named rather than discovered in the diff

- **4.4 — the imprint was built and then removed.** It shipped as a dialog on
  the platform's `dialog` element and was taken out once the site's owner
  confirmed the page is private rather than professional. The reasoning, and the
  content changes that would bring it back, are in `docs/adr/0002-no-imprint.md`
  rather than here, because they govern future work rather than this change.
- **4.5 — the placeholder check is a release gate, not a unit test.** The task
  said `npm run test -- placeholders` and that it would fail by design. A suite
  that is red on purpose stops being a signal: after two days nobody reads which
  failure is the expected one. It is `npm run check:release` instead — red until
  the real values are in, silent about everything else — and the unit suite
  asserts the mechanism rather than the state.
- **5.1 — `src/postprocessing/` was not copied.** `GaussianBlurPass` is imported
  by nothing, here or in `ink`, and pulling it in would have added a dependency
  (`three-stdlib`) for dead code.
- **5.2 — there is no `u_water` uniform.** The proposal named three. The canvas
  is transparent and composites over the page, so the water IS the page
  background: the shader never needs to know its colour. Two uniforms, not
  three.
- **6.4 — degrading happens in two stages.** The task described one. Lowering
  the pixel ratio comes first because it costs nothing visually and keeps the
  simulation alive; rebuilding the grids is second, because it starts the water
  empty and a visitor reads that as the effect breaking. Found by watching the
  first version render an empty background on a slow renderer.
