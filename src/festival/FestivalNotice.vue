<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import { ArrowUpRight } from 'lucide-vue-next'
import { FESTIVAL_TEXT } from './config'
import { dayIndex, festivalDayIso, type FestivalDay, type FestivalPeriod } from './schedule'
import { FESTIVAL_NOTICE_CONTENT, festivalWikiUrl } from './noticeContent'
import { hasSeenFestival, rememberFestival } from './noticeStorage'
import { useLanguage } from '../composables/useLanguage'
import { motionEase } from '../utils/motion'
import FestivalArt from './FestivalArt.vue'
import './notice.css'

const props = defineProps<{ period: FestivalPeriod; today: FestivalDay; preview: boolean }>()
const { language, t } = useLanguage()
const dialog = ref<HTMLDialogElement>()
const limitedStorage = ref(false)
const titleId = useId()
const descriptionId = useId()
const content = computed(() => FESTIVAL_NOTICE_CONTENT[props.period.id])
const name = computed(() => {
  const text = FESTIVAL_TEXT[props.period.id]
  return t(text.label, text.labelEn)
})
const title = computed(() => {
  const distance = dayIndex(props.period.date) - dayIndex(props.today)
  if (distance === 0) return t(`今日${name.value}`, `Today is ${name.value}`)
  if (distance > 0) return t(`${name.value}将至`, `${name.value} is approaching`)
  return t(`${name.value}时节`, `The ${name.value} season`)
})
function formattedDate(day: FestivalDay) {
  return new Intl.DateTimeFormat(language.value === 'en' ? 'en' : 'zh-CN', {
    timeZone: 'UTC',
    dateStyle: 'full',
  }).format(new Date(Date.UTC(day.year, day.month - 1, day.day)))
}

let mounted = false
let shownKey = ''
let observer: MutationObserver | undefined
let animation: Animation | undefined
let media: MediaQueryList | undefined
let serial = 0
let previousFocus: HTMLElement | undefined

function stopWaiting() {
  observer?.disconnect()
  document.removeEventListener('visibilitychange', attemptOpen)
  document.removeEventListener('toggle', attemptOpen, true)
  document.removeEventListener('close', attemptOpen, true)
  window.removeEventListener('storage', attemptOpen)
}
function attemptOpen() {
  const element = dialog.value
  if (!mounted || !element || element.open || shownKey === props.period.key) return
  if (!props.preview && hasSeenFestival(props.period)) {
    stopWaiting()
    return
  }
  if (document.hidden || document.getElementById('site-loading')?.dataset.visible === 'true') return
  // Wait for an existing interaction instead of opening over another dialog/player.
  if (
    document.querySelector('dialog:modal') ||
    document.querySelector('[popover]:popover-open:not(.animated-busy-cursor)')
  )
    return
  previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : undefined
  element.showModal()
  shownKey = props.period.key
  if (!props.preview) limitedStorage.value = !rememberFestival(props.period)
  stopWaiting()
  if (!media?.matches && typeof element.animate === 'function') {
    animation = element.animate(
      [
        { opacity: 0, transform: 'translateY(var(--space-sm)) scale(0.98)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 220, easing: motionEase() },
    )
  }
}
function waitToOpen() {
  if (!mounted) return
  stopWaiting()
  observer ??= new MutationObserver(attemptOpen)
  observer.observe(document.body, {
    attributes: true,
    attributeFilter: ['open', 'data-visible'],
    childList: true,
    subtree: true,
  })
  document.addEventListener('visibilitychange', attemptOpen)
  document.addEventListener('toggle', attemptOpen, true)
  document.addEventListener('close', attemptOpen, true)
  window.addEventListener('storage', attemptOpen)
  attemptOpen()
}
async function close(immediate = false) {
  const element = dialog.value
  const token = ++serial
  const current = element?.open ? getComputedStyle(element) : undefined
  const initial = current ? { opacity: current.opacity, transform: current.transform } : undefined
  animation?.cancel()
  if (!element?.open) return
  if (!immediate && !media?.matches && typeof element.animate === 'function') {
    const active = element.animate(
      [initial!, { opacity: 0, transform: 'translateY(var(--space-sm)) scale(0.98)' }],
      { duration: 160, easing: motionEase(), fill: 'forwards' },
    )
    animation = active
    await active.finished.catch(() => {})
    if (token !== serial) return
    active.cancel()
  }
  element.close()
}
function restoreFocus() {
  if (mounted && !dialog.value?.open && previousFocus?.isConnected)
    previousFocus.focus({ preventScroll: true })
}
function finishMotion() {
  if (media?.matches && animation?.playState === 'running') animation.finish()
}
watch(
  [() => props.period.key, () => props.preview],
  () => {
    void close(true)
    shownKey = ''
    waitToOpen()
  },
  { flush: 'post' },
)
onMounted(() => {
  mounted = true
  media = matchMedia('(prefers-reduced-motion: reduce)')
  media.addEventListener('change', finishMotion)
  waitToOpen()
})
onBeforeUnmount(() => {
  mounted = false
  ++serial
  stopWaiting()
  animation?.cancel()
  media?.removeEventListener('change', finishMotion)
  dialog.value?.close()
})
</script>

<template>
  <Teleport to="body">
    <dialog
      ref="dialog"
      class="festival-notice"
      :data-festival="period.id"
      :data-period="period.key"
      :lang="language"
      :aria-labelledby="titleId"
      :aria-describedby="descriptionId"
      @cancel.prevent="close()"
      @close="restoreFocus"
    >
      <div class="festival-notice-scroll">
        <FestivalArt :festival="period.id" />
        <div class="festival-notice-content">
          <p class="festival-notice-kicker">{{ t('岁时有约', 'A moment for the season') }}</p>
          <h2 :id="titleId">{{ title }}</h2>
          <p class="festival-notice-today">
            {{ t('今日', 'Today') }} ·
            <time :datetime="festivalDayIso(today)">{{ formattedDate(today) }}</time>
          </p>
          <p class="festival-notice-date">
            {{ t('节日日期', 'Festival date') }} ·
            <time :datetime="festivalDayIso(period.date)">{{ formattedDate(period.date) }}</time
            ><span>{{ t(content.dateRule, content.dateRuleEn) }}</span>
          </p>
          <p :id="descriptionId" class="festival-notice-description">
            {{ t(content.description, content.descriptionEn) }}
          </p>
          <blockquote class="festival-notice-poem" data-no-translate>
            <p>{{ content.poem }}</p>
            <cite>{{ content.poemSource }}</cite>
          </blockquote>
          <p v-if="content.poemNote" class="festival-notice-note">
            {{ t(content.poemNote, content.poemNoteEn || '') }}
          </p>
          <p v-if="limitedStorage" class="festival-notice-note" role="status">
            {{
              t(
                '浏览器未允许保存，本次访问不会重复提示。',
                'Storage is unavailable. This reminder will not repeat during this visit.',
              )
            }}
          </p>
        </div>
      </div>
      <div class="festival-notice-actions">
        <button type="button" class="button primary" autofocus @click="close()">
          {{ t('我知道了', 'Got it') }}
        </button>
        <a
          class="button secondary"
          :href="festivalWikiUrl(period.id)"
          target="_blank"
          rel="noopener noreferrer"
          :title="t('在新标签页阅读维基百科词条', 'Read the Wikipedia article in a new tab')"
          @click="close()"
          >{{ t('了解更多', 'Learn more') }}<ArrowUpRight :size="16" aria-hidden="true"
        /></a>
      </div>
    </dialog>
  </Teleport>
</template>
