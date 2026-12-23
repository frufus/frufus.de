## 1. Pure logic first

- [x] 1.1 `chooseLevel()` from a timing, `pictureSize()` with a capped ratio.
      **Verified by:** `tests/unit/budget.test.ts › chooseLevel`, `› the levels`.
- [x] 1.2 The governor: down under load, up after calm, coarser level, give up.
      **Verified by:** `tests/unit/budget.test.ts › the governor`.
- [x] 1.3 Grid layout, a drop's lifetime and its number of layers.
      **Verified by:** `tests/unit/tank.test.ts`.
- [x] 1.4 Colours read from the tokens, encoded for the screen, water included.
      **Verified by:** `tests/unit/tank.test.ts › readInkColours`.

## 2. The simulation

- [x] 2.1 `tank.ts` and `shaders.ts` replace the two-dimensional simulation.
      **Verified by:** pictures compared byte by byte with the approved
      prototype, same drops and steps, over a drop's whole life.
- [x] 2.2 No colour literal in the simulation.
      **Verified by:** `npm run lint` (`tools/check-conventions.mjs`).

## 3. The page

Built; the end-to-end suite has not been run on this change yet.

- [ ] 3.1 `InkBackground.vue` runs the tank, with the motion switch, reduced
      motion, context loss and an exhausted budget as before.
      **Verified by:** e2e `tests/e2e/background.spec.ts`.
- [ ] 3.2 Ink is really drawn, in the token colours, without errors.
      **Verified by:** e2e `draws ink into the water, in the token colours`.
- [ ] 3.3 The capability probe asks for WebGL 2 and float render targets.
      **Verified by:** `tests/unit/page.test.ts`; e2e `without WebGL`.
- [x] 3.4 `three` and `@types/three` removed.
      **Verified by:** `npm run build`, `npm run check:release`.

## 4. On real devices

- [x] 4.1 Look and speed judged on a desktop and a phone (`design.md` §4).
