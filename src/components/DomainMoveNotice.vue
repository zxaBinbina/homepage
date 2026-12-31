<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useLanguage } from '../composables/useLanguage'

const { t, language } = useLanguage()
const dialog = ref<HTMLDialogElement>()
onMounted(() => dialog.value?.showModal())
</script>

<template>
  <dialog
    ref="dialog"
    class="domain-move-notice"
    aria-labelledby="domain-move-title"
    aria-describedby="domain-move-description"
    :lang="language"
  >
    <h2 id="domain-move-title">{{ t('网站搬家了', 'This site has moved') }}</h2>
    <p id="domain-move-description">
      {{
        t(
          '你已从旧地址跳转到 zxabinbina.top。欢迎把新地址加入书签！',
          'You were redirected from the old address to zxabinbina.top. Please update your bookmarks.',
        )
      }}
    </p>
    <form method="dialog">
      <button class="button primary" autofocus>{{ t('我知道了', 'Got it') }}</button>
    </form>
  </dialog>
</template>

<style scoped>
.domain-move-notice {
  width: min(28rem, calc(100% - 2rem));
  padding: clamp(1rem, 5vw, 2rem);
  border: 1px solid var(--border);
  border-radius: 20px;
  background: var(--bg);
  color: var(--text);
}

.domain-move-notice::backdrop {
  background: rgb(0 0 0 / 55%);
}

.domain-move-notice h2 {
  margin: 0;
}

.domain-move-notice p {
  margin: 0.75rem 0 1.25rem;
  color: var(--muted);
}

.domain-move-notice button {
  min-height: 44px;
}
</style>
