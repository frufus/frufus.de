<template>
  <div class="site">
    <StillGround v-if="still" />
    <InkBackground />
    <SitePage />
    <FocusRing />
  </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent } from 'vue'

import FocusRing from '@/components/FocusRing.vue'
import SitePage from '@/components/SitePage.vue'
import StillGround from '@/background/StillGround.vue'
import { webglAvailable } from '@/background/capability'
import { backgroundLost, backgroundRunning, setBackgroundLost } from '@/background/state'
import { motion } from '@/motion/useMotion'

/*
 * Loaded separately, and after the page. It is the one part a visitor can do
 * without. Splitting it means the name, the sentence and the
 * three links are on screen and usable while it is still arriving, and that a
 * visitor whose network drops it is left with a complete page rather than a
 * blank one. The still ground stands in for good in that case.
 */
const InkBackground = defineAsyncComponent({
  loader: () => import('@/background/InkBackground.vue'),
  onError: (_error, _retry, fail) => {
    setBackgroundLost(true)
    fail()
  },
})

/*
 * The still ground is for when the ink will not move: motion is off, the browser
 * cannot do it, or the simulation gave up. While the ink is only on its way there is
 * plain water, or a drop would flash up on every visit and vanish again.
 *
 * Nothing between the background and the content may create a stacking context,
 * or the blend in .site-content would composite against the wrong backdrop and
 * look almost right.
 */
const canMove = webglAvailable()
const still = computed(
  () =>
    !backgroundRunning.value &&
    (motion.value === 'off' || backgroundLost.value || !canMove),
)
</script>
