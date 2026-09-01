<template>
  <Dialog :open="open" :title="t('imprint.title')" @update:open="$emit('update:open', $event)">
    <template #close-label>
      <span class="sr-only">{{ t('imprint.close') }}</span>
    </template>

    <div class="site-imprint">
      <p class="site-imprint-heading">{{ t('imprint.responsible') }}</p>
      <p>
        {{ imprint.name }}<br />
        {{ imprint.street }}<br />
        {{ imprint.city }}<br />
        {{ imprint.country }}
      </p>

      <p class="site-imprint-heading">{{ t('imprint.contact') }}</p>
      <p>{{ imprint.email }}</p>
    </div>
  </Dialog>
</template>

<script setup lang="ts">
import { Dialog } from '@frufus/design-system'
import { useI18n } from 'vue-i18n'

import { imprint } from '@/content'

/*
 * The dialog renders in the browser's top layer, which sits outside this page's
 * stacking context — so it is not part of the blend, and its surfaces come from
 * the ordinary design-system tokens. That is the behaviour we want and it is
 * worth stating, because it looks like an oversight until you know why.
 */
defineProps<{ open: boolean }>()
defineEmits<{ 'update:open': [open: boolean] }>()

const { t } = useI18n()
</script>
