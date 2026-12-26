<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useTheme } from '../composables/useTheme'

const { palette } = useTheme()
const cursorDirectory = computed(() => `/cursors/${palette.value}`)
const position = ref({ x: 0, y: 0 })
const visible = ref(false)
const animated = ref(true)
const cursorReady = ref(false)
const cursor = ref<HTMLImageElement>()
let media: MediaQueryList | undefined
let observer: MutationObserver | undefined
let pointerPosition = { x: 0, y: 0 }
let frame = 0
let layerChanged = false

function raiseCursor() {
  const element = cursor.value
  if (!visible.value || !element?.isConnected || !element.showPopover) return
  // z-index cannot cover native dialogs/popovers. Reopen this manual popover
  // after a new top-layer surface opens, without dismissing it or taking focus.
  if (element.matches(':popover-open')) element.hidePopover()
  element.showPopover()
}

watch(cursor, raiseCursor, { flush: 'post' })

function queuePointerUpdate() {
  if (!frame) frame = requestAnimationFrame(flushPointer)
}

function onLayerToggle(event: Event) {
  const target = event.target
  if (target instanceof Element && target !== cursor.value && target.matches('dialog, [popover]')) {
    layerChanged = true
    queuePointerUpdate()
  }
}

function syncBusyCursor(target: EventTarget | null) {
  const overBusyArea =
    target instanceof Element && Boolean(target.closest('[aria-busy="true"], .is-loading'))
  visible.value = overBusyArea && cursorReady.value
  document.body.classList.toggle('has-animated-busy-cursor', visible.value)
}

function flushPointer() {
  frame = 0
  position.value = pointerPosition
  syncBusyCursor(document.elementFromPoint(pointerPosition.x, pointerPosition.y))
  if (layerChanged) {
    layerChanged = false
    raiseCursor()
  }
}

function onPointerMove(event: PointerEvent) {
  if (event.pointerType !== 'mouse') return
  pointerPosition = { x: event.clientX, y: event.clientY }
  // Batch the reactive update and the elementFromPoint read into one frame.
  queuePointerUpdate()
}

function onMotionChange(event: MediaQueryListEvent) {
  animated.value = !event.matches
}

function preloadBusyCursor() {
  const directory = cursorDirectory.value
  const gif = new Image()
  const png = new Image()
  gif.src = `${directory}/busy.gif`
  png.src = `${directory}/busy.png`
  Promise.allSettled([gif.decode(), png.decode()]).then((results) => {
    if (directory !== cursorDirectory.value) return
    animated.value = !media?.matches && results[0]?.status !== 'rejected'
    cursorReady.value = results.some((result) => result.status === 'fulfilled')
    if (cursorReady.value)
      syncBusyCursor(document.elementFromPoint(pointerPosition.x, pointerPosition.y))
  })
}

watch(cursorDirectory, () => {
  cursorReady.value = false
  syncBusyCursor(document.elementFromPoint(pointerPosition.x, pointerPosition.y))
  if (media) preloadBusyCursor()
})

onMounted(() => {
  media = window.matchMedia('(prefers-reduced-motion: reduce)')
  animated.value = !media.matches
  media.addEventListener('change', onMotionChange)
  preloadBusyCursor()
  document.addEventListener('pointermove', onPointerMove, { passive: true })
  document.addEventListener('toggle', onLayerToggle, true)
  observer = new MutationObserver((records) => {
    const surfaceChanged = records.some((record) => {
      if (record.attributeName === 'open' && record.target instanceof HTMLDialogElement) return true
      if (record.type !== 'childList') return false
      return [...record.addedNodes, ...record.removedNodes].some(
        (node) =>
          node instanceof Element &&
          node !== cursor.value &&
          (node.matches('dialog[open], [popover], [aria-busy="true"], .is-loading') ||
            node.querySelector('dialog[open], [popover], [aria-busy="true"], .is-loading')),
      )
    })
    if (surfaceChanged) layerChanged = true
    const busyStateChanged = records.some((record) => {
      if (record.attributeName === 'aria-busy') return true
      const target = record.target
      return (
        target instanceof Element &&
        (target.classList.contains('is-loading') ||
          (record.oldValue || '').split(/\s+/).includes('is-loading'))
      )
    })
    if (busyStateChanged || surfaceChanged) queuePointerUpdate()
  })
  observer.observe(document.body, {
    attributes: true,
    attributeFilter: ['aria-busy', 'class', 'open'],
    attributeOldValue: true,
    subtree: true,
    childList: true,
  })
})

onBeforeUnmount(() => {
  if (frame) cancelAnimationFrame(frame)
  observer?.disconnect()
  media?.removeEventListener('change', onMotionChange)
  document.removeEventListener('pointermove', onPointerMove)
  document.removeEventListener('toggle', onLayerToggle, true)
  document.body.classList.remove('has-animated-busy-cursor')
})
</script>

<template>
  <Teleport to="body">
    <img
      v-if="visible"
      ref="cursor"
      popover="manual"
      class="animated-busy-cursor"
      :src="`${cursorDirectory}/${animated ? 'busy.gif' : 'busy.png'}`"
      alt=""
      aria-hidden="true"
      decoding="async"
      :style="{ transform: `translate3d(${position.x - 16}px, ${position.y - 16}px, 0)` }"
    />
  </Teleport>
</template>

<style scoped>
.animated-busy-cursor {
  position: fixed;
  inset: auto;
  top: 0;
  left: 0;
  z-index: 2147483647;
  width: 32px;
  height: 32px;
  max-width: none;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  pointer-events: none;
}
.animated-busy-cursor::backdrop {
  display: none;
}
</style>
