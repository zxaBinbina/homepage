<script setup lang="ts">
/**
 * 节日装饰层与隐藏彩蛋。
 *
 * 仅在节日窗口内渲染，窗口外不产生任何 DOM、Canvas 或定时器。
 * 装饰层使用负层级绘制在正文之下并禁用指针事件，不影响原有布局与交互；
 * 装饰中的彩蛋按钮平时与角饰融为一体，悬停或聚焦时才显形；
 * 首次访问提醒独立使用原生模态浮层。
 */
import { computed, defineAsyncComponent, onBeforeUnmount, ref } from 'vue'
import { useRoute } from 'vue-router'
import { FESTIVAL_TEXT } from './config'
import { useFestival } from './useFestival'
import { festivalPeriod } from './schedule'
import { useLanguage } from '../composables/useLanguage'
import FestivalAmbient from './FestivalAmbient.vue'
import FestivalBurst from './FestivalBurst.vue'
import FestivalCorners from './FestivalCorners.vue'
import './festival.css'

const FestivalNotice = defineAsyncComponent(() => import('./FestivalNotice.vue'))
const { festival, today } = useFestival()
const route = useRoute()
const noticePreview = computed(() => route.query['festival-notice'] === 'preview')
const noticePeriod = computed(() => {
  if (!festival.value) return null
  // Decoration previews remain unobtrusive; notice previews are explicitly opt-in.
  if (
    typeof route.query.festival === 'string' &&
    Object.hasOwn(FESTIVAL_TEXT, route.query.festival) &&
    !noticePreview.value
  )
    return null
  return festivalPeriod(festival.value, today.value, noticePreview.value)
})
const { language, t } = useLanguage()

const burst = ref(0)
const lit = ref(false)
const toastOpen = ref(false)
let toastTimer: ReturnType<typeof setTimeout> | undefined

const text = computed(() => (festival.value ? FESTIVAL_TEXT[festival.value] : null))
const greeting = computed(() => (text.value ? t(text.value.greeting, text.value.greetingEn) : ''))
const eggLabel = computed(() => (text.value ? t(text.value.eggLabel, text.value.eggLabelEn) : ''))

function trigger() {
  if (!festival.value) return
  burst.value += 1
  lit.value = true
  toastOpen.value = true
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    toastOpen.value = false
  }, 3600)
}

onBeforeUnmount(() => clearTimeout(toastTimer))
</script>

<template>
  <template v-if="festival && text">
    <FestivalNotice
      v-if="noticePeriod"
      :period="noticePeriod"
      :today="today"
      :preview="noticePreview"
    />
    <div class="festival" :data-festival="festival" aria-hidden="true">
      <div class="festival-glow"></div>
      <div class="festival-galaxy"></div>
      <div class="festival-ribbon"></div>
      <FestivalCorners :festival="festival" />
      <FestivalAmbient :festival="festival" />
      <FestivalBurst :festival="festival" :burst="burst" />
    </div>

    <button
      type="button"
      class="festival-egg"
      :data-festival="festival"
      :class="{ 'is-lit': lit }"
      :aria-label="eggLabel"
      :title="eggLabel"
      :lang="language"
      @click="trigger"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.6"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <!-- 元旦 / 冬至：烟花 -->
        <template v-if="festival === 'new-year' || festival === 'dongzhi'">
          <path
            d="M12 2.5v3.2M12 18.3v3.2M2.5 12h3.2M18.3 12h3.2M5.3 5.3l2.3 2.3M16.4 16.4l2.3 2.3M5.3 18.7l2.3-2.3M16.4 7.6l2.3-2.3"
          />
          <circle cx="12" cy="12" r="2.2" />
        </template>
        <!-- 春节：灯笼 -->
        <template v-else-if="festival === 'spring-festival'">
          <path d="M12 2v3" />
          <rect x="8.5" y="5" width="7" height="2.4" rx="1" />
          <ellipse cx="12" cy="12" rx="6" ry="6.4" />
          <path d="M9.6 7.4Q7.8 12 9.6 16.6M14.4 7.4Q16.2 12 14.4 16.6" />
          <path d="M10 18.6v2.4M12 18.6v3.4M14 18.6v2.4" />
        </template>
        <!-- 清明：纸鸢 -->
        <template v-else-if="festival === 'qingming'">
          <path d="M12 2.5l6.5 8-6.5 9-6.5-9z" />
          <path d="M12 19.5q2.4 1 0 2.5" />
        </template>
        <!-- 端午：粽子 -->
        <template v-else-if="festival === 'duanwu'">
          <path d="M12 3.5l8 15.5H4z" />
          <path d="M6.8 13.4h10.4" />
        </template>
        <!-- 七夕：流星 -->
        <template v-else-if="festival === 'qixi'">
          <path d="M4 5l9.5 9.5" />
          <circle cx="17" cy="17" r="2.2" />
          <path d="M17 12.4v1.6M17 20v1.6M12.4 17h1.6M20 17h1.6" />
        </template>
        <!-- 中秋：孔明灯 -->
        <template v-else-if="festival === 'mid-autumn'">
          <path d="M8 6.5h8l1.2 9.5H6.8z" />
          <path d="M12 16v3.2M9.6 19.4h4.8M12 19.4v2.4" />
        </template>
        <!-- 劳动节：齿轮 -->
        <template v-else-if="festival === 'labor-day'">
          <circle cx="12" cy="12" r="3" />
          <circle cx="12" cy="12" r="7" />
          <path
            d="M12 2.2v2.8M12 19v2.8M2.2 12h2.8M19 12h2.8M18.9 5.1l-2 2M5.1 18.9l2-2M18.9 18.9l-2-2M5.1 5.1l2 2"
          />
        </template>
        <!-- 国庆：环形礼花 -->
        <template v-else-if="festival === 'national-day'">
          <circle cx="12" cy="12" r="2.2" />
          <circle cx="12" cy="12" r="6.4" stroke-dasharray="1.6 3.425" />
          <path d="M12 1.6v1.8M12 20.6v1.8M1.6 12h1.8M20.6 12h1.8" />
        </template>
        <!-- 重阳：菊花 -->
        <template v-else>
          <path
            d="M12 3v5M12 16v5M3 12h5M16 12h5M5.6 5.6l3.5 3.5M14.9 14.9l3.5 3.5M5.6 18.4l3.5-3.5M14.9 9.1l3.5-3.5"
          />
          <circle cx="12" cy="12" r="2.4" />
        </template>
      </svg>
    </button>

    <Transition name="festival-toast">
      <p
        v-if="toastOpen"
        class="festival-toast"
        :data-festival="festival"
        role="status"
        :lang="language"
      >
        {{ greeting }}
      </p>
    </Transition>
  </template>
</template>
