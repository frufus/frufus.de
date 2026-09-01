import { execFileSync } from 'node:child_process'

import { describe, expect, it } from 'vitest'

/* Not derived from import.meta.url: under the jsdom environment that is not a
   file: URL, and fileURLToPath throws. Vitest runs from the project root. */
const root = process.cwd()

function runChecks(target: string): { code: number; output: string } {
  try {
    const output = execFileSync(
      process.execPath,
      ['tools/check-conventions.mjs', target],
      { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
    )
    return { code: 0, output }
  } catch (error) {
    const failure = error as { status?: number; stdout?: string; stderr?: string }
    return { code: failure.status ?? 1, output: `${failure.stdout ?? ''}${failure.stderr ?? ''}` }
  }
}

describe('the convention checks fire', () => {
  const { code, output } = runChecks('tests/fixtures/violations')

  it('exits non-zero on a project that violates them', () => {
    expect(code).not.toBe(0)
  })

  it('catches a component that is told which appearance it is in', () => {
    expect(output).toContain('a prop names the appearance')
  })

  it('catches a colour literal in the simulation', () => {
    expect(output).toContain('colour literal in the simulation')
    expect(output).toContain('vec3(0.30,')
  })

  it('catches a redefined design-system token', () => {
    expect(output).toContain('--fds-canvas is redefined')
  })

  it('leaves a project-owned token alone', () => {
    expect(output).not.toContain('--site-hero')
  })

  it('catches readable text that is not a message', () => {
    expect(output).toContain('literal text in the template')
    expect(output).toContain('literal aria-label')
  })
})

describe('the project itself passes them', () => {
  it('exits zero against src/', () => {
    expect(runChecks('.').code).toBe(0)
  })
})
