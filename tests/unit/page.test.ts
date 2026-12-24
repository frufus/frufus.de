import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import SitePage from '@/components/SitePage.vue'
import de from '@/i18n/de'
import en from '@/i18n/en'
import { i18n, setLanguage } from '@/i18n'
import { setBackgroundLost, setBackgroundRunning } from '@/background/state'

function render() {
  return mount(SitePage, { global: { plugins: [i18n] } })
}

/* jsdom has no WebGL. Each test says which browser it is pretending to be. */
function webgl(available: boolean) {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    (available
      ? { getExtension: () => ({ loseContext: () => {} }) }
      : null) as unknown as RenderingContext,
  )
}

beforeEach(() => webgl(false))
afterEach(() => vi.restoreAllMocks())

describe('the page', () => {
  beforeEach(() => {
    setLanguage('de')
    setBackgroundRunning(false)
  })

  it('shows the name and the sentence from the catalogue', () => {
    const page = render()

    expect(page.get('h1').text()).toBe(de.person.name)
    expect(page.get('.site-sentence').text()).toBe(
      de.person.sentence.replace('{link}', de.person.sentenceLink),
    )
  })

  it('leads from the sentence to its own source, in a new tab', () => {
    const link = render().get('.site-sentence a')

    expect(link.text()).toBe('hier')
    expect(link.attributes()).toMatchObject({
      href: 'https://github.com/frufus/frufus.de',
      target: '_blank',
      rel: 'noreferrer',
    })
    /* The name begins with the visible word, for whoever says it to their computer. */
    expect(link.attributes('aria-label')).toMatch(/^hier/)
  })

  it('offers exactly three ways onward, in order', () => {
    const labels = render()
      .findAll('.site-link-label')
      .map((node) => node.text())

    expect(labels).toEqual([de.links.github, de.links.email, de.links.linkedin])
  })

  it('reaches the mail address through a mailto', () => {
    const hrefs = render()
      .findAll('a.site-link')
      .map((node) => node.attributes('href') ?? '')

    expect(hrefs[1].startsWith('mailto:')).toBe(true)
  })

  it('prints each destination, so the mail address can be read and copied', () => {
    const page = render()
    const destinations = page.findAll('.site-link-destination').map((node) => node.text())
    const mail = page.findAll('a.site-link')[1].attributes('href') ?? ''

    expect(destinations).toHaveLength(3)
    expect(destinations[1]).toBe(mail.slice('mailto:'.length))
  })

  it('opens the mail link in place and the others in a new tab', () => {
    const targets = render()
      .findAll('a.site-link')
      .map((node) => node.attributes('target'))

    expect(targets).toEqual(['_blank', undefined, '_blank'])
  })

  it('marks only the links that leave the site with an arrow', () => {
    const arrows = render()
      .findAll('a.site-link')
      .map((node) => node.find('svg').exists())

    expect(arrows).toEqual([true, false, true])
  })

  it('rewrites every readable string when the language changes', async () => {
    const page = render()
    setLanguage('en')
    await page.vm.$nextTick()

    expect(page.get('h1').text()).toBe(en.person.name)
    expect(page.get('.site-sentence').text()).toBe(
      en.person.sentence.replace('{link}', en.person.sentenceLink),
    )
    expect(page.get('.site-switch--wide').attributes('aria-label')).toBe(
      `DE EN: ${en.language.toGerman}`,
    )
  })

  it('names both switches for a reader who cannot see them', () => {
    const page = render()
    const names = page
      .findAll('button[aria-label]')
      .map((node) => node.attributes('aria-label'))

    expect(names).toContain(de.appearance.toDark)
    expect(names).toContain(`DE EN: ${de.language.toEnglish}`)
  })

  it('offers the motion switch only where there is motion to switch', () => {
    expect(render().findAll('button[aria-label]')).toHaveLength(2)

    webgl(true)
    const names = render()
      .findAll('button[aria-label]')
      .map((node) => node.attributes('aria-label'))

    expect(names).toHaveLength(3)
    expect(names).toContain(de.motion.pause)
  })

  it('withdraws the motion switch once the background has given up', async () => {
    webgl(true)
    const page = render()
    expect(page.findAll('button[aria-label]')).toHaveLength(3)

    setBackgroundLost(true)
    await page.vm.$nextTick()
    expect(page.findAll('button[aria-label]')).toHaveLength(2)
    setBackgroundLost(false)
  })
})

describe('the content layer follows the background', () => {
  it('does not blend while the background is still', () => {
    setBackgroundRunning(false)
    expect(render().get('.site-content').attributes('data-blending')).toBe('false')
  })

  it('blends once the background is running', async () => {
    const page = render()
    setBackgroundRunning(true)
    await page.vm.$nextTick()

    expect(page.get('.site-content').attributes('data-blending')).toBe('true')

    setBackgroundRunning(false)
  })
})
