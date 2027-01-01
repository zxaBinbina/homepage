<script setup lang="ts">
import { computed, ref, onMounted, onBeforeUnmount, useId, watch } from 'vue'
import { Palette, Moon, Sun, Monitor } from 'lucide-vue-next'
import SegmentedControl from './SegmentedControl.vue'
import { useTheme, type ColorPalette, type ThemeMode } from '../composables/useTheme'
import { useLanguage } from '../composables/useLanguage'
const { language, t } = useLanguage()

/* 明暗模式与配色方案合并为一个入口：点击打开统一面板，面板内两组分段控件分别选择。
   配色组在前沿用原配色弹窗的视觉位置，明暗组作为新增分组置于其下并以细线分隔。 */
const { mode, palette, setThemeMode, setPalette } = useTheme()
const open = ref(false)
const root = ref<HTMLElement>()
const trigger = ref<HTMLButtonElement>()
const popover = ref<HTMLElement>()
const popoverRight = ref<string>()
const popoverArrow = ref<string>()
const headerBottomGap = ref<string>()
let alignmentFrame = 0
let alignmentObserver: ResizeObserver | undefined
const panelId = useId()

const modes = computed(
  () =>
    [
      { value: 'dark', label: t('深色', 'Dark'), id: 'theme-mode-dark' },
      { value: 'light', label: t('浅色', 'Light'), id: 'theme-mode-light' },
      { value: 'auto', label: t('自动', 'System'), id: 'theme-mode-auto' },
    ] as const,
)
const palettes = computed(
  () =>
    [
      {
        value: 'fufu-blue',
        label: t('芙芙蓝', 'Furina Blue'),
        icon: '/images/palettes/furina.png',
      },
      { value: 'hutao-red', label: t('胡桃红', 'Hu Tao Red'), icon: '/images/palettes/hutao.png' },
      {
        value: 'nahida-green',
        label: t('草神绿', 'Nahida Green'),
        icon: '/images/palettes/nahida.png',
      },
    ] as const,
)

function chooseMode(next: ThemeMode) {
  setThemeMode(next)
}
function choosePalette(next: ColorPalette) {
  setPalette(next)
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
  // Header width may settle after resize when the document scrollbar changes.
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
  <div ref="root" class="palette-picker theme-panel" :lang="language">
    <button
      ref="trigger"
      class="icon-button palette-toggle theme-toggle"
      type="button"
      :data-mode="mode"
      :data-palette="palette"
      :aria-label="t('主题设置', 'Theme settings')"
      :title="t('主题设置', 'Theme settings')"
      aria-haspopup="dialog"
      :aria-controls="open ? panelId : undefined"
      :aria-expanded="open"
      @click="open = !open"
    >
      <Palette :size="17" aria-hidden="true" />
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
        class="palette-popover theme-panel-popover"
        :style="{
          right: popoverRight,
          '--arrow-left': popoverArrow,
          '--header-bottom-gap': headerBottomGap,
        }"
        role="dialog"
        :aria-label="t('主题设置', 'Theme settings')"
      >
        <p class="palette-popover-title">{{ t('配色方案', 'Color palette') }}</p>
        <SegmentedControl
          :model-value="palette"
          :options="palettes"
          :label="t('配色方案', 'Color palette')"
          class="palette-options"
          item-class="palette-option"
          semantics="buttons"
          @select="choosePalette"
        >
          <template #option="{ option }">
            <img
              class="palette-character"
              :src="option.icon"
              width="32"
              height="32"
              alt=""
              draggable="false"
            />
            <span>{{ option.label }}</span>
          </template>
        </SegmentedControl>
        <p class="palette-popover-title theme-panel-title">{{ t('明暗模式', 'Appearance') }}</p>
        <SegmentedControl
          :model-value="mode"
          :options="modes"
          :label="t('明暗模式', 'Appearance')"
          class="theme-mode-options"
          item-class="theme-mode-option"
          semantics="buttons"
          @select="chooseMode"
        >
          <template #option="{ option }">
            <Moon v-if="option.value === 'dark'" :size="13" aria-hidden="true" />
            <Sun v-else-if="option.value === 'light'" :size="13" aria-hidden="true" />
            <Monitor v-else :size="13" aria-hidden="true" />
            <span>{{ option.label }}</span>
          </template>
        </SegmentedControl>
      </div>
    </Transition>
  </div>
</template>
