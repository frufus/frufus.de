## 1. Catch the specification up

- [x] 1.1 Rewrite the mark requirement to describe the letter, and pin the two
      properties that make it work: a stroke weight heavier than the page's own
      type, and the whole crossbar above the waterline.
      **Verified by:** `openspec validate 2026-09-02-mark-is-a-letter`, and the
      two scenarios correspond to assertions that already exist in
      `tests/unit/favicon.test.ts` rather than to intentions.
