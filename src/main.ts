import { createApp } from 'vue'

import './style.css'
import App from './App.vue'
import { activeLanguage, i18n } from './i18n'

document.documentElement.lang = activeLanguage()

createApp(App).use(i18n).mount('#app')
