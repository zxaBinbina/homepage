import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'
import type { RoomPlayer, RoomSnapshot } from './types'

/** Count incoming messages by ID, even when the server's 30-message window is full. */
export function useRoomChat(room: Ref<RoomSnapshot | null>, self: Ref<RoomPlayer | undefined>) {
  const chatOpen = ref(false)
  const chatLog = ref<HTMLElement>()
  const unread = ref<string[]>([])
  const preview = ref<{ name: string; text: string } | null>(null)
  const atBottom = ref(true)
  let known = new Set<string>()
  let visible = false
  let observer: IntersectionObserver | undefined
  let previewTimer: ReturnType<typeof setTimeout> | undefined
  const unreadCount = computed(() => unread.value.length)
  function markRead() {
    if (chatOpen.value && visible && atBottom.value && !document.hidden) {
      unread.value = []
      preview.value = null
    }
  }
  function onScroll() {
    const log = chatLog.value
    if (!log) return
    atBottom.value = log.scrollHeight - log.scrollTop - log.clientHeight < 24
    markRead()
  }
  async function showLatest() {
    await nextTick()
    chatLog.value?.scrollTo({ top: chatLog.value.scrollHeight, behavior: 'instant' })
    atBottom.value = true
    markRead()
  }
  async function toggleChat() {
    chatOpen.value = !chatOpen.value
    if (chatOpen.value) {
      await showLatest()
      chatLog.value?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
    }
  }
  watch(
    () => room.value?.code,
    () => {
      known = new Set()
      unread.value = []
      preview.value = null
      chatOpen.value = false
      atBottom.value = true
      clearTimeout(previewTimer)
    },
  )
  watch(
    () => room.value?.chat,
    async (messages) => {
      if (!messages) return
      const fresh = messages.filter((message) => !known.has(message.id))
      known = new Set(messages.map((message) => message.id))
      const incoming = fresh.filter((message) => message.name !== self.value?.name)
      unread.value = [...unread.value, ...incoming.map((message) => message.id)]
      const latest = incoming.at(-1)
      if (latest) {
        preview.value = latest
        clearTimeout(previewTimer)
        previewTimer = setTimeout(() => {
          preview.value = null
        }, 8000)
      }
      if (chatOpen.value && visible && atBottom.value && !document.hidden) await showLatest()
    },
  )
  watch(
    chatLog,
    (log) => {
      observer?.disconnect()
      visible = false
      if (log) observer?.observe(log)
    },
    { flush: 'post' },
  )
  onMounted(() => {
    observer = new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting && entry.intersectionRatio > 0
      markRead()
    })
    if (chatLog.value) observer.observe(chatLog.value)
    document.addEventListener('visibilitychange', markRead)
  })
  onBeforeUnmount(() => {
    observer?.disconnect()
    clearTimeout(previewTimer)
    document.removeEventListener('visibilitychange', markRead)
  })
  return { chatOpen, chatLog, unreadCount, preview, atBottom, onScroll, showLatest, toggleChat }
}
