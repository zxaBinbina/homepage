<script setup lang="ts">
import { useLanguage } from '../composables/useLanguage'
import { ref } from 'vue'

const { language, setLanguage, t } = useLanguage()
const switching = ref(false)
const failed = ref(false)
async function toggle() {
  switching.value = true
  failed.value = false
  try {
    await setLanguage(language.value === 'en' ? 'zh-CN' : 'en')
  } catch {
    failed.value = true
  } finally {
    switching.value = false
  }
}
</script>

<template>
  <button
    class="icon-button language-toggle"
    type="button"
    :aria-label="t('Switch to English', '切换为中文')"
    :title="t('Switch to English', '切换为中文')"
    :lang="language === 'en' ? 'zh-CN' : 'en'"
    :disabled="switching"
    :aria-busy="switching"
    @click="toggle"
  >
    {{ language === 'en' ? '中文' : 'EN' }}
  </button>
  <span v-if="failed" class="sr-only" role="status">{{
    t('英文文案加载失败，请再次点击重试。', 'Language could not load. Click again to retry.')
  }}</span>
</template>
