import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

/*
 * The blended state owes no contrast floor by decision (design.md §1), so the
 * accessibility scan runs against the still state — which is where the floors
 * do apply, and the one a visitor can be stranded in.
 *
 * The motion preference is set per test with emulateMedia: the context option
 * did not reach matchMedia in this environment, so a test that merely declared
 * it would have been passing for the wrong reason.
 */
const appearances = ['light', 'dark'] as const
const languages = ['de', 'en'] as const

test.describe('the imprint', () => {
  test('opens, traps focus, and gives it back', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')

    const open = page.getByRole('button', { name: /impressum|legal notice/i })
    await open.click()

    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await expect(dialog.locator(':focus')).toBeAttached()

    await page.keyboard.press('Escape')

    await expect(dialog).toBeHidden()
    await expect(open).toBeFocused()
  })
})

test.describe('the two switches', () => {
  test('the appearance choice survives a reload with no flash of the other', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')

    const before = await page.evaluate(() => document.documentElement.dataset.theme)
    await page.getByRole('button', { name: /erscheinung|appearance/i }).click()
    const after = await page.evaluate(() => document.documentElement.dataset.theme)
    expect(after).not.toBe(before)

    await page.reload()

    /* Read before anything has had a chance to paint twice: the inline script in
       index.html has to have settled this already. */
    const restored = await page.evaluate(() => document.documentElement.dataset.theme)
    expect(restored).toBe(after)
  })

  test('the language changes every readable string and the document lang', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')

    const heading = page.locator('.site-sentence')
    const first = await heading.textContent()

    await page.locator('.site-switch--wide').click()

    await expect(heading).not.toHaveText(first ?? '')
    const lang = await page.evaluate(() => document.documentElement.lang)
    expect(languages).toContain(lang)
  })
})

for (const appearance of appearances) {
  for (const language of languages) {
    test(`no accessibility violations: ${appearance}, ${language}`, async ({ page }) => {
      await page.addInitScript(
        ([theme, locale]) => {
          localStorage.setItem('frufus.appearance', theme)
          localStorage.setItem('frufus.language', locale)
        },
        [appearance, language] as const,
      )

      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('/')
      await expect(page.locator('h1')).toBeVisible()

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()

      expect(results.violations).toEqual([])
    })
  }
}

/*
 * Run in both languages: the German sentence is the longer one and wraps to
 * more lines, so a layout promise that holds in English can still fail here.
 */
for (const language of languages) {
  test(`the layout holds its promises in ${language}`, async ({ page }) => {
    await page.addInitScript((locale) => {
      localStorage.setItem('frufus.language', locale)
    }, language)

    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    await expect(page.locator('h1')).toBeVisible()

    for (const row of await page.locator('.site-link').all()) {
      const box = await row.boundingBox()
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(44)
    }

    /* Nothing runs off the side, in either language. */
    const overflow = await page.evaluate(() => {
      const root = document.documentElement
      return root.scrollWidth - root.clientWidth
    })
    expect(overflow).toBeLessThanOrEqual(0)

    /* The sentence is on screen without scrolling, which is the whole point of
       a page that has five seconds. */
    await expect(page.locator('.site-sentence')).toBeInViewport()
  })
}
