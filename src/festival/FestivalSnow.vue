<script setup lang="ts">
/**
 * 氛围粒子层：元旦为三层视差的六角雪花，春节为飘落花瓣与金箔。
 * 远层小而慢、近层大而快；页面隐藏时暂停，减少动态效果时只绘制一次静态帧。
 */
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { FESTIVAL_EFFECTS, type FestivalId } from './config'

const props = defineProps<{ festival: FestivalId }>()

const canvas = ref<HTMLCanvasElement>()

/** layer：0 远、1 中、2 近，决定尺寸、速度与透明度，形成视差。 */
interface Flake {
  x: number
  y: number
  size: number
  vy: number
  sway: number
  phase: number
  alpha: number
  rotation: number
  spin: number
  layer: 0 | 1 | 2
  alt: boolean
}

const LAYERS = [
  { size: [1, 1.7], vy: [0.18, 0.36], alpha: [0.24, 0.44], weight: 0.5 },
  { size: [2.1, 3.2], vy: [0.36, 0.62], alpha: [0.45, 0.66], weight: 0.3 },
  { size: [3.6, 5.2], vy: [0.62, 0.96], alpha: [0.6, 0.86], weight: 0.2 },
] as const

let context: CanvasRenderingContext2D | null = null
let width = 0
let height = 0
let frame = 0
let flakes: Flake[] = []
let reduced = false
let media: MediaQueryList | undefined
let observer: MutationObserver | undefined
let colors = { main: '#ffffff', alt: '#ffffff' }
let snowflake: Path2D | null = null

const random = (min: number, max: number) => min + Math.random() * (max - min)

/** 单位半径的六角雪花：三条主轴加两端分叉，绘制时按粒子尺寸缩放。 */
function buildSnowflake(): Path2D | null {
  if (typeof Path2D === 'undefined') return null
  const path = new Path2D()
  for (let index = 0; index < 3; index++) {
    const angle = (index * Math.PI) / 3
    path.moveTo(-Math.cos(angle), -Math.sin(angle))
    path.lineTo(Math.cos(angle), Math.sin(angle))
  }
  for (let index = 0; index < 6; index++) {
    const angle = (index * Math.PI) / 3
    const baseX = Math.cos(angle) * 0.58
    const baseY = Math.sin(angle) * 0.58
    for (const side of [-1, 1]) {
      const branch = angle + (side * Math.PI) / 4
      path.moveTo(baseX, baseY)
      path.lineTo(baseX + Math.cos(branch) * 0.42, baseY + Math.sin(branch) * 0.42)
    }
  }
  return path
}

function readColors() {
  if (!canvas.value) return
  const style = getComputedStyle(canvas.value)
  colors = {
    main: style.getPropertyValue('--fest-particle').trim() || '#ffffff',
    alt: style.getPropertyValue('--fest-particle-alt').trim() || '#ffffff',
  }
}

function resize() {
  const element = canvas.value
  if (!element) return
  width = window.innerWidth
  height = window.innerHeight
  const ratio = Math.min(window.devicePixelRatio || 1, 2)
  element.width = Math.round(width * ratio)
  element.height = Math.round(height * ratio)
  context = element.getContext('2d')
  context?.setTransform(ratio, 0, 0, ratio, 0, 0)
}

function createFlake(layer: 0 | 1 | 2): Flake {
  const preset = LAYERS[layer]!
  return {
    x: random(0, width),
    y: random(0, height),
    size: random(preset.size[0], preset.size[1]),
    vy: random(preset.vy[0], preset.vy[1]),
    sway: random(0.15, 0.55),
    phase: random(0, Math.PI * 2),
    alpha: random(preset.alpha[0], preset.alpha[1]),
    rotation: random(0, Math.PI * 2),
    spin: random(-0.012, 0.012),
    layer,
    alt: Math.random() < 0.35,
  }
}

function buildFlakes() {
  const count =
    width < FESTIVAL_EFFECTS.narrowWidth
      ? FESTIVAL_EFFECTS.ambient.narrow
      : FESTIVAL_EFFECTS.ambient.desktop
  const layers: (0 | 1 | 2)[] = []
  for (let index = 0; index < count; index++) {
    const roll = Math.random()
    layers.push(roll < LAYERS[0].weight ? 0 : roll < LAYERS[0].weight + LAYERS[1].weight ? 1 : 2)
  }
  flakes = layers.map(createFlake)
}

function draw(flake: Flake) {
  if (!context) return
  context.globalAlpha = flake.alpha
  context.fillStyle = flake.alt ? colors.alt : colors.main
  context.strokeStyle = context.fillStyle
  const spring = props.festival === 'spring-festival'
  // 远层与春节花瓣用简单形状，中近层元旦雪花用六角形。
  if (spring || flake.layer === 0 || !snowflake) {
    if (spring) {
      context.save()
      context.translate(flake.x, flake.y)
      context.rotate(flake.rotation)
      context.beginPath()
      context.ellipse(0, 0, flake.size * 1.5, flake.size * 0.8, 0, 0, Math.PI * 2)
      context.fill()
      context.restore()
    } else {
      context.beginPath()
      context.arc(flake.x, flake.y, flake.size, 0, Math.PI * 2)
      context.fill()
    }
    return
  }
  context.save()
  context.translate(flake.x, flake.y)
  context.rotate(flake.rotation)
  context.scale(flake.size, flake.size)
  // 缩放后的线宽不低于 1.1px，避免近层雪花过细看不清。
  context.lineWidth = Math.max(0.2, 1.1 / flake.size)
  context.stroke(snowflake)
  context.restore()
}

function step(flake: Flake) {
  flake.y += flake.vy
  flake.x += Math.sin(flake.phase + flake.y * 0.012) * flake.sway
  flake.rotation += flake.spin
  if (flake.y > height + 12) {
    flake.y = -12
    flake.x = random(0, width)
  }
  if (flake.x < -16) flake.x = width + 16
  if (flake.x > width + 16) flake.x = -16
}

function render() {
  if (!context) return
  context.clearRect(0, 0, width, height)
  context.lineCap = 'round'
  for (const flake of flakes) {
    step(flake)
    draw(flake)
  }
  context.globalAlpha = 1
}

function loop() {
  frame = requestAnimationFrame(loop)
  render()
}

function stop() {
  if (frame) cancelAnimationFrame(frame)
  frame = 0
}

function sync() {
  if (reduced || document.hidden) {
    stop()
    if (reduced) render()
    return
  }
  if (!frame) loop()
}

function onMotionChange(event: MediaQueryListEvent) {
  reduced = event.matches
  sync()
}

function onVisibility() {
  sync()
}

function onResize() {
  resize()
  buildFlakes()
  if (reduced) render()
}

function onThemeChange() {
  readColors()
  if (reduced) render()
}

watch(
  () => props.festival,
  () => {
    buildFlakes()
    readColors()
    if (reduced) render()
  },
)

onMounted(() => {
  snowflake = buildSnowflake()
  media = window.matchMedia('(prefers-reduced-motion: reduce)')
  reduced = media.matches
  media.addEventListener('change', onMotionChange)
  resize()
  buildFlakes()
  readColors()
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('resize', onResize, { passive: true })
  observer = new MutationObserver(onThemeChange)
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme', 'data-palette'],
  })
  sync()
})

onBeforeUnmount(() => {
  stop()
  media?.removeEventListener('change', onMotionChange)
  document.removeEventListener('visibilitychange', onVisibility)
  window.removeEventListener('resize', onResize)
  observer?.disconnect()
  flakes = []
})
</script>

<template>
  <canvas ref="canvas" class="festival-canvas festival-canvas--snow" aria-hidden="true"></canvas>
</template>
