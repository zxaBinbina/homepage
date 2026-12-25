<script setup lang="ts">
import { MyriadApp, type MyriadPlatform } from '@zxabinbina/myriad-ui'
import {
  createLocalStorageAdapter,
  STORAGE_KEYS,
  type StorageAdapter,
} from '@zxabinbina/myriad-core'
import '@zxabinbina/myriad-ui/style.css'
import { watch } from 'vue'
import { useRouter } from 'vue-router'
import { useTheme } from '../composables/useTheme'
import { useLanguage } from '../composables/useLanguage'

const emit = defineEmits<{ ready: [] }>()
const router = useRouter()
const theme = useTheme()
const { language } = useLanguage()
const baseStorage = createLocalStorageAdapter('homepage.myriad.visitor.')
const subscribers = new Set<(key: string, value: unknown) => void>()
const storage: StorageAdapter = {
  async get<T>(key: string) {
    let value: T | undefined
    try {
      value = await baseStorage.get<T>(key)
    } catch {
      // Blocked visitor storage initializes the in-memory defaults.
      // Writes keep their normal error reporting.
    }
    if (key === STORAGE_KEYS.settings) return { schema: 1, ...value, language: language.value } as T
    return value
  },
  async set<T>(key: string, value: T) {
    await baseStorage.set(
      key,
      key === STORAGE_KEYS.settings ? { ...value, language: language.value } : value,
    )
  },
  remove: (key) => baseStorage.remove(key),
  subscribe(listener) {
    subscribers.add(listener)
    const stop = baseStorage.subscribe?.(listener)
    return () => {
      subscribers.delete(listener)
      stop?.()
    }
  },
}
watch(language, async () => {
  const settings = await storage.get(STORAGE_KEYS.settings)
  for (const listener of subscribers) listener(STORAGE_KEYS.settings, settings)
})
const platform: MyriadPlatform = {
  kind: 'web',
  guest: true,
  embedded: true,
  version: '0.1.1',
  repoUrl: 'https://github.com/zxaBinbina/myriad',
  storage,
  publicApiBase: import.meta.env.VITE_MYRIAD_PUBLIC_API || 'https://myriad.zxabinbina.cc.cd',
  navigate(url) {
    void router.push(url.pathname + url.search + url.hash)
  },
  theme: {
    /* 万象 UI 的平台类型只声明「芙芙蓝 / 胡桃红」两套配色；本次不改万象，
       运行时仍按宿主配色原样透传，这里仅做类型收窄以保持构建通过。 */
    get: () => ({
      palette: theme.palette.value as 'fufu-blue' | 'hutao-red',
      theme: theme.mode.value,
    }),
    set(value) {
      if (value.palette !== theme.palette.value) theme.setPalette(value.palette)
      if (value.theme !== theme.mode.value) theme.setThemeMode(value.theme)
    },
    subscribe: (listener) => watch([theme.palette, theme.mode], listener),
  },
}
</script>

<template>
  <MyriadApp :platform="platform" @ready="emit('ready')" />
</template>
