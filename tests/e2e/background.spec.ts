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

  test('draws ink into the water, in the token colours', async ({ page }) => {
    /* A software renderer needs its time for this. */
    test.slow()
    const problems: string[] = []
    page.on('pageerror', (error) => problems.push(String(error)))
    page.on('console', (message) => {
      if (message.type() === 'error') problems.push(message.text())
    })
    await page.emulateMedia({ reducedMotion: 'no-preference', colorScheme: 'light' })
    await page.goto('/')
    await expect(page.locator('canvas')).toBeAttached({ timeout: 15_000 })

    /* Read inside a frame, right after the page has drawn it: the buffer is not
       kept for later. */
    const darkest = () =>
      page.evaluate(
        () =>
          new Promise<number>((resolve) => {
            requestAnimationFrame(() => {
              const canvas = document.querySelector('canvas')
              const copy = document.createElement('canvas')
              copy.width = 64
              copy.height = 64
              const context = copy.getContext('2d')
              if (!canvas || !context) return resolve(255)
              context.drawImage(canvas, 0, 0, 64, 64)
              const { data } = context.getImageData(0, 0, 64, 64)
              let least = 255
              for (let i = 0; i < data.length; i += 4) {
                if (data[i + 3] === 255) least = Math.min(least, data[i])
              }
              resolve(least)
            })
          }),
      )
    await expect.poll(darkest, { timeout: 60_000 }).toBeLessThan(120)
    expect(problems).toEqual([])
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

  test('offers no motion switch, because there is nothing to switch', async ({ page }) => {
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
    await expect(page.locator('h1')).toBeVisible()

    await expect(page.locator('.site-switch')).toHaveCount(2)
    await expect(page.getByRole('button', { name: motionName })).toHaveCount(0)
  })
})

/* Either state's name, in either language. */
const motionName = /bewegung|motion/i

test.describe('the motion switch', () => {
  test('pausing holds the ink where it is', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.goto('/')
    await expect(page.locator(content)).toHaveAttribute('data-blending', 'true', {
      timeout: 15_000,
    })

    /* Let a drop come in: water without ink is not worth holding. */
    await page.waitForTimeout(3000)
    await page.getByRole('button', { name: motionName }).click()
    await expect(page.getByRole('button', { name: /bewegung starten|play motion/i })).toBeVisible()

    await expect(page.locator('canvas')).toBeVisible()
    await expect(page.locator(content)).toHaveAttribute('data-blending', 'true')
    await expect(page.locator('.site-still')).toHaveCount(0)

    /* A few pictures to bring all of the ink to one moment, then none at all. */
    await page.waitForTimeout(4000)
    const frames = await page.evaluate(async () => {
      let asked = 0
      const original = window.requestAnimationFrame.bind(window)
      window.requestAnimationFrame = (callback) => {
        asked += 1
        return original(callback)
      }
      await new Promise((done) => setTimeout(done, 1000))
      return asked
    })
    expect(frames).toBe(0)
  })

  test('starting again goes on in the same water', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.goto('/')
    const button = page.getByRole('button', { name: motionName })
    await expect(page.locator(content)).toHaveAttribute('data-blending', 'true', {
      timeout: 15_000,
    })

    await page.waitForTimeout(3000)
    const canvas = await page.locator('canvas').elementHandle()
    await button.click()
    await button.click()

    /* The same canvas, never taken away: a new one would mean new water. */
    expect(await canvas?.evaluate((element) => element.isConnected)).toBe(true)
    await expect(page.locator(content)).toHaveAttribute('data-blending', 'true')
  })

  test('a pause survives a reload on a system that allows motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.goto('/')
    await page.getByRole('button', { name: motionName }).click()

    await page.reload()
    await page.waitForTimeout(2000)

    await expect(page.locator('canvas')).toHaveCount(0)
    await expect(page.locator(content)).toHaveAttribute('data-blending', 'false')
  })

  test('starting it wins over reduced motion for this visit only', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    await expect(page.locator('canvas')).toHaveCount(0)

    await page.getByRole('button', { name: /bewegung starten|play motion/i }).click()

    await expect(page.locator('canvas')).toBeAttached({ timeout: 15_000 })
    expect(await page.evaluate(() => localStorage.getItem('frufus.motion'))).toBeNull()

    await page.reload()
    await page.waitForTimeout(2000)
    await expect(page.locator('canvas')).toHaveCount(0)
  })

  test('keeps a choice made with the switch when the system setting changes', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    await page.getByRole('button', { name: /bewegung starten|play motion/i }).click()
    await expect(page.locator('canvas')).toBeAttached({ timeout: 15_000 })

    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.waitForTimeout(500)

    await expect(page.locator('canvas')).toBeAttached()
  })

  test('treats a stored value it did not write as nothing stored', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('frufus.motion', 'paused'))
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.goto('/')
    await expect(page.locator('canvas')).toBeAttached({ timeout: 15_000 })

    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(page.locator('canvas')).toHaveCount(0)
  })

  test('withdraws the switch when the context is lost', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.goto('/')
    await expect(page.locator(content)).toHaveAttribute('data-blending', 'true', {
      timeout: 15_000,
    })

    await page.evaluate(() => {
      const gl = document.querySelector('canvas')?.getContext('webgl2')
      gl?.getExtension('WEBGL_lose_context')?.loseContext()
    })

    await expect(page.locator('canvas')).toHaveCount(0)
    await expect(page.getByRole('button', { name: motionName })).toHaveCount(0)
    await expect(page.locator('.site-still')).toBeVisible()
  })

  test('still pauses when storage is unavailable', async ({ page }) => {
    const problems: string[] = []
    page.on('pageerror', (error) => problems.push(String(error)))

    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new Error('storage is disabled')
        },
      })
    })
    await page.goto('/')
    await expect(page.locator(content)).toHaveAttribute('data-blending', 'true', {
      timeout: 15_000,
    })

    await page.getByRole('button', { name: motionName }).click()
    const paused = page.getByRole('button', { name: /bewegung starten|play motion/i })
    await expect(paused).toBeVisible()

    /* Nothing could be stored, and the system now asks for motion again: the
       pause pressed on this visit still holds. */
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.waitForTimeout(500)
    await expect(paused).toBeVisible()
    expect(problems).toEqual([])
  })
})

test.describe('the still ground', () => {
  /*
   * The picture is as dark as ink is, and the text does not blend in this state. So
   * the two may never meet: that is what stands in for a contrast floor here.
   */
  for (const language of ['de', 'en']) {
    test(`stays clear of everything there is to read: ${language}`, async ({ page }) => {
      await page.addInitScript((l) => localStorage.setItem('frufus.language', l), language)
      await page.emulateMedia({ reducedMotion: 'reduce' })
      for (const [width, height] of [
        [320, 568],
        [360, 740],
        [390, 844],
        [768, 1024],
        [960, 600],
        [1440, 900],
      ]) {
        await page.setViewportSize({ width, height })
        await page.goto('/')
        await expect(page.locator('h1')).toBeVisible()
        const touched = await page.evaluate(() => {
          const ink = document.querySelector('.site-still-ink')!.getBoundingClientRect()
          const text = '.site-eyebrow, .site-name, .site-sentence, .site-links, .site-switches'
          return Array.from(document.querySelectorAll(text))
            .filter((element) => {
              const box = element.getBoundingClientRect()
              const beside = box.right <= ink.left || box.left >= ink.right
              return !beside && box.bottom > ink.top && box.top < ink.bottom
            })
            .map((element) => element.className)
        })
        expect(touched, `${width} × ${height}`).toEqual([])
      }
    })
  }

  test('is a picture, not blank water', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    await expect(page.locator('.site-still')).toBeVisible()

    const withInk = await page.screenshot()
    await page.locator('.site-still').evaluate((element) => {
      ;(element as HTMLElement).style.visibility = 'hidden'
    })
    const withoutInk = await page.screenshot()

    expect(withInk.equals(withoutInk)).toBe(false)
  })
})

test.describe('the focus ring while the text blends', () => {
  test('keeps the design system colour', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.goto('/')
    await expect(page.locator(content)).toHaveAttribute('data-blending', 'true', {
      timeout: 15_000,
    })

    const ring = page.locator('.site-focus-ring')

    /* The word in the sentence comes first, then the rows; both get the drawn ring. */
    await page.keyboard.press('Tab')
    await expect(page.locator('.site-sentence-link')).toBeFocused()
    await expect(ring).toBeVisible()
    expect(
      await page
        .locator('.site-sentence-link')
        .evaluate((element) => getComputedStyle(element).outlineStyle),
    ).toBe('none')

    await page.keyboard.press('Tab')
    await expect(page.locator('.site-link').first()).toBeFocused()
    await expect(ring).toBeVisible()

    const [ringColour, focusColour, ownOutline] = await page.evaluate(() => {
      const probe = document.createElement('div')
      probe.style.color = 'var(--fds-focus)'
      document.body.append(probe)
      const expected = getComputedStyle(probe).color
      probe.remove()
      const drawn = getComputedStyle(document.querySelector('.site-focus-ring')!).outlineColor
      const own = getComputedStyle(document.querySelector('.site-link')!).outlineStyle
      return [drawn, expected, own]
    })

    expect(ringColour).toBe(focusColour)
    expect(ownOutline).toBe('none')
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
