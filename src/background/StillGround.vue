<template>
  <div class="site-background site-still" aria-hidden="true"></div>
</template>

<script setup lang="ts">
/*
 * What remains when the simulation is not running: a still picture of ink, in
 * the same tokens, held below the measured ceiling.
 *
 * The ceiling is applied as this element's opacity rather than baked into the
 * gradient stops, so the number in src/style.css is the number on the screen —
 * there is no second place where it could be rounded, softened or forgotten.
 * tools/measure-reading-ground.mjs --still is what produced it.
 */
</script>
