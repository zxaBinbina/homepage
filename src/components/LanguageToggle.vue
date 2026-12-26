<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import { Languages } from 'lucide-vue-next'
import SegmentedControl from './SegmentedControl.vue'
import { useLanguage, type Language } from '../composables/useLanguage'

const { language, setLanguage, t } = useLanguage()
/* 语言入口与主题面板一致：点击展开带尖角的小气泡，在气泡内选择语言。 */
const open = ref(false)
const switching = ref(false)
const failed = ref(false)
const root = ref<HTMLElement>()
const trigger = ref<HTMLButtonElement>()
const popover = ref<HTMLElement>()
const popoverRight = ref<string>()
const popoverArrow = ref<string>()
const headerBottomGap = ref<string>()
const panelId = useId()
let alignmentFrame = 0
let alignmentObserver: ResizeObserver | undefined

const options = [
  { value: 'zh-CN', label: '中文' },
  { value: 'en', label: 'English' },
] as const

async function choose(next: Language) {
  if (switching.value || next === language.value) return
  switching.value = true
  failed.value = false
  try {
    await setLanguage(next)
    open.value = false
    trigger.value?.focus()
  } catch {
    failed.value = true
  } finally {
    switching.value = false
  }
}

function onOutsideInteraction(event: Event) {
  if (open.value && event.target instanceof Node && !root.value?.contains(event.target)) {
    open.value = false
  }
}
function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && open.value) {
    open.value = false
    trigger.value?.focus()
  }
}
function alignPopover() {
  if (!open.value || !root.value || !popover.value) return
  const anchor = root.value.getBoundingClientRect()
  const headerBottom = root.value.closest('header')?.getBoundingClientRect().bottom ?? anchor.bottom
  headerBottomGap.value = `${headerBottom - anchor.bottom}px`
  const width = popover.value.offsetWidth
  const left = Math.max(16, Math.min(anchor.right + 4 - width, innerWidth - width - 16))
  popoverRight.value = `${anchor.right - left - width}px`
  const center = anchor.left + anchor.width / 2
  /* 尖角定位相对浮层内边距框，需扣除左侧边框宽度才能对准入口中心。 */
  popoverArrow.value = `${Math.max(20, Math.min(width - 20, center - left - popover.value.clientLeft))}px`
}
function scheduleAlignment() {
  if (!open.value) return
  cancelAnimationFrame(alignmentFrame)
  alignmentFrame = requestAnimationFrame(alignPopover)
}

watch(
  open,
  () => {
    alignPopover()
    scheduleAlignment()
  },
  { flush: 'post' },
)
onMounted(() => {
  alignmentObserver = new ResizeObserver(scheduleAlignment)
  alignmentObserver.observe(document.documentElement)
  const header = root.value?.closest('header')
  if (header) alignmentObserver.observe(header)
  document.addEventListener('pointerdown', onOutsideInteraction)
  document.addEventListener('click', onOutsideInteraction)
  document.addEventListener('keydown', onKeydown)
  window.addEventListener('resize', scheduleAlignment)
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onOutsideInteraction)
  document.removeEventListener('click', onOutsideInteraction)
  document.removeEventListener('keydown', onKeydown)
  window.removeEventListener('resize', scheduleAlignment)
  alignmentObserver?.disconnect()
  cancelAnimationFrame(alignmentFrame)
})
</script>

<template>
  <div ref="root" class="language-picker" :lang="language">
    <button
      ref="trigger"
      class="icon-button language-toggle"
      type="button"
      :aria-label="t('语言', 'Language')"
      :title="t('语言', 'Language')"
      aria-haspopup="dialog"
      :aria-controls="open ? panelId : undefined"
      :aria-expanded="open"
      @click="open = !open"
    >
      <Languages :size="17" aria-hidden="true" />
    </button>
    <Transition
      name="palette-popover"
      @before-leave="(el) => ((el as HTMLElement).inert = true)"
      @before-enter="(el) => ((el as HTMLElement).inert = false)"
    >
      <div
        v-if="open"
        ref="popover"
        :id="panelId"
        class="language-popover"
        :style="{
          right: popoverRight,
          '--arrow-left': popoverArrow,
          '--header-bottom-gap': headerBottomGap,
        }"
        role="dialog"
        :aria-label="t('语言', 'Language')"
      >
        <SegmentedControl
          :model-value="language"
          :options="options"
          :label="t('语言', 'Language')"
          semantics="buttons"
          :disabled="switching"
          @select="choose"
        >
          <!-- 语言名保持各自原文，不参与界面翻译。 -->
          <template #option="{ option }">{{ option.label }}</template>
        </SegmentedControl>
        <p v-if="failed" class="language-popover-error" role="status">
          {{
            t(
              '英文文案加载失败，请再次点击重试。',
              'Language could not load. Click again to retry.',
            )
          }}
        </p>
      </div>
    </Transition>
  </div>
</template>
