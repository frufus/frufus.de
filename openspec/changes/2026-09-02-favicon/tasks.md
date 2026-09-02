## 1. The mark

- [x] 1.1 Draw `public/favicon.svg`: the drop crossing the waterline, colours
      transcribed from `--fds-canvas` and `--fds-ink` per appearance.
      **Verified by:** rendering it at 16, 24, 32 and 64 pixels on a light and a
      dark tab strip and looking at it — the first version's inversion was
      invisible at 16 px and the circle was moved onto the line as a result.

## 2. The check that the copy has not drifted

- [x] 2.1 Write `tests/unit/favicon.test.ts`: read the SVG and the design
      system's shipped `tokens.css`, and assert every colour in the mark is the
      token value it claims to be, in the appearance it is declared in.
      **Verified by:** `npm run test -- favicon` fails when a colour in the SVG
      is changed by one step.
- [x] 2.2 Assert the scaffold's icon is gone and the mark references nothing
      external.
      **Verified by:** the same run.

## 3. Shipped

- [x] 3.1 Confirm the mark reaches `dist/` and the build checks still pass.
      **Verified by:** `npm run build` followed by `node tools/check-build.mjs`.
