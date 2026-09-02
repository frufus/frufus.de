import { createServer, type Server } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize, resolve } from 'node:path'

import { expect, test } from '@playwright/test'

/*
 * Deployment is a person copying `dist/` onto a server over FTP, and the
 * directory it lands in is their choice, not ours. So the output is served here
 * from a path it has never seen and asked to work anyway.
 *
 * This is the check that would have caught an absolute base — a failure whose
 * only symptom is a white page with 404s, on the live domain, after the upload.
 */

const DIST = resolve('dist')
const PREFIX = '/some/nested/place'

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
}

let server: Server
let origin = ''

test.beforeAll(async () => {
  server = createServer((request, response) => {
    const url = new URL(request.url ?? '/', 'http://localhost')
    const path = url.pathname.startsWith(PREFIX) ? url.pathname.slice(PREFIX.length) : null

    if (path === null) {
      response.writeHead(404).end()
      return
    }

    const file = join(DIST, normalize(path === '/' || path === '' ? '/index.html' : path))
    if (!file.startsWith(DIST)) {
      response.writeHead(403).end()
      return
    }

    readFile(file).then(
      (body) => {
        response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })
        response.end(body)
      },
      () => response.writeHead(404).end(),
    )
  })

  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  const address = server.address()
  if (typeof address === 'object' && address) origin = `http://127.0.0.1:${address.port}`
})

test.afterAll(async () => {
  await new Promise<void>((done) => server.close(() => done()))
})

test('the built directory works from a path it was never told about', async ({ page }) => {
  const missing: string[] = []
  page.on('response', (response) => {
    if (response.status() >= 400) missing.push(`${response.status()} ${response.url()}`)
  })

  await page.goto(`${origin}${PREFIX}/`)

  await expect(page.locator('h1')).toBeVisible()
  await expect(page.locator('.site-link')).toHaveCount(3)

  const font = await page.evaluate(() => getComputedStyle(document.body).fontFamily)
  expect(font).toContain('Atkinson')

  expect(missing).toEqual([])
})
