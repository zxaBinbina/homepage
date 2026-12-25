<script setup lang="ts">
/**
 * 节日边角图案：四个视口角各一份，构图统一为「枝条 + 主图形 + 点缀」。
 * 图案贴视口边缘并绘制在正文之下，窄屏按断点收敛尺寸；
 * 主图形带轻微动效（旋转、摆动、闪烁），减少动态效果时保持静止。
 */
import type { FestivalId } from './config'
import { gearOutline, wheatEar } from './shapes'

defineProps<{ festival: FestivalId }>()

const corners = ['br', 'bl', 'tr', 'tl'] as const
const axes = 'M0-14V14M-12.12-7L12.12 7M-12.12 7L12.12-7'
const branches =
  'M-3-13L0-10L3-13M-3 13L0 10L3 13M12.5-3L8.66-5L11.5-8.5M-12.5 3L-8.66 5L-11.5 8.5M11.5 8.5L8.66 5L12.5 3M-11.5-8.5L-8.66-5L-12.5-3'
const cross = 'M0-9V9M-9 0H9'
/** 劳动节齿轮：外径 24，与氛围粒子和彩蛋共用同一齿形。 */
const gear = gearOutline(24)
/** 劳动节麦穗：沿右缘伸入的茎上的成对麦粒，茎在模板里单独描边。 */
const wheat = wheatEar([160, 34], [146, 42], [128, 76])
/** 国庆礼花：十二道放射线，内径 9、外径 24。 */
const rays = Array.from({ length: 12 }, (_, index) => {
  const angle = (index * Math.PI) / 6
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return `M${(cos * 9).toFixed(2)} ${(sin * 9).toFixed(2)}L${(cos * 24).toFixed(2)} ${(sin * 24).toFixed(2)}`
}).join('')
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
    <g v-else-if="festival === 'spring-festival'">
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

    <!-- 清明：柳枝垂丝 + 雨丝 -->
    <g v-else-if="festival === 'qingming'">
      <path class="fest-stroke" d="M160 40C132 44 112 62 104 96" />
      <g class="fest-sway">
        <path class="fest-stroke fest-strong" d="M124 56C118 78 116 98 118 124" />
        <path class="fest-stroke" d="M140 50C136 72 136 92 140 116" />
        <path class="fest-stroke fest-detail" d="M108 70C102 88 100 104 102 122" />
      </g>
      <path class="fest-stroke fest-detail" d="M56 118l-6 16M74 128l-6 16M48 138l-5 14" />
      <circle class="fest-dot" cx="140" cy="140" r="1.8" />
      <circle class="fest-dot fest-detail" cx="92" cy="140" r="1.6" />
    </g>

    <!-- 劳动节：麦穗 + 齿轮 -->
    <g v-else-if="festival === 'labor-day'">
      <g class="fest-sway">
        <path class="fest-stroke" d="M160 34Q146 42 128 76" />
        <path class="fest-stroke fest-strong" :d="wheat" />
      </g>
      <g transform="translate(102 112)">
        <g class="fest-stroke fest-strong fest-spin fest-spin--slow">
          <path :d="gear" />
        </g>
        <circle class="fest-stroke fest-strong" r="8" />
      </g>
      <circle class="fest-dot" cx="140" cy="140" r="1.8" />
      <circle class="fest-dot fest-detail" cx="60" cy="142" r="1.6" />
    </g>

    <!-- 端午：粽叶 + 五彩绳 -->
    <g v-else-if="festival === 'duanwu'">
      <path class="fest-stroke" d="M160 52C138 56 122 70 112 92" />
      <g transform="translate(112 104)">
        <g class="fest-sway">
          <path class="fest-stroke fest-strong" d="M0-26C10-14 10 8 0 26C-10 8-10-14 0-26Z" />
          <path class="fest-stroke" d="M0-26V26" />
          <path class="fest-stroke fest-detail" d="M-6-8H6M-6 6H6" />
        </g>
      </g>
      <path class="fest-stroke fest-detail" d="M36 150c8-8 16-8 24 0s16 8 24 0" />
      <circle class="fest-dot" cx="140" cy="140" r="1.8" />
      <circle class="fest-dot fest-detail" cx="64" cy="128" r="1.6" />
    </g>

    <!-- 七夕：鹊桥 + 闪烁星点 -->
    <g v-else-if="festival === 'qixi'">
      <path class="fest-stroke" d="M40 140C72 96 112 92 152 120" />
      <path class="fest-stroke fest-detail" d="M52 146C80 112 112 108 146 130" />
      <g class="fest-twinkle" transform="translate(96 70)">
        <path class="fest-stroke fest-strong" :d="cross" />
      </g>
      <g class="fest-twinkle fest-twinkle--slow" transform="translate(132 54) scale(0.7)">
        <path class="fest-stroke fest-strong" :d="cross" />
      </g>
      <circle class="fest-dot" cx="140" cy="140" r="1.8" />
      <circle class="fest-dot fest-detail" cx="70" cy="112" r="1.6" />
      <circle class="fest-dot fest-detail" cx="112" cy="48" r="1.4" />
    </g>

    <!-- 中秋：圆月 + 祥云 -->
    <g v-else-if="festival === 'mid-autumn'">
      <g transform="translate(112 104)">
        <g class="fest-breathe">
          <circle class="fest-soft" cx="0" cy="0" r="30" />
          <circle class="fest-stroke fest-strong" cx="0" cy="0" r="30" />
        </g>
      </g>
      <path class="fest-stroke fest-detail" d="M60 140c8-10 22-10 30 0c6-6 16-6 22 0" />
      <path class="fest-stroke fest-detail" d="M118 152c8-8 20-8 28 0" />
      <circle class="fest-dot" cx="140" cy="58" r="1.8" />
      <circle class="fest-dot fest-detail" cx="64" cy="108" r="1.6" />
    </g>

    <!-- 国庆：礼花 + 彩旗 -->
    <g v-else-if="festival === 'national-day'">
      <g transform="translate(104 106)">
        <g class="fest-stroke fest-strong fest-breathe">
          <path :d="rays" />
        </g>
        <circle class="fest-dot" r="3" />
      </g>
      <g class="fest-twinkle fest-twinkle--slow" transform="translate(136 50) scale(0.55)">
        <path class="fest-stroke fest-strong" :d="rays" />
      </g>
      <path class="fest-stroke fest-detail" d="M28 138C52 150 76 150 100 138" />
      <path class="fest-stroke fest-detail" d="M41 145h10l-5 9zM59 147h10l-5 9zM77 145h10l-5 9z" />
      <circle class="fest-dot" cx="140" cy="140" r="1.8" />
      <circle class="fest-dot fest-detail" cx="62" cy="112" r="1.6" />
    </g>

    <!-- 重阳：菊花 + 远山 -->
    <g v-else-if="festival === 'chongyang'">
      <g transform="translate(108 104)">
        <g class="fest-stroke fest-strong fest-spin fest-spin--slow">
          <path d="M0-22V22M-22 0H22M-15.5-15.5L15.5 15.5M-15.5 15.5L15.5-15.5" />
        </g>
      </g>
      <circle class="fest-dot" cx="108" cy="104" r="4" />
      <path class="fest-stroke fest-detail" d="M28 152L62 116L84 136L104 108L136 152" />
      <circle class="fest-dot fest-detail" cx="142" cy="72" r="1.8" />
    </g>

    <!-- 冬至：枝条 + 雪花 + 冰凌 -->
    <g v-else>
      <path class="fest-stroke fest-detail" d="M160 62C138 66 122 84 116 116" />
      <g transform="translate(96 96)">
        <g class="fest-stroke fest-strong fest-spin">
          <path :d="axes" />
          <path :d="branches" />
        </g>
      </g>
      <path class="fest-stroke fest-detail" d="M52 126v20M66 136v14M80 122v18" />
      <circle class="fest-dot" cx="140" cy="88" r="1.8" />
      <circle class="fest-dot fest-detail" cx="118" cy="142" r="1.6" />
    </g>
  </svg>
</template>
