<template>
  <button type="button" class="site-switch site-switch--wide" :aria-label="label" @click="toggle">
    <span :data-active="String(active === 'de')">{{ t('language.de') }}</span>
    <span aria-hidden="true" class="site-switch-divider"></span>
    <span :data-active="String(active === 'en')">{{ t('language.en') }}</span>
  </button>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import { activeLanguage, toggleLanguage } from '@/i18n'

const { t, locale } = useI18n()

/* Read through `locale` so the computed re-runs when the language changes. */
const active = computed(() => (locale.value, activeLanguage()))

const label = computed(() =>
  active.value === 'de' ? t('language.toEnglish') : t('language.toGerman'),
)

function toggle(): void {
  toggleLanguage()
}
</script>
