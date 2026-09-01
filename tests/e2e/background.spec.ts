import { expect, test } from '@playwright/test'

/*
 * The background is a capability that may be absent. Everything here asserts
 * the same thing from three directions: when it is not running, the page is
 * complete, the content does not blend, and nothing has thrown.
 *
 * The motion preference is set with page.emulateMedia rather than the context
 * option, because the context option did not reach matchMedia here — the page
 * read `matches: false` while the test believed it had asked for `reduce`, and
 * every assertion below would have been passing for the wrong reason.
 */

const content = '.site-content'

test.describe('with the simulation running', () => {
  test('draws a canvas and blends the content into it', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.goto('/')

    await expect(page.locator('canvas')).toBeAttached({ timeout: 15_000 })
    await expect(page.locator(content)).toHaveAttribute('data-blending', 'true', {
      timeout: 15_000,
    })

    const blend = await page
      .locator(content)
      .evaluate((element) => getComputedStyle(element).mixBlendMode)
    expect(blend).toBe('difference')
  })

  test('shares one stacking context with the background', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.goto('/')
    await expect(page.locator('canvas')).toBeAttached({ timeout: 15_000 })

    /*
     * The blend composites against the backdrop of the nearest stacking
     * context. Anything between the canvas and the content that makes one of
     * its own would send the text to blend against the wrong thing — and it
     * would look almost right, which is why this is asserted rather than
     * trusted.
     */
    const isolating = await page.evaluate(() => {
      const site = document.querySelector('.site')
      if (!site) return ['no .site']

      const offenders: string[] = []
      for (const child of Array.from(site.children)) {
        if (child.classList.contains('site-content')) continue
        const styles = getComputedStyle(child)
        if (
          styles.isolation === 'isolate' ||
          styles.mixBlendMode !== 'normal' ||
          styles.filter !== 'none' ||
          styles.transform !== 'none' ||
          (styles.opacity !== '1' && !child.classList.contains('site-still'))
        ) {
          offenders.push(child.className)
        }
      }
      return offenders
    })

    expect(isolating).toEqual([])
  })
})

test.describe('under reduced motion', () => {
  test('renders no canvas and does not blend', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    await page.waitForTimeout(2000)

    await expect(page.locator('canvas')).toHaveCount(0)
    await expect(page.locator(content)).toHaveAttribute('data-blending', 'false')
    await expect(page.locator('.site-still')).toBeVisible()
  })

  test('is still a complete page', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')

    await expect(page.locator('h1')).toBeVisible()
    await expect(page.locator('.site-link')).toHaveCount(3)
  })

  test('stops when the preference changes during the session', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.goto('/')
    await expect(page.locator(content)).toHaveAttribute('data-blending', 'true', {
      timeout: 15_000,
    })

    await page.emulateMedia({ reducedMotion: 'reduce' })

    await expect(page.locator(content)).toHaveAttribute('data-blending', 'false')
    await expect(page.locator('canvas')).toHaveCount(0)
    await expect(page.locator('.site-still')).toBeVisible()
  })
})

test.describe('without WebGL', () => {
  test('falls back to the still ground without throwing', async ({ page }) => {
    const problems: string[] = []
    page.on('pageerror', (error) => problems.push(String(error)))
    page.on('console', (message) => {
      if (message.type() === 'error') problems.push(message.text())
    })

    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.addInitScript(() => {
      // eslint-disable-next-line @typescript-eslint/unbound-method -- reapplied with Reflect below
      const original = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: never[]) {
        const type: unknown = args[0]
        if (typeof type === 'string' && type.includes('webgl')) return null
        return Reflect.apply(original, this, args)
      } as typeof HTMLCanvasElement.prototype.getContext
    })

    await page.goto('/')
    await page.waitForTimeout(3000)

    await expect(page.locator('h1')).toBeVisible()
    await expect(page.locator('.site-link')).toHaveCount(3)
    await expect(page.locator(content)).toHaveAttribute('data-blending', 'false')
    expect(problems).toEqual([])
  })
})

test.describe('the background says nothing to a screen reader', () => {
  test('is hidden and contributes no accessible node', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.goto('/')
    await expect(page.locator('canvas')).toBeAttached({ timeout: 15_000 })

    await expect(page.locator('canvas')).toHaveAttribute('aria-hidden', 'true')

    /* Nothing inside the background carries a role a reader would stop on. */
    const roles = await page.evaluate(() => {
      const background = document.querySelector('.site-background')
      if (!background) return ['no background']
      return Array.from(background.querySelectorAll('*'))
        .map((node) => node.getAttribute('role'))
        .filter((role): role is string => Boolean(role))
    })

    expect(roles).toEqual([])
  })
})
