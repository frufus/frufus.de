<template>
  <button type="button" class="site-switch" :aria-label="label" @click="toggleAppearance">
    <svg aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 16 16" fill="none">
      <circle cx="8" cy="8" r="5.25" stroke="currentColor" stroke-width="1.25" />
      <path d="M8 2.75a5.25 5.25 0 0 1 0 10.5z" fill="currentColor" />
    </svg>
  </button>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import { appearance, toggleAppearance } from '@/appearance/useAppearance'

const { t } = useI18n()

/* The name says what pressing it does, not what the page currently is. */
const label = computed(() =>
  appearance.value === 'dark' ? t('appearance.toLight') : t('appearance.toDark'),
)
</script>
