import { expect, test, type Page } from '@playwright/test'

const icon = (page: Page) => page.locator('link[rel="icon"]')
const SHIPPED = './favicon.svg'

test.describe('the mark in the tab', () => {
  test('moves, and a pause brings back the shipped one', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.goto('/')

    await expect(icon(page)).toHaveAttribute('href', /^data:image\/png/)
    await expect(icon(page)).toHaveAttribute('type', 'image/png')
    const first = await icon(page).getAttribute('href')
    await expect(icon(page)).not.toHaveAttribute('href', first ?? '')

    await page.getByRole('button', { name: /anhalten|pause/i }).click()
    await expect(icon(page)).toHaveAttribute('href', SHIPPED)
    await expect(icon(page)).toHaveAttribute('type', 'image/svg+xml')
  })

  test('stays still under reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    await page.waitForLoadState('networkidle')
    await page.waitForTimeout(500)

    await expect(icon(page)).toHaveAttribute('href', SHIPPED)
  })
})
