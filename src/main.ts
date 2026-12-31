import { moved } from './domainMove'
import { createApp, nextTick } from 'vue'
import App from './App.vue'
import { router } from './router'
import './fonts.css'
import './style.css'
import { finishInitialLoading, failInitialLoading, waitForInitialStyles } from './loading/state'
import { initializeLanguage, translateUi, translateProjectHtml } from './composables/useLanguage'
const app = createApp(App, { moved }).use(router)
app.config.globalProperties.$t = translateUi
app.config.globalProperties.$translateHtml = translateProjectHtml
Promise.all([router.isReady(), waitForInitialStyles(), initializeLanguage()])
  .then(async () => {
    app.mount('#app')
    await nextTick()
    finishInitialLoading()
  })
  .catch(failInitialLoading)
