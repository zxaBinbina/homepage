import { computed, readonly, ref } from 'vue'
import { loadEnglishCatalog, translateEnglish, translateHtml } from '../i18n/translate'

export type Language = 'zh-CN' | 'en'
const storageKey = 'homepage-language'

function savedLanguage(): Language {
  if (import.meta.env.SSR) return 'zh-CN'
  try {
    return localStorage.getItem(storageKey) === 'en' ? 'en' : 'zh-CN'
  } catch {
    return 'zh-CN'
  }
}

const preference = ref<Language>(savedLanguage())
const chineseOnly = ref(false)
const language = computed(() => (chineseOnly.value ? 'zh-CN' : preference.value))

async function setLanguage(next: Language) {
  if (next === 'en') await loadEnglishCatalog()
  preference.value = next
  try {
    localStorage.setItem(storageKey, next)
  } catch {
    // Switching still works for this visit when browser storage is unavailable.
  }
}

function t(chinese: string, english: string) {
  return language.value === 'en' ? english : chinese
}

export function setChineseOnlyPage(value: boolean) {
  chineseOnly.value = value
}

export function initializeLanguage() {
  return preference.value === 'en' ? loadEnglishCatalog() : Promise.resolve()
}

export function translateUi<T>(value: T): T {
  return language.value === 'en' && typeof value === 'string'
    ? (translateEnglish(value) as T)
    : value
}

export function translateProjectHtml(html: string) {
  return language.value === 'en' ? translateHtml(html) : html
}

export function useLanguage() {
  return { language: readonly(language), setLanguage, t }
}
