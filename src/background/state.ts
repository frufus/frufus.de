import { readonly, ref } from 'vue'

/*
 * Whether the simulation's own picture is on the screen: moving, or held where the
 * reader stopped it.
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

/*
 * Whether the background has given up for this visit: no WebGL context could be
 * made, the context was lost, or the device could not keep up even at the
 * lowest level. Unlike a pause, nothing the reader can press brings it back —
 * a device that just failed would fail again, and a start that stutters and
 * gives up in a loop is worse than the still ground — so the motion switch
 * goes away with it.
 */
const lost = ref(false)

export const backgroundLost = readonly(lost)

export function setBackgroundLost(value: boolean): void {
  lost.value = value
}
