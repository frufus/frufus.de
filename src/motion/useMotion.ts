import { readonly, ref } from 'vue'

import {
  readStoredMotion,
  resolveMotion,
  writeStoredMotion,
  type Motion,
} from './resolveMotion'

const systemPrefersReduced =
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null

/*
 * The choice made with the switch during this visit, kept in memory as well as
 * (for a pause) in storage. Storage can be blocked or can refuse a write; the
 * visit's own answer must not depend on it, and a change of the system setting
 * mid-visit must not overrule what the reader just pressed.
 */
let chosenThisVisit: Motion | null = null

const resolve = (prefersReduced: boolean) =>
  resolveMotion(readStoredMotion(), prefersReduced, chosenThisVisit)

const current = ref<Motion>(resolve(systemPrefersReduced?.matches ?? false))

/*
 * Unlike the appearance, nothing is written until the switch is pressed. Writing
 * the resolved value on load would turn the system's answer into a stored
 * choice, and the system could then no longer change its mind.
 */
systemPrefersReduced?.addEventListener('change', (event) => {
  current.value = resolve(event.matches)
})

export const motion = readonly(current)

/** Whether the reader decided it with the switch, rather than the system or a memory. */
export function motionChosen(): boolean {
  return chosenThisVisit !== null
}

export function toggleMotion(): void {
  chosenThisVisit = current.value === 'on' ? 'off' : 'on'
  current.value = chosenThisVisit
  writeStoredMotion(chosenThisVisit)
}
