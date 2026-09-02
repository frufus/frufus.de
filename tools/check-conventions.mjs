/*
 * The checks ESLint cannot express, run beside it by `npm run lint`.
 *
 * Each one exists because the failure it catches is silent: the page still
 * builds, still renders, and is wrong in a way nobody notices until it is in
 * front of someone. A check that would cry wolf is not added.
 *
 * Usage:  node tools/check-conventions.mjs
 */

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { extname, join, relative, resolve } from 'node:path'

/* A root can be passed so the checks can be run against fixtures that violate
   them on purpose. A check nobody has watched fail is a decoration. */
const ROOT = process.argv[2] ? resolve(process.argv[2]) : process.cwd()

function walk(dir) {
  const entries = []
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.')) continue
    const full = join(dir, name)
    if (statSync(full).isDirectory()) entries.push(...walk(full))
    else entries.push(full)
  }
  return entries
}

const files = walk(join(ROOT, 'src'))
const read = (file) => readFileSync(file, 'utf8')
const show = (file) => relative(ROOT, file).replace(/\\/g, '/')

const failures = []
const fail = (file, line, message) => failures.push(`${show(file)}:${line}  ${message}`)
const lineOf = (source, index) => source.slice(0, index).split('\n').length

/* ------------------------------------------------------------------------ *
 * 1. No component is told which appearance it is in.
 *
 * A component that can branch on the appearance is a place for the two to
 * drift apart. The document carries `data-theme`; nothing else needs to know.
 * ------------------------------------------------------------------------ */
const APPEARANCE_PROPS = /\b(theme|appearance|mode|isDark|dark)\s*[?]?\s*:/

for (const file of files.filter((f) => extname(f) === '.vue' || extname(f) === '.ts')) {
  const source = read(file)
  for (const match of source.matchAll(/defineProps\s*<([^>]*)>|defineProps\s*\(\s*\{([^}]*)\}/g)) {
    const body = match[1] ?? match[2] ?? ''
    if (APPEARANCE_PROPS.test(body)) {
      fail(file, lineOf(source, match.index), 'a prop names the appearance; set data-theme instead')
    }
  }
}

/* ------------------------------------------------------------------------ *
 * 2. No colour literal in the simulation.
 *
 * The background is a consumer of the token system, not an exception to it.
 * This catches the two vec3 the shader shipped with, and anything like them.
 * ------------------------------------------------------------------------ */
const COLOUR_LITERAL =
  /#[0-9a-fA-F]{3,8}\b|\brgba?\s*\(|\boklch\s*\(|\bhsla?\s*\(|\bvec3\s*\(\s*[\d.]+\s*,/

for (const file of files.filter((f) => /[/\\](simulation|postprocessing)[/\\]/.test(f))) {
  const source = read(file)
  source.split('\n').forEach((text, index) => {
    const match = COLOUR_LITERAL.exec(text)
    if (match) fail(file, index + 1, `colour literal in the simulation: ${match[0]}`)
  })
}

/* ------------------------------------------------------------------------ *
 * 3. Project CSS adds tokens, it never redefines one.
 *
 * Redefining an --fds-* value is a fork of the design system wearing a theme's
 * clothes. Adding a --site-* token is the supported move.
 * ------------------------------------------------------------------------ */
for (const file of files.filter((f) => extname(f) === '.css')) {
  const source = read(file)
  source.split('\n').forEach((text, index) => {
    const match = /^\s*(--fds-[\w-]+)\s*:/.exec(text)
    if (match) fail(file, index + 1, `${match[1]} is redefined; add a --site-* token instead`)
  })
}

/* ------------------------------------------------------------------------ *
 * 4. No user-facing string outside the catalogues.
 *
 * Only readable text is flagged: text nodes and the attributes a person can
 * actually read. Markup, class names and bindings are left alone.
 * ------------------------------------------------------------------------ */
const READABLE = /[A-Za-zÄÖÜäöüß]{2,}/
const READABLE_ATTRIBUTES = /\s(aria-label|title|alt|placeholder)\s*=\s*"([^"]*)"/g

for (const file of files.filter((f) => extname(f) === '.vue')) {
  const source = read(file)
  const template = /<template>([\s\S]*)<\/template>/.exec(source)
  if (!template) continue

  const offset = template.index + '<template>'.length
  const body = template[1]

  for (const match of body.matchAll(/>([^<>{]*)</g)) {
    const text = match[1].trim()
    if (text && READABLE.test(text)) {
      fail(file, lineOf(source, offset + match.index), `literal text in the template: "${text}"`)
    }
  }

  for (const match of body.matchAll(READABLE_ATTRIBUTES)) {
    if (READABLE.test(match[2])) {
      fail(
        file,
        lineOf(source, offset + match.index),
        `literal ${match[1]}: "${match[2]}" — bind it to a message`,
      )
    }
  }
}

if (failures.length > 0) {
  console.error(`${failures.length} convention failure(s):\n`)
  for (const failure of failures) console.error(`  ${failure}`)
  process.exit(1)
}

console.log('conventions: ok')
