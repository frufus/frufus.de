<template>
  <section>
    <h1>Willkommen auf der Seite</h1>
    <button aria-label="Erscheinung wechseln"></button>
  </section>
</template>

<script setup lang="ts">
defineProps<{ isDark: boolean }>()
</script>
