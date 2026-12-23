import { createSSRApp, type Component } from 'vue'
import { renderToString } from 'vue/server-renderer'

import StillGround from '@/background/StillGround.vue'
import SitePage from '@/components/SitePage.vue'
import { i18n } from '@/i18n'
import { LANGUAGES, STORAGE_KEY } from '@/i18n/resolveLanguage'

/*
 * The page as plain HTML, for the time before the script and for visitors who never
 * get it. tools/prerender.mjs writes it into the built index.html.
 *
 * Both languages are written, German shown: without a script nothing can ask the
 * browser which one it prefers. With one, chooseLanguage() below keeps the right one
 * before the first paint, and the app then takes the place of what is left.
 */

/* Without the comments: the app replaces this markup, it does not take it over. */
const render = async (component: Component) =>
  (await renderToString(createSSRApp(component).use(i18n))).replace(
    /<!--[\s\S]*?-->/g,
    '',
  )

/**
 * The same decision as resolveLanguage(), repeated for the same reason the appearance
 * is in index.html: it cannot wait for the app. tests/unit/prerender.test.ts holds
 * the two together.
 */
export const chooseLanguage = `(function () {
  var stored = null
  try { stored = localStorage.getItem('${STORAGE_KEY}') } catch (error) { /* none */ }
  var wanted = [stored].concat(Array.from(navigator.languages || [navigator.language]))
  var known = ${JSON.stringify(LANGUAGES)}
  var language = 'en'
  for (var i = 0; i < wanted.length; i++) {
    var tag = String(wanted[i]).toLowerCase()
    if (i > 0) tag = tag.split('-')[0]
    if (known.indexOf(tag) >= 0) { language = tag; break }
  }
  document.documentElement.lang = language
  document.querySelectorAll('[data-prerendered]').forEach(function (page) {
    if (page.lang === language) page.hidden = false
    else page.remove()
  })
})()`

export async function prerender(): Promise<string> {
  const still = await render(StillGround)
  const pages: string[] = []
  for (const language of LANGUAGES) {
    i18n.global.locale.value = language
    const hidden = language === 'de' ? '' : ' hidden'
    /* Without a script the ink will not move: that is the still ground's case. */
    pages.push(
      `<div class="site" lang="${language}" data-prerendered${hidden}>` +
        `<noscript>${still}</noscript>${await render(SitePage)}</div>`,
    )
  }
  return `${pages.join('')}<script>${chooseLanguage}</script>`
}
