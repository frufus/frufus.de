# Design

**Rendered at build time, by the components themselves.** `tools/prerender.mjs` loads
`src/prerender.ts` through Vite after the build and writes the result into
`index.html`. Rejected: writing the markup by hand in `index.html`, a second copy of
the texts that would drift; and a site generator, a new dependency for one page.

**Both languages are delivered, the wrong one removed before the first paint.**
Rejected: German only, which would flash up for every English reader.

**Replaced, not hydrated.** Hydration needs the server's markup to match the
browser's, and the browser knows things the build does not: appearance, motion,
WebGPU.
