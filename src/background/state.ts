import { readonly, ref } from 'vue'

/*
 * Whether the background is actually moving right now.
 *
 * This is the switch the content layer reads to decide whether to blend, and it
 * is deliberately one flag rather than several: "no WebGL", "reduced motion",
 * "the context was lost" and "the device gave up" all mean the same thing to the
 * text, which is that a bad spot would now be permanent instead of passing.
 *
 * It starts false. The page must be correct before the simulation has had a
 * chance to say anything, not after.
 */
const running = ref(false)

export const backgroundRunning = readonly(running)

export function setBackgroundRunning(value: boolean): void {
  running.value = value
}
