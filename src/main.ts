import { createApp } from 'vue'

import './style.css'
import App from './App.vue'
import { activeLanguage, i18n } from './i18n'

document.documentElement.lang = activeLanguage()

createApp(App).use(i18n).mount('#app')

/* After the page and apart from it: a mark that does not arrive is no loss, the shipped
   one is already in the tab. */
void import('./mark/liveMark')
  .then(({ startLiveMark }) => startLiveMark())
  .catch(() => {})
