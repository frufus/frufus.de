import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

import { expect, it } from 'vitest'

const css = readFileSync(
  createRequire(import.meta.url).resolve('@frufus/design-system/tokens.css'),
  'utf8',
)
const html = readFileSync('index.html', 'utf8')

/* A meta element resolves no custom property, so the two values are copies. This is
   what notices when the design system moves on without them. */
it.each(['light', 'dark'])('the browser bars carry the %s water', (appearance) => {
  const block = new RegExp(`:root\\[data-theme='${appearance}'\\]\\s*\\{([^}]*)\\}`).exec(
    css,
  )
  const token = /--fds-canvas:\s*([^;]+);/.exec(block?.[1] ?? '')?.[1]
  const meta = new RegExp(`scheme: ${appearance}\\)" content="([^"]+)"`).exec(html)?.[1]

  expect(token).toBeTruthy()
  expect(meta).toBe(token)
})
