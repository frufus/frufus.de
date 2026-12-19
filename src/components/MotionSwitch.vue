<template>
  <button v-if="available && !backgroundLost" type="button" class="site-switch" :aria-label="label" @click="toggleMotion">
    <svg aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
      <template v-if="motion === 'on'">
        <rect x="3.5" y="3" width="3" height="10" />
        <rect x="9.5" y="3" width="3" height="10" />
      </template>
      <path v-else d="M5 3v10l8.5-5z" />
    </svg>
  </button>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import { webglAvailable } from '@/background/capability'
import { backgroundLost } from '@/background/state'
import { motion, toggleMotion } from '@/motion/useMotion'

const { t } = useI18n()

/*
 * Without WebGL there is nothing to pause: the still ground is all there is. A
 * switch that changes nothing would be a promise the page cannot keep, and a
 * disabled one would ask the reader why — so it is not offered at all. Asked
 * once; a browser does not gain WebGL during a visit.
 */
const available = typeof document !== 'undefined' && webglAvailable()

/* The name says what pressing it does, not what the page currently is. */
const label = computed(() => (motion.value === 'on' ? t('motion.pause') : t('motion.play')))
</script>
