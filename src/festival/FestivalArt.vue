<script setup lang="ts">
import { computed } from 'vue'
import { FESTIVAL_TEXT, type FestivalId } from './config'
import { gearOutline } from './shapes'
import { useLanguage } from '../composables/useLanguage'

const props = defineProps<{ festival: FestivalId }>()
const { t } = useLanguage()
const label = computed(() => {
  const text = FESTIVAL_TEXT[props.festival]
  return t(`${text.label}主题插画`, `${text.labelEn} illustration`)
})
const gear = gearOutline(34)
</script>

<template>
  <svg class="festival-notice-art" viewBox="0 0 480 160" role="img" :aria-label="label">
    <rect width="480" height="160" rx="16" fill="var(--fest-fill)" />
    <g fill="none" stroke="var(--fest-line)" stroke-width="1.5">
      <path d="M0 132Q64 92 120 124T248 122T376 124T480 108" />
      <circle cx="240" cy="80" r="60" stroke-dasharray="2 10" />
      <path d="M44 40h24M56 28v24M406 112h20M416 102v20" />
    </g>
    <g
      fill="none"
      stroke="var(--fest-line-strong)"
      stroke-width="2.5"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <g v-if="festival === 'new-year'" transform="translate(240 80)">
        <circle r="14" fill="var(--fest-fill)" />
        <circle r="42" stroke-dasharray="3 9" />
        <path d="M0-58V-46M0 46V58M-58 0H-46M46 0H58M-41-41l9 9M32 32l9 9M-41 41l9-9M32-32l9-9" />
      </g>
      <g v-else-if="festival === 'spring-festival'" transform="translate(240 78)">
        <path d="M0-58v14" />
        <rect x="-16" y="-44" width="32" height="8" rx="3" />
        <ellipse rx="36" ry="34" fill="var(--fest-fill)" />
        <path d="M-14-31Q-28 0-14 31M14-31Q28 0 14 31" />
        <rect x="-16" y="36" width="32" height="8" rx="3" />
        <path d="M-8 44v12M0 44v18M8 44v12" />
      </g>
      <g v-else-if="festival === 'qingming'">
        <path d="M174 42Q240 14 302 44M218 30q-20 34-10 78M248 28q-8 30 6 64M277 33q6 28 22 47" />
        <path d="M215 51l-17 10M212 71l-17 11M250 47l16 10M254 68l16 10M281 49l17 6" />
        <path d="M183 96l-5 15M229 116l-5 15M284 102l-5 15" />
      </g>
      <g v-else-if="festival === 'labor-day'">
        <g transform="translate(226 84)">
          <path :d="gear" />
          <circle r="12" />
        </g>
        <path
          d="M283 126Q276 72 300 35M285 103l-14-12 16 2M289 81l-13-12 16 2M296 60l-9-12 13 4M289 102l15-9-14-1M294 80l16-8-14-3"
        />
      </g>
      <g v-else-if="festival === 'duanwu'" transform="translate(240 80)">
        <path d="M0-46l48 80H-48Z" fill="var(--fest-fill)" />
        <path d="M-33 10H33M-19-16l38 50M0-46v80" />
        <path d="M-60 42Q-68 0-47-34M60 42Q68 0 47-34" />
      </g>
      <g v-else-if="festival === 'qixi'">
        <path d="M170 122Q240 34 310 122M184 126Q240 57 296 126" />
        <path
          d="M207 95v17M229 80v18M251 80v18M273 95v17M207 34v16M199 42h16M278 25v16M270 33h16"
        />
        <circle cx="238" cy="35" r="2" fill="var(--fest-accent)" />
      </g>
      <g v-else-if="festival === 'mid-autumn'">
        <circle cx="240" cy="73" r="39" fill="var(--fest-fill)" />
        <path d="M177 121q14-20 28 0q12-12 24 0M257 126q15-20 30 0q12-12 24 0" />
        <path d="M204 44q-20 7-25 26M271 44q17 7 23 20" />
      </g>
      <g v-else-if="festival === 'national-day'">
        <g transform="translate(240 73)">
          <circle r="9" />
          <circle r="30" stroke-dasharray="2 8" />
          <path d="M0-48v11M0 37v11M-48 0h11M37 0h11M-34-34l8 8M26 26l8 8M-34 34l8-8M26-26l8-8" />
        </g>
        <path
          d="M165 116q75 32 150 0M189 124l11 15 11-12M226 131l12 15 12-15M264 131l12 12 11-19"
        />
      </g>
      <g v-else-if="festival === 'chongyang'">
        <g transform="translate(244 68)">
          <circle r="8" />
          <path
            d="M0-32v18M0 14v18M-32 0h18M14 0h18M-23-23l13 13M10 10l13 13M-23 23l13-13M10-10l13-13"
          />
        </g>
        <path d="M171 132l38-33 24 22 25-17 49 28" />
      </g>
      <g v-else>
        <g transform="translate(240 56)">
          <path
            d="M0-29v58M-25-14l50 28M-25 14l50-28M-7-23l7 7 7-7M-7 23l7-7 7 7M-24-5l10-3 1-10M24 5l-10 3-1 10M-24 5l10 3 1 10M24-5l-10-3-1-10"
          />
        </g>
        <path
          d="M196 103h88q-8 31-44 31t-44-31ZM222 103q0-16 18-16t18 16"
          fill="var(--fest-fill)"
        />
      </g>
    </g>
    <g fill="var(--fest-accent)">
      <circle cx="116" cy="56" r="3" />
      <circle cx="364" cy="84" r="3" />
      <circle cx="340" cy="40" r="2" />
    </g>
  </svg>
</template>
