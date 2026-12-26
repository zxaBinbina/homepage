<script setup lang="ts">
import { computed } from 'vue'
import { useTheme } from '../composables/useTheme'

const stickers = {
  welcome: {
    'fufu-blue': 'furina-show',
    'hutao-red': 'hutao-wave',
    'nahida-green': 'nahida-happy',
  },
  create: {
    'fufu-blue': 'furina-award',
    'hutao-red': 'hutao-confident',
    'nahida-green': 'nahida-thumb',
  },
  play: {
    'fufu-blue': 'furina-smirk',
    'hutao-red': 'hutao-cheer',
    'nahida-green': 'nahida-excited',
  },
  read: {
    'fufu-blue': 'furina-show',
    'hutao-red': 'hutao-read',
    'nahida-green': 'nahida-thinking',
  },
  love: { 'fufu-blue': 'furina-laugh', 'hutao-red': 'hutao-heart', 'nahida-green': 'nahida-wink' },
  surprised: {
    'fufu-blue': 'furina-surprised',
    'hutao-red': 'hutao-surprised',
    'nahida-green': 'nahida-curious',
  },
  waiting: {
    'fufu-blue': 'furina-wait',
    'hutao-red': 'hutao-yawn',
    'nahida-green': 'nahida-break',
  },
  trouble: {
    'fufu-blue': 'furina-trouble',
    'hutao-red': 'hutao-oops',
    'nahida-green': 'nahida-sick',
  },
} as const

const homeStickers: Partial<Record<keyof typeof stickers, string>> = {
  welcome: 'nahida-wink',
  create: 'nahida-point',
  love: 'nahida-bliss',
}

const props = withDefaults(
  defineProps<{
    mood: keyof typeof stickers
    loading?: 'eager' | 'lazy'
    variant?: 'default' | 'home'
  }>(),
  { loading: 'lazy' },
)
const { palette } = useTheme()
const source = computed(() => {
  const defaultSticker = stickers[props.mood][palette.value]
  const sticker =
    props.variant === 'home' && palette.value === 'nahida-green'
      ? (homeStickers[props.mood] ?? defaultSticker)
      : defaultSticker
  return `/images/stickers/${sticker}.webp`
})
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
