<script setup lang="ts">
/**
 * 氛围粒子层：按节日切换粒子类型，结构与三层视差保持一致。
 * 远层小而慢、近层大而快；页面隐藏时暂停，减少动态效果时只绘制一次静态帧。
 */
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { FESTIVAL_EFFECTS, FESTIVAL_LOOKS, type AmbientKind, type FestivalId } from './config'
import { gearPath } from './shapes'

const props = defineProps<{ festival: FestivalId }>()

const canvas = ref<HTMLCanvasElement>()

/** layer：0 远、1 中、2 近，决定尺寸与透明度，形成视差。 */
interface Flake {
  x: number
  y: number
  size: number
  vx: number
  vy: number
  sway: number
  phase: number
  alpha: number
  rotation: number
  spin: number
  age: number
  layer: 0 | 1 | 2
  alt: boolean
}

/** 银河星尘：固定位置、只做闪烁，沿斜向星带密集分布。 */
interface Dust {
  x: number
  y: number
  size: number
  alpha: number
  phase: number
  speed: number
  alt: boolean
}

const LAYERS = [
  { size: [1, 1.7], alpha: [0.24, 0.44], weight: 0.5 },
  { size: [2.1, 3.2], alpha: [0.45, 0.66], weight: 0.3 },
  { size: [3.6, 5.2], alpha: [0.6, 0.86], weight: 0.2 },
] as const

/** 各粒子类型的运动特征：雨丝快而直、星星几乎不动、其余缓慢飘落。 */
const MOTION: Record<
  AmbientKind,
  { vy: [number, number]; vx: [number, number]; sway: [number, number]; spin: [number, number] }
> = {
  snow: { vy: [0.18, 0.96], vx: [0, 0], sway: [0.15, 0.55], spin: [-0.012, 0.012] },
  petal: { vy: [0.18, 0.96], vx: [0, 0], sway: [0.15, 0.55], spin: [-0.012, 0.012] },
  rain: { vy: [2.6, 4.8], vx: [-0.9, -0.4], sway: [0, 0], spin: [0, 0] },
  leaf: { vy: [0.3, 1], vx: [0, 0], sway: [0.2, 0.6], spin: [-0.02, 0.02] },
  star: { vy: [0.02, 0.12], vx: [0, 0], sway: [0.02, 0.12], spin: [0, 0] },
  osmanthus: { vy: [0.15, 0.6], vx: [0, 0], sway: [0.12, 0.4], spin: [-0.01, 0.01] },
  chrysanthemum: { vy: [0.2, 0.75], vx: [0, 0], sway: [0.15, 0.5], spin: [-0.015, 0.015] },
  gear: { vy: [0.14, 0.62], vx: [0, 0], sway: [0.08, 0.3], spin: [-0.02, 0.02] },
  confetti: { vy: [0.3, 1.05], vx: [0, 0], sway: [0.2, 0.6], spin: [-0.04, 0.04] },
}

let context: CanvasRenderingContext2D | null = null
let width = 0
let height = 0
let frame = 0
let tick = 0
let flakes: Flake[] = []
let dust: Dust[] = []
let reduced = false
let media: MediaQueryList | undefined
let observer: MutationObserver | undefined
let colors = { main: '#ffffff', alt: '#ffffff' }
let snowflake: Path2D | null = null
let gearShape: Path2D | null = null
let kind: AmbientKind = 'snow'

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
  const motion = MOTION[kind]
  return {
    x: random(0, width),
    y: random(0, height),
    size: random(preset.size[0], preset.size[1]),
    vx: random(motion.vx[0], motion.vx[1]),
    vy: random(motion.vy[0], motion.vy[1]),
    sway: random(motion.sway[0], motion.sway[1]),
    phase: random(0, Math.PI * 2),
    alpha: random(preset.alpha[0], preset.alpha[1]),
    rotation: random(0, Math.PI * 2),
    spin: random(motion.spin[0], motion.spin[1]),
    age: 0,
    layer,
    alt: Math.random() < 0.35,
  }
}

function buildFlakes() {
  kind = FESTIVAL_LOOKS[props.festival].ambient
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
  buildDust()
}

/**
 * 银河星尘：沿「左下 → 右上」的斜带分布，越靠近带中心越密越亮。
 * 仅星点类节日（七夕）生成，其余节日保持空数组。
 */
function buildDust() {
  if (kind !== 'star' || !width) {
    dust = []
    return
  }
  const count =
    width < FESTIVAL_EFFECTS.narrowWidth
      ? FESTIVAL_EFFECTS.galaxy.narrow
      : FESTIVAL_EFFECTS.galaxy.desktop
  const startX = 0
  const startY = height * 0.78
  const endX = width
  const endY = height * 0.1
  const length = Math.hypot(endX - startX, endY - startY)
  const dirX = (endX - startX) / length
  const dirY = (endY - startY) / length
  const band = Math.max(60, height * 0.14)
  dust = Array.from({ length: count }, () => {
    const along = random(0, length)
    // 三次随机相加近似正态分布，使星尘向带中心聚集。
    const spread = (random(-1, 1) + random(-1, 1) + random(-1, 1)) / 3
    const offset = spread * band
    const density = 1 - Math.abs(spread) * 0.8
    return {
      x: startX + dirX * along - dirY * offset,
      y: startY + dirY * along + dirX * offset,
      size: random(0.7, 1.8),
      alpha: random(0.45, 0.95) * density,
      phase: random(0, Math.PI * 2),
      speed: random(0.02, 0.06),
      alt: Math.random() < 0.3,
    }
  })
}

function drawDust(grain: Dust) {
  if (!context) return
  const twinkle = 0.55 + 0.45 * Math.sin(grain.phase + tick * grain.speed)
  context.globalAlpha = grain.alpha * twinkle
  context.fillStyle = grain.alt ? colors.alt : colors.main
  context.beginPath()
  context.arc(grain.x, grain.y, grain.size, 0, Math.PI * 2)
  context.fill()
}

function strokeSnowflake(flake: Flake) {
  if (!context || !snowflake) return
  context.save()
  context.translate(flake.x, flake.y)
  context.rotate(flake.rotation)
  context.scale(flake.size, flake.size)
  // 缩放后的线宽不低于 1.1px，避免近层雪花过细看不清。
  context.lineWidth = Math.max(0.2, 1.1 / flake.size)
  context.stroke(snowflake)
  context.restore()
}

/** 齿轮：实心齿形加中心孔，按粒子尺寸放大后旋转。 */
function fillGear(flake: Flake) {
  if (!context || !gearShape) return
  context.save()
  context.translate(flake.x, flake.y)
  context.rotate(flake.rotation)
  const scale = flake.size * 1.5
  context.scale(scale, scale)
  context.fill(gearShape, 'evenodd')
  context.restore()
}

function draw(flake: Flake) {
  if (!context) return
  context.fillStyle = flake.alt ? colors.alt : colors.main
  context.strokeStyle = context.fillStyle
  context.globalAlpha = flake.alpha
  const far = flake.layer === 0

  if (kind === 'snow') {
    if (far || !snowflake) {
      context.beginPath()
      context.arc(flake.x, flake.y, flake.size, 0, Math.PI * 2)
      context.fill()
    } else {
      strokeSnowflake(flake)
    }
    return
  }

  if (kind === 'rain') {
    // 细雨：固定倾角的短线段，长度随层级变化。
    context.lineWidth = Math.max(0.8, flake.size * 0.32)
    context.beginPath()
    context.moveTo(flake.x, flake.y)
    context.lineTo(flake.x + flake.vx * 3, flake.y + flake.size * 5)
    context.stroke()
    return
  }

  if (kind === 'star') {
    // 星光：亮度随时间起伏，中近层加十字星芒。
    const twinkle = 0.5 + 0.5 * Math.sin(flake.phase + flake.age * 0.05)
    context.globalAlpha = flake.alpha * (0.35 + 0.65 * twinkle)
    context.beginPath()
    context.arc(flake.x, flake.y, flake.size * 0.6, 0, Math.PI * 2)
    context.fill()
    if (!far) {
      context.lineWidth = Math.max(0.8, flake.size * 0.24)
      context.beginPath()
      context.moveTo(flake.x - flake.size * 1.8, flake.y)
      context.lineTo(flake.x + flake.size * 1.8, flake.y)
      context.moveTo(flake.x, flake.y - flake.size * 1.8)
      context.lineTo(flake.x, flake.y + flake.size * 1.8)
      context.stroke()
    }
    return
  }

  if (kind === 'gear') {
    // 齿轮：远层只画圆点，中近层画带中心孔的齿形并缓慢旋转。
    if (far || !gearShape) {
      context.beginPath()
      context.arc(flake.x, flake.y, flake.size, 0, Math.PI * 2)
      context.fill()
    } else {
      fillGear(flake)
    }
    return
  }

  if (kind === 'confetti') {
    // 彩纸屑：矩形纸片边转边翻面，翻面时纵向压缩，模拟飘落的翻转。
    context.save()
    context.translate(flake.x, flake.y)
    context.rotate(flake.rotation)
    context.scale(1, Math.max(0.28, Math.abs(Math.cos(flake.age * 0.05 + flake.phase))))
    context.fillRect(-flake.size * 1.2, -flake.size * 0.6, flake.size * 2.4, flake.size * 1.2)
    context.restore()
    return
  }

  context.save()
  context.translate(flake.x, flake.y)
  context.rotate(flake.rotation)
  if (kind === 'petal') {
    context.beginPath()
    context.ellipse(0, 0, flake.size * 1.5, flake.size * 0.8, 0, 0, Math.PI * 2)
    context.fill()
  } else if (kind === 'leaf') {
    // 粽叶 / 艾草：细长叶片。
    context.beginPath()
    context.ellipse(0, 0, flake.size * 2.4, flake.size * 0.62, 0, 0, Math.PI * 2)
    context.fill()
  } else if (kind === 'osmanthus') {
    // 桂花：四片交叉小瓣。
    for (const angle of [0, Math.PI / 2]) {
      context.save()
      context.rotate(angle)
      context.beginPath()
      context.ellipse(0, 0, flake.size * 1.1, flake.size * 0.5, 0, 0, Math.PI * 2)
      context.fill()
      context.restore()
    }
  } else {
    // 菊花：放射状细长花瓣。
    context.lineWidth = Math.max(0.9, flake.size * 0.3)
    context.beginPath()
    for (let index = 0; index < 8; index++) {
      const angle = (index * Math.PI) / 4
      context.moveTo(0, 0)
      context.lineTo(Math.cos(angle) * flake.size * 1.5, Math.sin(angle) * flake.size * 1.5)
    }
    context.stroke()
  }
  context.restore()
}

function step(flake: Flake) {
  flake.age += 1
  flake.y += flake.vy
  flake.x += flake.vx + Math.sin(flake.phase + flake.age * 0.02) * flake.sway
  flake.rotation += flake.spin
  if (flake.y > height + 16) {
    flake.y = -16
    flake.x = random(0, width)
  }
  if (flake.x < -24) flake.x = width + 24
  if (flake.x > width + 24) flake.x = -24
}

function render() {
  if (!context) return
  tick += 1
  context.clearRect(0, 0, width, height)
  context.lineCap = 'round'
  // 银河星尘先画，作为星带的底；飘动粒子叠在其上。
  for (const grain of dust) drawDust(grain)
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
  gearShape = gearPath()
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
  dust = []
})
</script>

<template>
  <canvas ref="canvas" class="festival-canvas festival-canvas--ambient" aria-hidden="true"></canvas>
</template>
