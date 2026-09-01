/*
 * A build carrying a placeholder must not be releasable.
 *
 * This is deliberately NOT part of `npm run test`. A suite that is red on
 * purpose stops being a signal — after the second day nobody reads which of the
 * failures is the expected one. It is a release gate instead: red until the
 * real values are in, and silent about everything else.
 *
 * Usage:  node tools/check-placeholders.mjs [root]
 */

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'

const ROOT = process.argv[2] ? resolve(process.argv[2]) : process.cwd()
const MARKER = /\[TODO:([^\]]*)\]/g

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

const found = []

for (const file of walk(join(ROOT, 'src'))) {
  const source = readFileSync(file, 'utf8')
  for (const match of source.matchAll(MARKER)) {
    /* The declaration of the marker itself is not an occurrence of it. */
    if (match[1].includes('${')) continue
    found.push({
      file: relative(ROOT, file).replace(/\\/g, '/'),
      line: source.slice(0, match.index).split('\n').length,
      what: match[1].trim(),
    })
  }
}

if (found.length > 0) {
  console.error(`${found.length} value(s) still to be supplied:\n`)
  for (const { file, line, what } of found) console.error(`  ${file}:${line}  ${what}`)
  console.error('\nThis build is not releasable until each one is a real value.')
  process.exit(1)
}

console.log('placeholders: none')
