<template>
  <div class="site">
    <StillGround v-if="!backgroundRunning" />
    <SitePage />
  </div>
</template>

<script setup lang="ts">
import SitePage from '@/components/SitePage.vue'
import StillGround from '@/background/StillGround.vue'
import { backgroundRunning } from '@/background/state'

/*
 * The still ground is what renders until something says otherwise, and the flag
 * starts false. The page is therefore correct before the simulation has had a
 * chance to speak, rather than after — which is also what makes the no-WebGL
 * case require no special handling here.
 */
</script>
