<script setup lang="ts">
/**
 * 节日边角图案：四个视口角各一份，图形按节日切换，线宽与层级保持一致。
 * 图案贴视口边缘并绘制在正文之下，窄屏按断点收敛尺寸；
 * 元旦雪花缓慢旋转、春节灯笼轻微摆动，减少动态效果时保持静止。
 */
import type { FestivalId } from './config'

defineProps<{ festival: FestivalId }>()

const corners = ['br', 'bl', 'tr', 'tl'] as const
const axes = 'M0-14V14M-12.12-7L12.12 7M-12.12 7L12.12-7'
const branches =
  'M-3-13L0-10L3-13M-3 13L0 10L3 13M12.5-3L8.66-5L11.5-8.5M-12.5 3L-8.66 5L-11.5 8.5M11.5 8.5L8.66 5L12.5 3M-11.5-8.5L-8.66-5L-12.5-3'
</script>

<template>
  <svg
    v-for="corner in corners"
    :key="corner"
    class="festival-corner"
    :class="`festival-corner--${corner}`"
    viewBox="0 0 160 160"
    aria-hidden="true"
    focusable="false"
  >
    <!-- 元旦：细线枝条 + 六角雪花 + 星点 -->
    <g v-if="festival === 'new-year'">
      <path class="fest-stroke fest-detail" d="M160 62C138 66 122 84 116 116" />
      <path class="fest-stroke fest-detail" d="M160 96C146 100 136 112 132 132" />
      <g transform="translate(96 96)">
        <g class="fest-stroke fest-strong fest-spin">
          <path :d="axes" />
          <path :d="branches" />
        </g>
      </g>
      <g class="fest-detail" transform="translate(132 52) scale(0.55)">
        <g class="fest-stroke fest-spin fest-spin--slow">
          <path :d="axes" />
          <path :d="branches" />
        </g>
      </g>
      <circle class="fest-dot" cx="140" cy="88" r="1.8" />
      <circle class="fest-dot fest-detail" cx="62" cy="140" r="1.6" />
      <circle class="fest-dot fest-detail" cx="118" cy="142" r="1.6" />
    </g>

    <!-- 春节：回纹边 + 灯笼 + 圆点 -->
    <g v-else>
      <path class="fest-stroke fest-detail" d="M160 30H132V54H148V42H140" />
      <path class="fest-stroke fest-detail" d="M30 160V132H54V148H42V140" />
      <g transform="translate(112 118)">
        <g class="fest-sway">
          <path class="fest-stroke" d="M0-40V-30" />
          <rect class="fest-stroke fest-strong" x="-9" y="-30" width="18" height="5" rx="2" />
          <ellipse class="fest-soft" cx="0" cy="-8" rx="17" ry="18" />
          <ellipse class="fest-stroke fest-strong" cx="0" cy="-8" rx="17" ry="18" />
          <path class="fest-stroke" d="M-7-24Q-13-8-7 8M7-24Q13-8 7 8" />
          <rect class="fest-stroke fest-strong" x="-9" y="10" width="18" height="5" rx="2" />
          <path class="fest-stroke fest-strong" d="M-4 15V27M0 15V31M4 15V27" />
        </g>
      </g>
      <circle class="fest-dot" cx="142" cy="70" r="1.8" />
      <circle class="fest-dot fest-detail" cx="70" cy="142" r="1.8" />
    </g>
  </svg>
</template>
