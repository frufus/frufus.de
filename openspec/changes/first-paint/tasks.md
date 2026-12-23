- [x] 1.1 The first supported language in the browser's list wins.
      **Verified by:** `tests/unit/locales.test.ts › follows the order of the preferences`.
- [x] 1.2 The page is rendered in both languages, and the early choice agrees with the app.
      **Verified by:** `tests/unit/prerender.test.ts`.
- [x] 1.3 The build fills `index.html`; the release check notices if it did not.
      **Verified by:** `npm run build`, `npm run check:release`,
      `tests/unit/build-output.test.ts`.
- [x] 1.4 The built page without JavaScript and with a script that does not arrive.
      **Verified by:** looked at in a browser; three links, the right language, no
      movement of name, sentence and links when the app takes over.
