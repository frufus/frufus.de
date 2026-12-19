import { readonly, ref } from 'vue'

import { readStoredMotion, resolveMotion, writeStoredMotion, type Motion } from './resolveMotion'

const systemPrefersReduced =
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null

const current = ref<Motion>(
  resolveMotion(readStoredMotion(), systemPrefersReduced?.matches ?? false),
)

/*
 * Unlike the appearance, nothing is written until the switch is pressed. Writing
 * the resolved value on load would turn the system's answer into a stored
 * choice, and the system could then no longer change its mind.
 */
systemPrefersReduced?.addEventListener('change', (event) => {
  if (readStoredMotion() === null) current.value = event.matches ? 'off' : 'on'
})

export const motion = readonly(current)

export function toggleMotion(): void {
  current.value = current.value === 'on' ? 'off' : 'on'
  writeStoredMotion(current.value)
}
