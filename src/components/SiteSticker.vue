<script setup lang="ts">
import { computed } from 'vue'
import { useTheme } from '../composables/useTheme'

const stickers = {
  welcome: ['furina-show', 'hutao-wave'],
  create: ['furina-award', 'hutao-confident'],
  play: ['furina-smirk', 'hutao-cheer'],
  read: ['furina-show', 'hutao-read'],
  love: ['furina-laugh', 'hutao-heart'],
  surprised: ['furina-surprised', 'hutao-surprised'],
  waiting: ['furina-wait', 'hutao-yawn'],
  trouble: ['furina-trouble', 'hutao-oops'],
} as const

const props = withDefaults(
  defineProps<{ mood: keyof typeof stickers; loading?: 'eager' | 'lazy' }>(),
  { loading: 'lazy' },
)
const { palette } = useTheme()
const source = computed(
  () => `/images/stickers/${stickers[props.mood][palette.value === 'hutao-red' ? 1 : 0]}.webp`,
)
</script>

<template>
  <img
    class="site-sticker"
    :src="source"
    alt=""
    aria-hidden="true"
    width="384"
    height="384"
    :loading="loading"
    decoding="async"
    draggable="false"
  />
</template>
