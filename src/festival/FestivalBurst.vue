<script setup lang="ts">
/**
 * 自动效果与彩蛋层：按节日切换效果类型。
 * 烟花（升空火箭 + 爆炸）、孔明灯、流星、纸鸢、粽子雨、红包雨、菊花绽放、
 * 齿轮升起与礼花纸屑共用一个 Canvas；
 * 页面隐藏时暂停，减少动态效果时不播放任何粒子。
 */
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { FESTIVAL_EFFECTS, FESTIVAL_LOOKS, type FestivalId } from './config'
import { gearPath } from './shapes'

const props = defineProps<{ festival: FestivalId; burst: number }>()

const canvas = ref<HTMLCanvasElement>()

interface Rocket {
  x: number
  y: number
  vx: number
  vy: number
  target: number
  alt: boolean
}

/** kind：0 火花，1 孔明灯，2 流星，3 纸鸢，4 粽子，5 红包，6 菊花瓣，7 齿轮，8 礼花纸屑 */
type ParticleKind = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8

interface Particle {
  kind: ParticleKind
  x: number
  y: number
  vx: number
  vy: number
  alpha: number
  decay: number
  gravity: number
  drag: number
  size: number
  flicker: number
  age: number
  rotation: number
  spin: number
  alt: boolean
}

/** 爆心闪光：只衰减不移动的径向光晕。 */
interface Flash {
  x: number
  y: number
  radius: number
  alpha: number
  decay: number
}

/** 火箭上升时的减速度；初速由目标高度反推，保证在目标处炸开。 */
const ROCKET_DECELERATION = 0.2
const ADDITIVE: Record<ParticleKind, boolean> = {
  0: true,
  1: true,
  2: true,
  3: false,
  4: false,
  5: false,
  6: true,
  7: false,
  8: false,
}

let context: CanvasRenderingContext2D | null = null
let width = 0
let height = 0
let frame = 0
let rockets: Rocket[] = []
let particles: Particle[] = []
let flashes: Flash[] = []
let reduced = false
let mounted = false
let media: MediaQueryList | undefined
let observer: MutationObserver | undefined
let autoTimer: ReturnType<typeof setTimeout> | undefined
let eggTimers: ReturnType<typeof setTimeout>[] = []
let colors = { main: '#ffffff', alt: '#ffffff', accent: '#ffffff' }
let gearShape: Path2D | null = null

const random = (min: number, max: number) => min + Math.random() * (max - min)

function readColors() {
  if (!canvas.value) return
  const style = getComputedStyle(canvas.value)
  colors = {
    main: style.getPropertyValue('--fest-particle').trim() || '#ffffff',
    alt: style.getPropertyValue('--fest-particle-alt').trim() || '#ffffff',
    accent: style.getPropertyValue('--fest-accent').trim() || '#ffffff',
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

function trim() {
  if (particles.length > FESTIVAL_EFFECTS.particleLimit) {
    particles = particles.slice(-FESTIVAL_EFFECTS.particleLimit)
  }
}

/* ── 烟花 ── */

function launchRocket() {
  if (!width || reduced) return
  const startY = height + 12
  // 爆炸点落在首屏上部的留白区；初速按目标高度反推，保证火箭恰好在目标处炸开。
  const target = random(height * 0.1, height * 0.4)
  rockets.push({
    x: random(width * 0.12, width * 0.88),
    y: startY,
    vx: random(-0.6, 0.6),
    vy: -Math.sqrt(2 * ROCKET_DECELERATION * (startY - target)),
    target,
    alt: Math.random() < 0.5,
  })
}

function burstAt(x: number, y: number, alt: boolean) {
  const style = Math.floor(Math.random() * 4)
  const push = (
    count: number,
    speed: [number, number],
    gravity: number,
    drag: number,
    decay: [number, number],
    useAlt: boolean,
  ) => {
    for (let index = 0; index < count; index++) {
      const angle = (index / count) * Math.PI * 2 + random(-0.1, 0.1)
      const velocity = random(speed[0], speed[1])
      particles.push({
        kind: 0,
        x,
        y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity,
        alpha: 1,
        decay: random(decay[0], decay[1]),
        gravity,
        drag,
        size: random(1.4, 2.8),
        flicker: random(0.25, 0.6),
        age: 0,
        rotation: 0,
        spin: 0,
        alt: useAlt,
      })
    }
  }
  if (style === 1) push(60, [4.2, 4.8], 0.03, 0.985, [0.011, 0.016], alt)
  else if (style === 2) push(70, [1.6, 3.8], 0.07, 0.99, [0.006, 0.011], alt)
  else if (style === 3) {
    push(40, [1.8, 2.8], 0.04, 0.985, [0.009, 0.014], !alt)
    push(56, [3.8, 5.6], 0.04, 0.985, [0.009, 0.014], alt)
  } else push(80, [2.6, 6], 0.04, 0.985, [0.009, 0.016], alt)
  // 爆心闪光：短促的径向光晕，提示「炸开」的瞬间。
  flashes.push({ x, y, radius: random(46, 78), alpha: 0.85, decay: 0.055 })
  trim()
}

/* ── 其他效果 ── */

function dropItem(kind: 4 | 5, count: number) {
  for (let index = 0; index < count; index++) {
    particles.push({
      kind,
      x: random(0, width),
      y: -random(10, 220),
      vx: random(-0.7, 0.7),
      vy: random(2.4, 4.6),
      alpha: 0.95,
      decay: 0,
      gravity: 0,
      drag: 1,
      size: kind === 5 ? random(7, 11) : random(8, 12),
      flicker: 0,
      age: 0,
      rotation: random(-0.3, 0.3),
      spin: random(-0.02, 0.02),
      alt: false,
    })
  }
  trim()
}

function releaseLantern(count: number) {
  for (let index = 0; index < count; index++) {
    particles.push({
      kind: 1,
      x: random(width * 0.1, width * 0.9),
      y: height + random(10, 60),
      vx: random(-0.25, 0.25),
      vy: -random(0.9, 1.5),
      alpha: 1,
      decay: 0,
      gravity: 0,
      drag: 1,
      size: random(9, 14),
      flicker: random(0.04, 0.09),
      age: 0,
      rotation: 0,
      spin: 0,
      alt: Math.random() < 0.4,
    })
  }
  trim()
}

function flyKite(count: number) {
  for (let index = 0; index < count; index++) {
    particles.push({
      kind: 3,
      x: random(width * 0.12, width * 0.88),
      y: height + random(10, 80),
      vx: random(-0.5, 0.5),
      vy: -random(1.2, 2),
      alpha: 1,
      decay: 0,
      gravity: 0,
      drag: 1,
      size: random(9, 13),
      flicker: random(0.03, 0.07),
      age: 0,
      rotation: random(-0.2, 0.2),
      spin: random(-0.01, 0.01),
      alt: Math.random() < 0.5,
    })
  }
  trim()
}

function shootMeteor(count: number) {
  for (let index = 0; index < count; index++) {
    particles.push({
      kind: 2,
      x: random(width * 0.1, width * 0.95),
      y: random(-40, height * 0.3),
      vx: -random(4.5, 7),
      vy: random(2.6, 4.2),
      alpha: 1,
      decay: random(0.012, 0.018),
      gravity: 0,
      drag: 1,
      size: random(1.6, 2.6),
      flicker: 0,
      age: 0,
      rotation: 0,
      spin: 0,
      alt: Math.random() < 0.5,
    })
  }
  trim()
}

function bloom(count: number) {
  for (let cluster = 0; cluster < count; cluster++) {
    const x = random(width * 0.16, width * 0.84)
    const y = random(height * 0.12, height * 0.42)
    const petals = 26
    for (let index = 0; index < petals; index++) {
      const angle = (index / petals) * Math.PI * 2
      const velocity = random(1.2, 2.4)
      particles.push({
        kind: 6,
        x,
        y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity,
        alpha: 1,
        decay: random(0.008, 0.013),
        gravity: 0.012,
        drag: 0.96,
        size: random(3.4, 5),
        flicker: 0,
        age: 0,
        rotation: angle,
        spin: 0,
        alt: index % 2 === 0,
      })
    }
    flashes.push({ x, y, radius: random(36, 56), alpha: 0.5, decay: 0.04 })
  }
  trim()
}

/** 劳动节彩蛋：齿轮自底部升起，边转边淡出，停留在页面下半部不进入正文首屏。 */
function spinGears(count: number) {
  for (let index = 0; index < count; index++) {
    particles.push({
      kind: 7,
      x: random(width * 0.1, width * 0.9),
      y: height + random(10, 90),
      vx: random(-0.3, 0.3),
      vy: -random(1.1, 1.9),
      alpha: 1,
      decay: random(0.006, 0.01),
      gravity: 0,
      drag: 1,
      size: random(9, 15),
      flicker: random(0.03, 0.06),
      age: 0,
      rotation: random(0, Math.PI * 2),
      spin: random(0.02, 0.05) * (Math.random() < 0.5 ? -1 : 1),
      alt: Math.random() < 0.5,
    })
  }
  trim()
}

/** 国庆彩蛋：礼花纸屑自顶部飘落，翻转并在中途淡出，不遮住正文。 */
function sprinkleConfetti(count: number) {
  for (let index = 0; index < count; index++) {
    particles.push({
      kind: 8,
      x: random(0, width),
      y: -random(10, 160),
      vx: random(-0.6, 0.6),
      vy: random(1.6, 3.2),
      alpha: 0.95,
      decay: random(0.004, 0.008),
      gravity: 0,
      drag: 1,
      size: random(4, 7),
      flicker: random(0.05, 0.11),
      age: 0,
      rotation: random(0, Math.PI * 2),
      spin: random(-0.06, 0.06),
      alt: Math.random() < 0.5,
    })
  }
  trim()
}

/* ── 自动与彩蛋调度 ── */

function playAuto() {
  const auto = FESTIVAL_LOOKS[props.festival].auto
  if (auto === 'fireworks') launchRocket()
  else if (auto === 'lantern') releaseLantern(1)
  else if (auto === 'meteor') shootMeteor(1)
}

function playEgg() {
  const egg = FESTIVAL_LOOKS[props.festival].egg
  if (egg === 'fireworks' || egg === 'packets' || egg === 'celebration') {
    for (let index = 0; index < FESTIVAL_EFFECTS.fireworkSalvo; index++) {
      eggTimers.push(setTimeout(launchRocket, index * 190))
    }
    if (egg === 'packets') dropItem(5, FESTIVAL_EFFECTS.redPacketCount)
    if (egg === 'celebration') sprinkleConfetti(FESTIVAL_EFFECTS.confettiCount)
  } else if (egg === 'kite') flyKite(FESTIVAL_EFFECTS.kiteCount)
  else if (egg === 'zongzi') dropItem(4, FESTIVAL_EFFECTS.zongziCount)
  else if (egg === 'meteor') shootMeteor(FESTIVAL_EFFECTS.meteorCount)
  else if (egg === 'lantern') releaseLantern(FESTIVAL_EFFECTS.lanternCount)
  else if (egg === 'blossom') bloom(FESTIVAL_EFFECTS.blossomCount)
  else if (egg === 'gear') spinGears(FESTIVAL_EFFECTS.gearCount)
}

function schedule() {
  if (!mounted || reduced || document.hidden || autoTimer) return
  const [min, max] = FESTIVAL_EFFECTS.autoInterval
  autoTimer = setTimeout(
    () => {
      autoTimer = undefined
      playAuto()
      schedule()
    },
    random(min, max),
  )
}

function clearTimers() {
  if (autoTimer) clearTimeout(autoTimer)
  autoTimer = undefined
  for (const timer of eggTimers) clearTimeout(timer)
  eggTimers = []
}

/* ── 绘制 ── */

function drawSpark(particle: Particle) {
  if (!context) return
  // 闪烁：亮度随时间轻微起伏，接近燃尽时自然变暗。
  const twinkle = 0.62 + 0.38 * Math.sin(particle.age * particle.flicker)
  const alpha = Math.max(0, Math.min(1, particle.alpha * twinkle))
  context.fillStyle = particle.alt ? colors.alt : colors.main
  // 外圈柔光让火花在深浅背景上都更容易辨认。
  context.globalAlpha = alpha * 0.26
  context.beginPath()
  context.arc(particle.x, particle.y, particle.size * 2.6, 0, Math.PI * 2)
  context.fill()
  context.globalAlpha = alpha
  context.beginPath()
  context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2)
  context.fill()
}

function drawLantern(particle: Particle) {
  if (!context) return
  const sway = Math.sin(particle.age * particle.flicker) * 4
  const x = particle.x + sway
  context.globalAlpha = 0.28
  context.fillStyle = colors.main
  context.beginPath()
  context.arc(x, particle.y, particle.size * 2.2, 0, Math.PI * 2)
  context.fill()
  context.globalAlpha = 0.95
  context.fillStyle = particle.alt ? colors.alt : colors.main
  context.beginPath()
  context.ellipse(x, particle.y, particle.size * 0.72, particle.size, 0, 0, Math.PI * 2)
  context.fill()
  context.globalAlpha = 0.8
  context.fillStyle = colors.accent
  context.fillRect(
    x - particle.size * 0.34,
    particle.y + particle.size * 0.82,
    particle.size * 0.68,
    2,
  )
}

function drawMeteor(particle: Particle) {
  if (!context) return
  const alpha = Math.max(0, Math.min(1, particle.alpha))
  context.strokeStyle = particle.alt ? colors.alt : colors.main
  context.lineCap = 'round'
  context.globalAlpha = alpha * 0.35
  context.lineWidth = particle.size * 1.4
  context.beginPath()
  context.moveTo(particle.x, particle.y)
  context.lineTo(particle.x - particle.vx * 9, particle.y - particle.vy * 9)
  context.stroke()
  context.globalAlpha = alpha
  context.fillStyle = context.strokeStyle
  context.beginPath()
  context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2)
  context.fill()
}

function drawKite(particle: Particle) {
  if (!context) return
  const sway = Math.sin(particle.age * particle.flicker) * 6
  context.save()
  context.translate(particle.x + sway, particle.y)
  context.rotate(particle.rotation + Math.sin(particle.age * particle.flicker) * 0.12)
  context.globalAlpha = 0.95
  context.fillStyle = particle.alt ? colors.alt : colors.main
  context.beginPath()
  context.moveTo(0, -particle.size)
  context.lineTo(particle.size * 0.72, 0)
  context.lineTo(0, particle.size)
  context.lineTo(-particle.size * 0.72, 0)
  context.closePath()
  context.fill()
  // 尾线：向下方飘动。
  context.strokeStyle = colors.accent
  context.lineWidth = 1
  context.globalAlpha = 0.7
  context.beginPath()
  context.moveTo(0, particle.size)
  context.quadraticCurveTo(particle.size * 0.5, particle.size * 1.9, 0, particle.size * 2.8)
  context.stroke()
  context.restore()
}

function drawItem(particle: Particle) {
  if (!context) return
  context.save()
  context.translate(particle.x, particle.y)
  context.rotate(particle.rotation)
  context.globalAlpha = particle.alpha
  const size = particle.size
  if (particle.kind === 5) {
    // 红包：红色封身 + 顶部金色封口。
    context.fillStyle = colors.alt
    context.fillRect(-size * 0.7, -size * 0.9, size * 1.4, size * 1.8)
    context.fillStyle = colors.accent
    context.fillRect(-size * 0.7, -size * 0.9, size * 1.4, size * 0.42)
  } else {
    // 粽子：三角粽形 + 绑绳。
    context.fillStyle = colors.main
    context.beginPath()
    context.moveTo(0, -size)
    context.lineTo(size * 0.95, size * 0.75)
    context.lineTo(-size * 0.95, size * 0.75)
    context.closePath()
    context.fill()
    context.strokeStyle = colors.accent
    context.lineWidth = 1.4
    context.beginPath()
    context.moveTo(-size * 0.45, -size * 0.1)
    context.lineTo(size * 0.45, -size * 0.1)
    context.stroke()
  }
  context.restore()
}

function drawPetal(particle: Particle) {
  if (!context) return
  context.save()
  context.translate(particle.x, particle.y)
  context.rotate(particle.rotation)
  context.globalAlpha = Math.max(0, Math.min(1, particle.alpha))
  context.fillStyle = particle.alt ? colors.alt : colors.main
  context.beginPath()
  context.ellipse(0, 0, particle.size * 1.5, particle.size * 0.5, 0, 0, Math.PI * 2)
  context.fill()
  context.restore()
}

/** 劳动节齿轮：与角饰、氛围粒子共用同一齿形，按粒子尺寸放大后旋转。 */
function drawGear(particle: Particle) {
  if (!context || !gearShape) return
  context.save()
  context.translate(particle.x, particle.y)
  context.rotate(particle.rotation)
  context.scale(particle.size, particle.size)
  context.globalAlpha = Math.max(0, Math.min(1, particle.alpha)) * 0.92
  context.fillStyle = particle.alt ? colors.alt : colors.main
  context.fill(gearShape, 'evenodd')
  context.restore()
}

/** 国庆礼花纸屑：矩形纸片翻转下落，翻面时纵向压缩。 */
function drawConfetti(particle: Particle) {
  if (!context) return
  context.save()
  context.translate(particle.x, particle.y)
  context.rotate(particle.rotation)
  context.scale(1, Math.max(0.3, Math.abs(Math.cos(particle.age * particle.flicker))))
  context.globalAlpha = Math.max(0, Math.min(1, particle.alpha))
  context.fillStyle = particle.alt ? colors.alt : colors.main
  context.fillRect(-particle.size, -particle.size * 0.5, particle.size * 2, particle.size)
  context.restore()
}

function drawFlash(flash: Flash) {
  if (!context) return
  const gradient = context.createRadialGradient(flash.x, flash.y, 0, flash.x, flash.y, flash.radius)
  gradient.addColorStop(0, colors.main)
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0)')
  context.globalAlpha = Math.max(0, flash.alpha)
  context.fillStyle = gradient
  context.beginPath()
  context.arc(flash.x, flash.y, flash.radius, 0, Math.PI * 2)
  context.fill()
}

function step(particle: Particle) {
  particle.age += 1
  particle.x += particle.vx
  particle.y += particle.vy
  if (particle.kind === 0 || particle.kind === 6) {
    particle.vy += particle.gravity
    particle.vx *= particle.drag
    particle.vy *= particle.drag
    particle.alpha -= particle.decay
  } else if (particle.kind === 2) {
    particle.alpha -= particle.decay
  } else if (particle.kind === 4 || particle.kind === 5) {
    particle.rotation += particle.spin
  } else if (particle.kind === 7 || particle.kind === 8) {
    // 齿轮与礼花纸屑：自转并逐渐淡出，纸屑额外左右飘动。
    particle.rotation += particle.spin
    particle.alpha -= particle.decay
    if (particle.kind === 8) particle.x += Math.sin(particle.age * particle.flicker) * 0.6
  }
}

function alive(particle: Particle): boolean {
  if (
    particle.kind === 0 ||
    particle.kind === 2 ||
    particle.kind === 6 ||
    particle.kind === 7 ||
    particle.kind === 8
  ) {
    return particle.alpha > 0
  }
  if (particle.kind === 1 || particle.kind === 3) return particle.y > -80
  return particle.y < height + 40
}

function render() {
  if (!context) return
  // 先整体减淡上一帧，形成拖尾；destination-out 保持画布透明，不污染页面背景。
  context.globalCompositeOperation = 'destination-out'
  context.fillStyle = 'rgba(0, 0, 0, 0.15)'
  context.fillRect(0, 0, width, height)
  // 发光类粒子使用加法混合，重叠处更亮；实体形状稍后用正常混合绘制。
  context.globalCompositeOperation = 'lighter'

  rockets = rockets.filter((rocket) => {
    rocket.x += rocket.vx
    rocket.y += rocket.vy
    rocket.vy += ROCKET_DECELERATION
    if (rocket.y <= rocket.target) burstAt(rocket.x, rocket.y, rocket.alt)
    return rocket.y > rocket.target
  })
  for (const rocket of rockets) {
    context.globalAlpha = 0.35
    context.fillStyle = rocket.alt ? colors.alt : colors.main
    context.beginPath()
    context.arc(rocket.x, rocket.y, 4.2, 0, Math.PI * 2)
    context.fill()
    context.globalAlpha = 1
    context.beginPath()
    context.arc(rocket.x, rocket.y, 2, 0, Math.PI * 2)
    context.fill()
  }

  flashes = flashes.filter((flash) => flash.alpha > 0)
  for (const flash of flashes) {
    flash.alpha -= flash.decay
    drawFlash(flash)
  }

  particles = particles.filter(alive)
  const solid: Particle[] = []
  for (const particle of particles) {
    step(particle)
    if (ADDITIVE[particle.kind]) {
      if (particle.kind === 0) drawSpark(particle)
      else if (particle.kind === 1) drawLantern(particle)
      else if (particle.kind === 2) drawMeteor(particle)
      else drawPetal(particle)
    } else {
      solid.push(particle)
    }
  }
  context.globalCompositeOperation = 'source-over'
  for (const particle of solid) {
    if (particle.kind === 3) drawKite(particle)
    else if (particle.kind === 7) drawGear(particle)
    else if (particle.kind === 8) drawConfetti(particle)
    else drawItem(particle)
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

function reset() {
  rockets = []
  particles = []
  flashes = []
}

function sync() {
  if (reduced || document.hidden) {
    stop()
    if (reduced) {
      reset()
      context?.clearRect(0, 0, width, height)
    }
    if (document.hidden) clearTimers()
    return
  }
  if (!frame) loop()
  schedule()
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
}

function onThemeChange() {
  readColors()
}

watch(
  () => props.festival,
  () => {
    reset()
    clearTimers()
    readColors()
    schedule()
  },
)

watch(
  () => props.burst,
  (value) => {
    if (value <= 0 || reduced) return
    playEgg()
  },
)

onMounted(() => {
  mounted = true
  gearShape = gearPath()
  media = window.matchMedia('(prefers-reduced-motion: reduce)')
  reduced = media.matches
  media.addEventListener('change', onMotionChange)
  resize()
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
  mounted = false
  stop()
  clearTimers()
  media?.removeEventListener('change', onMotionChange)
  document.removeEventListener('visibilitychange', onVisibility)
  window.removeEventListener('resize', onResize)
  observer?.disconnect()
  reset()
})
</script>

<template>
  <canvas ref="canvas" class="festival-canvas festival-canvas--burst" aria-hidden="true"></canvas>
</template>
