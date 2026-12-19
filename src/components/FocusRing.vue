<template>
  <div
    v-if="box"
    class="site-focus-ring"
    aria-hidden="true"
    :style="{
      top: `${box.top}px`,
      left: `${box.left}px`,
      width: `${box.width}px`,
      height: `${box.height}px`,
    }"
  ></div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

import { backgroundRunning } from '@/background/state'
import { ringBox, type Box } from '@/focusRing'

/*
 * The focus ring, drawn outside the blended layer while the text blends.
 *
 * It sits after the content in the stage, so it adds no stacking context
 * between the background and the content (the blend's one hard rule), and it is
 * only drawn for keyboard focus, which is when the control's own outline would
 * have shown. In the still state the content does not blend, the control's own
 * outline is correct, and this draws nothing.
 */

const box = ref<Box | null>(null)
let target: HTMLElement | null = null
let observer: ResizeObserver | null = null

function update() {
  const stage = target?.closest('.site')
  if (!backgroundRunning.value || !target || !stage || !target.matches(':focus-visible')) {
    box.value = null
    return
  }
  box.value = ringBox(target.getBoundingClientRect(), stage.getBoundingClientRect())
}

function onFocusIn(event: FocusEvent) {
  const element = event.target
  target = element instanceof HTMLElement && element.closest('.site-content') ? element : null
  observer?.disconnect()
  if (target) observer?.observe(target)
  update()
}

function onFocusOut() {
  target = null
  observer?.disconnect()
  box.value = null
}

onMounted(() => {
  document.addEventListener('focusin', onFocusIn)
  document.addEventListener('focusout', onFocusOut)
  window.addEventListener('resize', update)
  observer = typeof ResizeObserver === 'function' ? new ResizeObserver(update) : null
})

onBeforeUnmount(() => {
  document.removeEventListener('focusin', onFocusIn)
  document.removeEventListener('focusout', onFocusOut)
  window.removeEventListener('resize', update)
  observer?.disconnect()
})

/* The background starting or stopping moves the ring in or out in the same tick
   as the content's blend flips, so there is never a frame with neither. */
watch(backgroundRunning, update, { flush: 'sync' })
</script>
