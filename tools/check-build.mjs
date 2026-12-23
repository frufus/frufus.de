/*
 * What has to be true of `dist/` before it is uploaded.
 *
 * These are the failures that cannot be caught anywhere else: they are
 * properties of the built output rather than of the source, and each of them
 * only shows up on the live domain, after the upload, as a page that renders
 * white or reaches for something that is not there.
 *
 * Usage:  node tools/check-build.mjs [dist]
 */

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'

const DIST = resolve(process.argv[2] ?? 'dist')

function walk(dir) {
  const entries = []
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) entries.push(...walk(full))
    else entries.push(full)
  }
  return entries
}

let files
try {
  files = walk(DIST)
} catch {
  console.error(`no build to check at ${DIST} — run \`npm run build\` first`)
  process.exit(1)
}

const failures = []
const show = (file) => relative(DIST, file).replace(/\\/g, '/')
const text = files.filter((file) => /\.(html|css|js)$/.test(file))

/* ------------------------------------------------------------------------ *
 * 1. Nothing is referenced from the server root.
 *
 * The output has to work wherever it is put, because the person putting it
 * there is choosing the directory, not us.
 * ------------------------------------------------------------------------ */
for (const file of files.filter((f) => f.endsWith('.html'))) {
  const html = readFileSync(file, 'utf8')
  for (const match of html.matchAll(/\b(?:src|href)="(\/[^/][^"]*)"/g)) {
    failures.push(`${show(file)}  absolute path: ${match[1]}`)
  }
}

/* ------------------------------------------------------------------------ *
 * 2. Nothing is fetched from anywhere else.
 *
 * No CDN, no font host, no analytics, no embed — so there is nothing to
 * consent to, and the page renders identically on a network that blocks
 * everything but this origin.
 *
 * Only places that actually LOAD something are examined. The first version of
 * this check looked for any http URL anywhere and reported three: a link in a
 * Tailwind comment, one in a Vue error message, and a paper citation inside
 * three.js. A check that flags a comment teaches people to ignore it.
 * ------------------------------------------------------------------------ */
const LOADS = [
  /\b(?:src|href)\s*=\s*["'](https?:\/\/[^"']+)["']/gi, // markup and assignments
  /\burl\(\s*["']?(https?:\/\/[^"')]+)/gi, // CSS
  /@import\s+["'](https?:\/\/[^"']+)["']/gi, // CSS
  /\b(?:fetch|importScripts)\s*\(\s*["'](https?:\/\/[^"']+)["']/gi, // JS
  /\bimport\s*\(\s*["'](https?:\/\/[^"']+)["']/gi, // dynamic import
  /\bnew\s+(?:Worker|WebSocket|EventSource)\s*\(\s*["'](\S+?)["']/gi,
]

for (const file of text) {
  /* A link is somewhere to go, not something the page loads. */
  const source = readFileSync(file, 'utf8').replace(/<a\s[^>]*>/gi, '')
  const found = new Set()

  for (const pattern of LOADS) {
    for (const match of source.matchAll(pattern)) {
      const url = match[1]
      if (/^(?:https?:)?\/\//i.test(url)) found.add(url)
    }
  }

  for (const url of found) failures.push(`${show(file)}  loads from elsewhere: ${url}`)
}

/* ------------------------------------------------------------------------ *
 * 3. The typefaces are the two vendored ones, and only those.
 * ------------------------------------------------------------------------ */
const fonts = files.filter((file) => file.endsWith('.woff2')).map(show)

if (fonts.length !== 2) {
  failures.push(`expected the design system's two woff2 faces, found ${fonts.length}`)
}
for (const family of ['atkinson-hyperlegible-next', 'atkinson-hyperlegible-mono']) {
  if (!fonts.some((font) => font.includes(family))) failures.push(`missing face: ${family}`)
}

for (const file of files.filter((f) => f.endsWith('.css'))) {
  const css = readFileSync(file, 'utf8')
  for (const match of css.matchAll(/url\(([^)]*\.(?:woff2?|ttf|otf|eot))\)/gi)) {
    const reference = match[1].replace(/["']/g, '')
    if (!fonts.some((font) => reference.includes(font.split('/').pop()))) {
      failures.push(`${show(file)}  references a face that was not shipped: ${reference}`)
    }
  }
}

/* ------------------------------------------------------------------------ *
 * 4. The page is there without its script.
 *
 * tools/prerender.mjs writes it. If that step is skipped the site looks the same
 * to everyone who tests it, and is blank to everyone whose script did not arrive.
 * ------------------------------------------------------------------------ */
const page = files.find((file) => show(file) === 'index.html')
const html = page ? readFileSync(page, 'utf8') : ''
for (const [what, pattern] of [
  ['the name', /<h1[^>]*>[^<]+<\/h1>/],
  ['the mail address', /href="mailto:/],
]) {
  if (!pattern.test(html)) failures.push(`index.html  lacks ${what} without the script`)
}

if (failures.length > 0) {
  console.error(`${failures.length} problem(s) with the build:\n`)
  for (const failure of failures) console.error(`  ${failure}`)
  process.exit(1)
}

console.log(`build: ok — ${files.length} files, ${fonts.length} vendored faces, no external origin`)
