<template>
  <div class="site">
    <StillGround v-if="!backgroundRunning" />
    <InkBackground />
    <SitePage />
    <FocusRing />
  </div>
</template>

<script setup lang="ts">
import { defineAsyncComponent } from 'vue'

import FocusRing from '@/components/FocusRing.vue'
import SitePage from '@/components/SitePage.vue'
import StillGround from '@/background/StillGround.vue'
import { backgroundRunning } from '@/background/state'

/*
 * Loaded separately, and after the page. three.js is by far the largest thing
 * here — larger than everything else together — and it is the one part a
 * visitor can do without. Splitting it means the name, the sentence and the
 * three links are on screen and usable while it is still arriving, and that a
 * visitor whose network drops it is left with a complete page rather than a
 * blank one. The still ground covers the gap in both cases.
 */
const InkBackground = defineAsyncComponent(() => import('@/background/InkBackground.vue'))

/*
 * The still ground renders until something says otherwise, and the flag starts
 * false — so the page is correct before the simulation has had a chance to
 * speak, rather than after. That is also why the no-WebGL case needs no special
 * handling here: it is simply the case where nothing ever speaks.
 *
 * Nothing between the background and the content may create a stacking context,
 * or the blend in .site-content would composite against the wrong backdrop and
 * look almost right.
 */
</script>
