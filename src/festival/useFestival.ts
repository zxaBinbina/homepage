/**
 * 节日状态：按当前日期自动启用对应主题，窗口结束后自动隐藏。
 * 页面长时间停留时跨日重算，避免节日效果在午夜后残留。
 */
import { onBeforeUnmount, onMounted, readonly, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { type FestivalId } from './config'
import { resolveActiveFestival, toFestivalDay } from './schedule'

const active = ref<FestivalId | null>(null)
const today = ref(toFestivalDay())
let subscribers = 0
let timer: ReturnType<typeof setInterval> | undefined

function refresh() {
  const now = new Date()
  today.value = toFestivalDay(now)
  active.value = resolveActiveFestival(now)
}

/** 供调试与检查脚本读取当前节日，不触发订阅。 */
export function currentFestival(): FestivalId | null {
  return active.value
}

export function useFestival() {
  const route = useRoute()
  watch(() => route.fullPath, refresh)
  let subscribed = false
  onMounted(() => {
    refresh()
    if (!subscribed) {
      subscribed = true
      // 第一个订阅者启动轮询：每分钟检查一次足以覆盖跨日切换，成本可忽略。
      if (subscribers++ === 0) timer = setInterval(refresh, 60_000)
    }
    document.addEventListener('visibilitychange', refresh)
  })
  onBeforeUnmount(() => {
    document.removeEventListener('visibilitychange', refresh)
    if (subscribed) {
      subscribed = false
      if (--subscribers === 0 && timer) {
        clearInterval(timer)
        timer = undefined
      }
    }
  })
  return { festival: readonly(active), today: readonly(today) }
}
