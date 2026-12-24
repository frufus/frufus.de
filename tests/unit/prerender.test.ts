import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import de from '@/i18n/de'
import en from '@/i18n/en'
import { resolveLanguage, STORAGE_KEY } from '@/i18n/resolveLanguage'
import { chooseLanguage, prerender } from '@/prerender'

const parse = (html: string) => new DOMParser().parseFromString(html, 'text/html')

describe('the page before its script', () => {
  it('holds both languages in full and shows the German one', async () => {
    const pages = [...parse(await prerender()).querySelectorAll<HTMLElement>('.site')]

    expect(pages.map((page) => [page.lang, page.hidden])).toEqual([
      ['de', false],
      ['en', true],
    ])
    for (const [i, catalogue] of [de, en].entries()) {
      expect(pages[i].querySelector('h1')?.textContent).toBe(catalogue.person.name)
      expect(pages[i].textContent).toContain(
        catalogue.person.sentence.replace('{link}', catalogue.person.sentenceLink),
      )
      expect(pages[i].querySelectorAll('a.site-link')).toHaveLength(3)
    }
  })
})

describe('the early choice of language', () => {
  const stored = new Map<string, string>()
  beforeEach(() => {
    vi.stubGlobal('localStorage', { getItem: (key: string) => stored.get(key) ?? null })
  })
  afterEach(() => {
    stored.clear()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it.each([
    [null, ['de-DE', 'en']],
    [null, ['en-US', 'de-DE']],
    [null, ['fr-FR', 'de-AT']],
    [null, ['fr-FR', 'en', 'de']],
    [null, ['sv-SE']],
    [null, []],
    ['de', ['en-US']],
    ['en', ['de-DE']],
    ['klingon', ['de-DE']],
    ['de-DE', ['en']],
  ] as [string | null, string[]][])(
    'agrees with the app: %s, %j',
    (choice, languages) => {
      if (choice) stored.set(STORAGE_KEY, choice)
      vi.spyOn(navigator, 'languages', 'get').mockReturnValue(languages)
      document.body.innerHTML =
        '<p lang="de" data-prerendered>a</p><p lang="en" data-prerendered hidden>b</p>'

      // eslint-disable-next-line @typescript-eslint/no-implied-eval -- this is how the page runs it
      new Function(chooseLanguage)()

      const expected = resolveLanguage(choice, languages)
      const left = [...document.querySelectorAll<HTMLElement>('[data-prerendered]')]
      expect(left.map((page) => [page.lang, page.hidden])).toEqual([[expected, false]])
      expect(document.documentElement.lang).toBe(expected)
    },
  )
})
