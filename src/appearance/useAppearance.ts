import { readonly, ref, watch } from 'vue'

import {
  readStoredAppearance,
  resolveAppearance,
  writeStoredAppearance,
  type Appearance,
} from './resolveAppearance'

const systemPrefersDark =
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-color-scheme: dark)')
    : null

const current = ref<Appearance>(
  resolveAppearance(readStoredAppearance(), systemPrefersDark?.matches ?? false),
)

/** The browser's own bars take the colour of the water, read from the token. */
function colourBrowserBars(): void {
  const water = getComputedStyle(document.documentElement)
    .getPropertyValue('--fds-canvas')
    .trim()
  if (!water) return
  for (const bar of document.querySelectorAll('meta[name="theme-color"]')) {
    bar.setAttribute('content', water)
  }
}

/*
 * The document carries the appearance, and nothing else does. No component is
 * given it as a prop, because a component that can branch on the appearance is a
 * place for the two to drift apart — check-conventions fails on such a prop.
 */
watch(
  current,
  (appearance) => {
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.theme = appearance
      colourBrowserBars()
    }
    writeStoredAppearance(appearance)
  },
  { immediate: true },
)

/* While no choice has been stored, the system still gets to change its mind. */
systemPrefersDark?.addEventListener('change', (event) => {
  if (readStoredAppearance() === null) current.value = event.matches ? 'dark' : 'light'
})

export const appearance = readonly(current)

export function setAppearance(value: Appearance): void {
  current.value = value
}

export function toggleAppearance(): void {
  current.value = current.value === 'dark' ? 'light' : 'dark'
}
