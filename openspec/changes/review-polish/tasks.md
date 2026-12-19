## 1. Pure logic first

- [x] 1.1 `src/background/dropPlacement.ts`: `placeDrop()` puts the entry point
      beside the measured column edge from 48rem, leaves the sketch's placement
      below it; `nextDropDelay()` brings the second drop within two to three
      seconds.
      **Verified by:** `tests/unit/drop-placement.test.ts` (bounds over every
      random corner, head beside the column, lean toward it, narrow free space,
      phone placement, delay ranges, two drops within five seconds).
- [x] 1.2 `entryFor()` in the same module: the head enters at the waterline,
      the thread at the top edge, both at the top when the line is unmeasured.
      **Verified by:** `tests/unit/drop-placement.test.ts`, describe
      `entryFor`.
- [x] 1.3 `destinationOf()` in `src/content.ts`.
      **Verified by:** `tests/unit/destinations.test.ts`.
- [x] 1.4 `ringBox()` in `src/focusRing.ts`.
      **Verified by:** `tests/unit/focus-ring.test.ts`.
- [x] 1.5 `src/motion/resolveMotion.ts`: a stored `on`/`off` wins, anything else
      is no choice, storage that throws is empty.
      **Verified by:** `tests/unit/motion.test.ts`.
- [x] 1.6 Blend sources counter-tinted in `src/style.css`.
      **Verified by:** `tests/unit/blend-tone.test.ts` (fails on the previous
      grey sources in all eight cases, passes now).
- [x] 1.7 `src/storage.ts`: reading the `localStorage` property is guarded,
      for all three stores.
      **Verified by:** `tests/unit/storage.test.ts`; e2e `the motion switch ›
      still pauses when storage is unavailable` (failed before the fix: the
      page did not mount).

## 2. The background

- [x] 2.1 `StillGround.vue` draws the plume from the tokens, held at
      `--site-still-ink-max`.
      **Verified by:** e2e `the still ground › is a picture, not blank water`;
      reduced-motion screenshots at 1440, 768 and 390 in both appearances.
- [x] 2.2 `InkBackground.vue` measures the column edge and the waterline at
      start and on resize, and uses `placeDrop`, `nextDropDelay`, `entryFor`.
      **Verified by:** seeded frame-count time series before and after
      (`skripte/serie.mjs`), two drops on screen by four seconds of simulation.
- [x] 2.3 The display shader's optical depth: tried, compared, reverted.
      **Verified by:** `git diff main -- src/simulation/shaders.ts` is empty.
- [x] 2.4 The background starts and stops with `motion`; the WebGL probe moves
      to `capability.ts`.
      **Verified by:** e2e `under reduced motion` (unchanged, still green) and
      `the motion switch`.

## 3. The page

- [x] 3.1 Link rows name their destination; the mail link opens in place.
      **Verified by:** `tests/unit/page.test.ts` (targets, destinations); e2e
      `every link row stays on one line at 390px`.
- [x] 3.2 `FocusRing.vue` draws the ring outside the blend while blending.
      **Verified by:** e2e `the focus ring while the text blends › keeps the
      design system colour`; focus crops at 1440 in both appearances.
- [x] 3.3 `MotionSwitch.vue` with `motion.pause` / `motion.play` in both
      catalogues, hidden without WebGL.
      **Verified by:** `tests/unit/page.test.ts › offers the motion switch only
      where there is motion to switch`; `tests/unit/locales.test.ts`; e2e
      `the motion switch` and `without WebGL › offers no motion switch`.
- [x] 3.4 The switch row starts on the column edge.
      **Verified by:** e2e `the switch row starts on the column edge`.

## 4. Whole-suite checks

- [x] 4.1 **Verified by:** `npm run lint`, `npm run typecheck`, `npm test`,
      `npm run check:release`, `openspec validate review-polish`.
- [x] 4.2 Accessibility in the paused state.
      **Verified by:** e2e `no accessibility violations with motion paused:
      light` and `: dark`, plus the existing four reduced-motion scans.

## 5. Second polish round (19.12.2026)

- [x] 5.1 Name drops: every third drop's thread crosses the name, its head opens
      beside the column; on a phone from the fifth drop.
      **Verified by:** `tests/unit/drop-placement.test.ts › name drops`; frame
      series at 1440 and 390 (review folder `after2/`).
- [x] 5.2 Strand from the top edge to the head; head 0.065 below the line;
      on a phone the strand stops at the line.
      **Verified by:** `entryFor` tests; frame series.
- [x] 5.3 Tablet: `COLUMN_MARGIN` 96 px, head never pulled back over the rows.
      **Verified by:** `drop-placement.test.ts › keeps the head clear of the
      rows on a tablet`.
- [x] 5.4 Still ceiling per appearance (light 0.1, dark 0.07).
      **Verified by:** `tests/unit/still-ground-contrast.test.ts`.
- [x] 5.5 Mail row without arrow.
      **Verified by:** `page.test.ts › marks only the links that leave the
      site with an arrow`.
- [x] 5.6 Motion: pause stored, start for this visit only, visit choice in
      memory, switch withdrawn when the background gives up.
      **Verified by:** `motion.test.ts`; `page.test.ts › withdraws the motion
      switch once the background has given up`; e2e `the motion switch`.
- [x] 5.7 `config.yaml`: legibility is the blend's alone; "Reading ground"
      names the still-ceiling measurement.
      **Verified by:** `openspec validate review-polish`.
