import { describe, expect, it } from 'vitest'

import { contact, destinationOf } from '@/content'

describe('destinationOf', () => {
  it('reads a mail link as its bare address', () => {
    expect(destinationOf(`mailto:${contact.email}`)).toBe(contact.email)
  })

  it('drops the scheme, www. and a trailing slash', () => {
    expect(destinationOf('https://www.linkedin.com/in/nicoroessel/')).toBe('linkedin.com/in/nicoroessel')
    expect(destinationOf('http://github.com/frufus')).toBe('github.com/frufus')
  })

  it('names each of the three destinations the page offers', () => {
    expect(destinationOf(contact.github)).toBe('github.com/frufus')
    expect(destinationOf(contact.linkedin)).toBe('linkedin.com/in/nicoroessel')
  })
})
