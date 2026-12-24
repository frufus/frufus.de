<template>
  <div class="site-content" :data-blending="String(backgroundRunning)" :data-look="look">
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

      <i18n-t keypath="person.sentence" tag="p" class="site-sentence" scope="global">
        <template #link>
          <a
            class="site-sentence-link"
            :href="source"
            target="_blank"
            rel="noreferrer"
            :aria-label="t('person.sentenceLinkName')"
            >{{ t('person.sentenceLink') }}</a
          >
        </template>
      </i18n-t>

      <ul class="site-links">
        <li v-for="link in links" :key="link.key">
          <a
            class="site-link"
            :href="link.href"
            :target="link.newTab ? '_blank' : undefined"
            rel="noreferrer"
          >
            <span class="site-link-text">
              <span class="site-link-label">{{ t(link.label) }}</span>
              <span class="site-link-destination">{{ link.destination }}</span>
            </span>
            <!-- The arrow says "leaves this site": a mail link opens the mail
                 program, not a page, so it carries none. -->
            <svg
              v-if="link.newTab"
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
        <div class="site-switches">
          <LanguageSwitch />
          <AppearanceSwitch />
          <MotionSwitch />
        </div>
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import AppearanceSwitch from '@/components/AppearanceSwitch.vue'
import LanguageSwitch from '@/components/LanguageSwitch.vue'
import MotionSwitch from '@/components/MotionSwitch.vue'
import { backgroundRunning, look } from '@/background/state'
import { contact, destinationOf, source } from '@/content'

const { t } = useI18n()

/*
 * Three destinations, in the order they are useful: what I build, how to reach
 * me, and where the professional record is.
 *
 * Each row also prints where it goes, derived from the link itself. For mail
 * that is the point: a visitor at a machine with no mail program has to be able
 * to read and copy the address. The mail link opens in place — a mailto in a new
 * tab leaves an empty tab behind wherever a program does pick it up.
 */
const links = computed(() =>
  [
    { key: 'github', label: 'links.github', href: contact.github, newTab: true },
    {
      key: 'email',
      label: 'links.email',
      href: `mailto:${contact.email}`,
      newTab: false,
    },
    { key: 'linkedin', label: 'links.linkedin', href: contact.linkedin, newTab: true },
  ].map((link) => ({ ...link, destination: destinationOf(link.href) })),
)
</script>
