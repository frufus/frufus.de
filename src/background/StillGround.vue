<template>
  <div class="site-background site-still" aria-hidden="true">
    <svg
      class="site-still-ink"
      viewBox="0 0 1400 1155"
      preserveAspectRatio="xMidYMid meet"
      focusable="false"
    >
      <mask
        id="site-still-mask"
        x="0"
        y="0"
        width="1400"
        height="1155"
        maskUnits="userSpaceOnUse"
      >
        <image :href="ink" width="1400" height="1155" />
      </mask>
      <rect width="1400" height="1155" mask="url(#site-still-mask)" />
    </svg>
  </div>
</template>

<script setup lang="ts">
/*
 * What is there when the ink does not move: one drop, held still.
 *
 * It is a picture taken from the simulation itself. The file holds only how much ink
 * there is at each point; the colour is --fds-ink, laid on through the picture as a
 * mask, so one file serves both appearances.
 *
 * It stands beside the text and never behind it (src/style.css). That is why it may
 * be as dark as ink is: the text does not blend in this state and would lose its
 * contrast on it for good. tests/e2e/background.spec.ts asserts the distance.
 */
import ink from '@/background/still-ink.webp'
</script>
