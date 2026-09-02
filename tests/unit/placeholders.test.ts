import { execFileSync } from 'node:child_process'

import { describe, expect, it } from 'vitest'

import { contact, imprint, remainingPlaceholders } from '@/content'

const root = process.cwd()

function gate(target: string): { code: number; output: string } {
  try {
    const output = execFileSync(process.execPath, ['tools/check-placeholders.mjs', target], {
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

describe('the release gate fires', () => {
  const { code, output } = gate('tests/fixtures/placeholders')

  it('refuses a project that still carries one', () => {
    expect(code).not.toBe(0)
  })

  it('names each value that is still missing', () => {
    expect(output).toContain('e-mail address')
    expect(output).toContain('phone number')
  })
})

describe('this project', () => {
  it('carries no placeholder any more', () => {
    expect(remainingPlaceholders()).toEqual([])
  })

  it('does not trip over the comment that describes the marker', () => {
    /* The gate first reported src/content.ts:4 — the doc comment showing what a
       marker looks like. A check that flags its own documentation is a false
       alarm, and false alarms are how checks stop being read. */
    expect(gate('.').code).toBe(0)
  })
})

describe('the values a visitor is sent to', () => {
  it('reaches the profiles over https', () => {
    expect(contact.github.startsWith('https://')).toBe(true)
    expect(contact.linkedin.startsWith('https://')).toBe(true)
  })

  it('carries an address that can actually receive mail', () => {
    expect(contact.email).toMatch(/^[^@\s]+@[^@\s]+\.[^@\s]+$/)
    expect(imprint.email).toMatch(/^[^@\s]+@[^@\s]+\.[^@\s]+$/)
  })

  it('has the imprint details § 5 DDG asks for', () => {
    for (const [key, value] of Object.entries(imprint)) {
      expect(value.trim(), `imprint.${key} is empty`).not.toBe('')
    }
  })
})
