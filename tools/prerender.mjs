/*
 * Writes the page itself into dist/index.html, after `vite build`.
 *
 * Vite leaves an empty <div id="app"> behind. Whoever gets the file but not the
 * script — a blocked or failed download, a text browser, a crawler — would get a
 * blank page from a site whose whole job is a name and three links.
 *
 * Usage:  node tools/prerender.mjs
 */

import { readdirSync, readFileSync, writeFileSync } from 'node:fs'

import { createServer } from 'vite'

const PAGE = 'dist/index.html'
const EMPTY = '<div id="app"></div>'

const server = await createServer({
  appType: 'custom',
  logLevel: 'error',
  server: { middlewareMode: true, hmr: false, ws: false },
})

try {
  const { prerender } = await server.ssrLoadModule('/src/prerender.ts')

  /* The components name files where they lie in src/; the build has given them new
     names. A file that was not built is an error, not a broken picture. */
  const built = readdirSync('dist/assets')
  const content = (await prerender()).replace(
    /\/src\/[^"'\s)]*\/([^/"'\s)]+)\.(\w+)/g,
    (address, name, extension) => {
      const file = built.find((f) => f.startsWith(`${name}-`) && f.endsWith(`.${extension}`))
      if (!file) throw new Error(`${address} is not in the build`)
      return `./assets/${file}`
    },
  )

  const html = readFileSync(PAGE, 'utf8')
  if (!html.includes(EMPTY)) throw new Error(`${PAGE} has no ${EMPTY} to fill`)
  writeFileSync(PAGE, html.replace(EMPTY, () => `<div id="app">${content}</div>`))
  console.log(`prerender: ok — ${(content.length / 1024).toFixed(1)} kB in ${PAGE}`)
} finally {
  await server.close()
}
