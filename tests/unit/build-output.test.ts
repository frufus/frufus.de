import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

const root = process.cwd()

function checkBuild(target: string): { code: number; output: string } {
  try {
    const output = execFileSync(process.execPath, ['tools/check-build.mjs', target], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    return { code: 0, output }
  } catch (error) {
    const failure = error as { status?: number; stdout?: string; stderr?: string }
    return { code: failure.status ?? 1, output: `${failure.stdout ?? ''}${failure.stderr ?? ''}` }
  }
}

describe('the build check fires', () => {
  const { code, output } = checkBuild('tests/fixtures/bad-dist')

  it('rejects a build that would break when uploaded', () => {
    expect(code).not.toBe(0)
  })

  it('catches a path anchored at the server root', () => {
    expect(output).toContain('absolute path: /assets/index.css')
  })

  it('catches a stylesheet pulled from a font host', () => {
    expect(output).toContain('fonts.googleapis.com')
  })

  it('catches a script pulled from a CDN', () => {
    expect(output).toContain('cdn.example.com')
  })

  it('catches a typeface that was referenced but not shipped', () => {
    expect(output).toContain('inter.woff2')
  })

  it('catches a page that is blank without its script', () => {
    expect(output).toContain('lacks the name without the script')
  })

  it('does not mistake a URL in a comment for a network call', () => {
    /* The first version of this check reported three: a link in a Tailwind
       comment, one in a Vue error message and a paper citation in three.js.
       A check that flags a comment teaches people to ignore it. */
    expect(output).not.toContain('tailwindcss.com')
    expect(output).not.toContain('vuejs.org')
  })
})

describe.skipIf(!existsSync('dist'))('the real build passes it', () => {
  it('exits zero against dist/', () => {
    expect(checkBuild('dist').code).toBe(0)
  })
})
