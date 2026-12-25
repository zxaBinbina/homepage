<script setup lang="ts">
/**
 * 节日装饰层与隐藏彩蛋。
 *
 * 仅在节日窗口内渲染，窗口外不产生任何 DOM、Canvas 或定时器。
 * 装饰层使用负层级绘制在正文之下并禁用指针事件，不影响原有布局与交互；
 * 彩蛋按钮是唯一可交互元素，平时与角饰融为一体，悬停或聚焦时才显形。
 */
import { computed, onBeforeUnmount, ref } from 'vue'
import { FESTIVAL_TEXT } from './config'
import { useFestival } from './useFestival'
import { useLanguage } from '../composables/useLanguage'
import FestivalFireworks from './FestivalFireworks.vue'
import FestivalSnow from './FestivalSnow.vue'
import FestivalCorners from './FestivalCorners.vue'
import './festival.css'

const { festival } = useFestival()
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
    <div class="festival" :data-festival="festival" aria-hidden="true">
      <div class="festival-glow"></div>
      <div class="festival-ribbon"></div>
      <FestivalCorners :festival="festival" />
      <FestivalSnow :festival="festival" />
      <FestivalFireworks :festival="festival" :burst="burst" />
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
        aria-hidden="true"
      >
        <template v-if="festival === 'new-year'">
          <path
            stroke-linecap="round"
            d="M12 2.5v3.2M12 18.3v3.2M2.5 12h3.2M18.3 12h3.2M5.3 5.3l2.3 2.3M16.4 16.4l2.3 2.3M5.3 18.7l2.3-2.3M16.4 7.6l2.3-2.3"
          />
          <circle cx="12" cy="12" r="2.2" />
        </template>
        <template v-else>
          <path stroke-linecap="round" d="M12 2v3" />
          <rect x="8.5" y="5" width="7" height="2.4" rx="1" />
          <ellipse cx="12" cy="12" rx="6" ry="6.4" />
          <path stroke-linecap="round" d="M9.6 7.4Q7.8 12 9.6 16.6M14.4 7.4Q16.2 12 14.4 16.6" />
          <path stroke-linecap="round" d="M10 18.6v2.4M12 18.6v3.4M14 18.6v2.4" />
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
