<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { FooterPondScene } from '../footer/pond'

const root = ref<HTMLElement>()
const canvas = ref<HTMLCanvasElement>()
const ready = ref(false)
const reduced = ref(false)
let scene: FooterPondScene | undefined
let context: CanvasRenderingContext2D | null = null
let media: MediaQueryList | undefined
let resizeObserver: ResizeObserver | undefined
let intersectionObserver: IntersectionObserver | undefined
let themeObserver: MutationObserver | undefined
let visible = false
let active = false
let frame = 0
let previousTime = 0
let airSpace = 0
let pointer: { x: number; y: number } | undefined
let press: { x: number; y: number } | undefined

function moving() {
  return active && visible && !document.hidden && !reduced.value
}
function drawing() {
  const documentRoot = document.documentElement
  return (
    active &&
    visible &&
    !document.hidden &&
    (moving() ||
      documentRoot.hasAttribute('data-theme-transitioning') ||
      documentRoot.getAnimations().some((animation) => animation instanceof CSSTransition))
  )
}
function draw() {
  if (!active || !root.value || !canvas.value || !context || !scene) return
  const surface = getComputedStyle(root.value)
  const paint = getComputedStyle(canvas.value)
  scene.draw(context, {
    air: paint.getPropertyValue('--bg').trim(),
    water: surface.color,
    fish: surface.getPropertyValue('--blue').trim(),
    underwaterFish: paint.color,
  })
}
function render(time: number) {
  frame = 0
  if (!active || !visible || document.hidden) return
  if (moving()) scene?.step(previousTime ? (time - previousTime) / 1000 : 1 / 60)
  previousTime = time
  draw()
  if (drawing()) frame = requestAnimationFrame(render)
}
function syncAnimation() {
  if (frame) cancelAnimationFrame(frame)
  frame = 0
  previousTime = 0
  if (!active) return
  if (visible && !document.hidden) draw()
  // Static theme colors can settle after the mutation callback; repaint once next frame.
  if (ready.value && visible && !document.hidden) frame = requestAnimationFrame(render)
}
function resize() {
  const element = canvas.value
  const container = root.value
  if (!element || !container) return
  const width = container.clientWidth
  airSpace = parseFloat(getComputedStyle(container).getPropertyValue('--space-2xl')) || 32
  const height = container.clientHeight + airSpace
  if (!width || !height) return
  const ratio = Math.min(devicePixelRatio || 1, 2)
  element.width = Math.round(width * ratio)
  element.height = Math.round(height * ratio)
  context = element.getContext('2d')
  if (!context) return
  context.setTransform(ratio, 0, 0, ratio, 0, 0)
  if (scene) scene.resize(width, height, airSpace)
  else scene = new FooterPondScene(width, height, airSpace)
  if (reduced.value) scene.settle()
  ready.value = true
  draw()
  syncAnimation()
}
function motionChange() {
  reduced.value = Boolean(media?.matches)
  if (reduced.value) scene?.settle()
  syncAnimation()
}
function position(event: PointerEvent) {
  const bounds = root.value!.getBoundingClientRect()
  return { x: event.clientX - bounds.left, y: event.clientY - bounds.top + airSpace }
}
function pointerMove(event: PointerEvent) {
  if (!moving() || !scene || event.pointerType !== 'mouse') return
  const next = position(event)
  if (Math.abs(next.y - scene.surfaceY) < 12) {
    const delta = pointer ? (next.y - pointer.y) * 1.2 : 6
    scene.ripple(next.x, Math.abs(delta) < 3 ? 6 : Math.max(-22, Math.min(22, delta)))
  }
  pointer = next
}
function pointerDown(event: PointerEvent) {
  if (event.isPrimary && event.button === 0) press = position(event)
}
function pointerUp(event: PointerEvent) {
  const start = press
  press = undefined
  if (!start || !moving() || !scene) return
  const end = position(event)
  if (Math.hypot(end.x - start.x, end.y - start.y) <= 8) scene.jump(end.x)
}
function resetPointer() {
  pointer = press = undefined
}
onMounted(() => {
  active = true
  media = matchMedia('(prefers-reduced-motion: reduce)')
  reduced.value = media.matches
  media.addEventListener('change', motionChange)
  resize()
  resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(root.value!)
  intersectionObserver = new IntersectionObserver(([entry]) => {
    visible = Boolean(entry?.isIntersecting)
    syncAnimation()
  })
  intersectionObserver.observe(root.value!)
  themeObserver = new MutationObserver(syncAnimation)
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme', 'data-palette', 'data-theme-transitioning'],
  })
  document.addEventListener('visibilitychange', syncAnimation)
})
onBeforeUnmount(() => {
  active = false
  if (frame) cancelAnimationFrame(frame)
  resizeObserver?.disconnect()
  intersectionObserver?.disconnect()
  themeObserver?.disconnect()
  media?.removeEventListener('change', motionChange)
  document.removeEventListener('visibilitychange', syncAnimation)
})
</script>

<template>
  <div
    ref="root"
    class="footer-pond"
    @pointermove.passive="pointerMove"
    @pointerdown.passive="pointerDown"
    @pointerup.passive="pointerUp"
    @pointerleave="resetPointer"
    @pointercancel="resetPointer"
  >
    <svg
      v-if="!ready"
      class="footer-pond-fallback"
      viewBox="0 0 1200 64"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path d="M0 38Q150 36 300 38T600 38T900 38T1200 38V64H0Z" fill="var(--footer-water)" />
      <path
        d="M320 52q-10-6-20-1l-7-4v10l7-4q10 5 20-1ZM860 54q10-6 20-1l7-4v10l-7-4q-10 5-20-1Z"
        fill="var(--blue)"
        opacity="0.5"
      />
    </svg>
    <canvas v-show="ready" ref="canvas" class="footer-pond-canvas" aria-hidden="true"></canvas>
  </div>
</template>
