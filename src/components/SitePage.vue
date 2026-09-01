<template>
  <div class="site-content" :data-blending="String(backgroundRunning)">
    <main class="site-column">
      <p class="site-eyebrow">
        <span>{{ t('site.domain') }}</span>
        <span class="site-eyebrow-rule" aria-hidden="true"></span>
        <span>{{ t('site.location') }}</span>
      </p>

      <h1 class="site-name">{{ t('person.name') }}</h1>

      <!--
        In flow, immediately under the name, rather than positioned at a fixed
        offset: it has to stay on the name's baseline when the sentence, the
        language or the viewport changes its length.
      -->
      <div class="site-waterline" aria-hidden="true"></div>

      <p class="site-sentence">{{ t('person.sentence') }}</p>

      <ul class="site-links">
        <li v-for="link in links" :key="link.key">
          <a class="site-link" :href="link.href" target="_blank" rel="noreferrer">
            <span class="site-link-label">{{ t(link.label) }}</span>
            <svg
              aria-hidden="true"
              focusable="false"
              width="16"
              height="16"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              stroke-width="1.25"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="M5 11 11 5" />
              <path d="M6 5h5v5" />
            </svg>
          </a>
        </li>
      </ul>

      <div class="site-footer">
        <button type="button" class="site-quiet" @click="imprintOpen = true">
          {{ t('imprint.open') }}
        </button>

        <div class="site-switches">
          <LanguageSwitch />
          <AppearanceSwitch />
        </div>
      </div>
    </main>

    <ImprintDialog :open="imprintOpen" @update:open="imprintOpen = $event" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'

import AppearanceSwitch from '@/components/AppearanceSwitch.vue'
import ImprintDialog from '@/components/ImprintDialog.vue'
import LanguageSwitch from '@/components/LanguageSwitch.vue'
import { backgroundRunning } from '@/background/state'
import { contact } from '@/content'

const { t } = useI18n()

const imprintOpen = ref(false)

/*
 * Three destinations, in the order they are useful: what I build, how to reach
 * me, and where the professional record is. The mail row is a mailto rather than
 * a printed address; the address itself is still a placeholder, and the release
 * gate refuses a build that carries one.
 */
const links = computed(() => [
  { key: 'github', label: 'links.github', href: contact.github },
  { key: 'email', label: 'links.email', href: `mailto:${contact.email}` },
  { key: 'linkedin', label: 'links.linkedin', href: contact.linkedin },
])
</script>
