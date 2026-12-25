<script setup lang="ts">
/**
 * 烟花层：自动间歇燃放，彩蛋触发时连发齐放；春节彩蛋额外落下红包雨。
 * 火箭升空到目标高度后炸开，粒子带重力、阻力、闪烁与拖尾；
 * 页面隐藏时暂停，减少动态效果时不播放任何粒子。
 */
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { FESTIVAL_EFFECTS, type FestivalId } from './config'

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

/** kind：0 火花，2 红包 */
interface Spark {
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
  kind: 0 | 2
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

let context: CanvasRenderingContext2D | null = null
let width = 0
let height = 0
let frame = 0
let rockets: Rocket[] = []
let sparks: Spark[] = []
let flashes: Flash[] = []
let reduced = false
let mounted = false
let media: MediaQueryList | undefined
let observer: MutationObserver | undefined
let autoTimer: ReturnType<typeof setTimeout> | undefined
let salvoTimers: ReturnType<typeof setTimeout>[] = []
let colors = { main: '#ffffff', alt: '#ffffff', accent: '#ffffff' }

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

function launch() {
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
      sparks.push({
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
        kind: 0,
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
  if (sparks.length > FESTIVAL_EFFECTS.particleLimit) {
    sparks = sparks.slice(-FESTIVAL_EFFECTS.particleLimit)
  }
}

function rainPackets() {
  for (let index = 0; index < FESTIVAL_EFFECTS.redPacketCount; index++) {
    sparks.push({
      x: random(0, width),
      y: -random(10, 220),
      vx: random(-0.7, 0.7),
      vy: random(2.4, 4.6),
      alpha: 0.95,
      decay: 0,
      gravity: 0,
      drag: 1,
      size: random(7, 11),
      flicker: 0,
      age: 0,
      rotation: random(-0.3, 0.3),
      spin: random(-0.02, 0.02),
      alt: false,
      kind: 2,
    })
  }
}

function stepRocket(rocket: Rocket) {
  rocket.x += rocket.vx
  rocket.y += rocket.vy
  rocket.vy += ROCKET_DECELERATION
  if (rocket.y <= rocket.target) burstAt(rocket.x, rocket.y, rocket.alt)
}

function drawSpark(spark: Spark) {
  if (!context) return
  if (spark.kind === 0) {
    // 闪烁：亮度随时间轻微起伏，接近燃尽时自然变暗。
    const twinkle = 0.62 + 0.38 * Math.sin(spark.age * spark.flicker)
    const alpha = Math.max(0, Math.min(1, spark.alpha * twinkle))
    context.fillStyle = spark.alt ? colors.alt : colors.main
    // 外圈柔光让火花在深浅背景上都更容易辨认。
    context.globalAlpha = alpha * 0.26
    context.beginPath()
    context.arc(spark.x, spark.y, spark.size * 2.6, 0, Math.PI * 2)
    context.fill()
    context.globalAlpha = alpha
    context.beginPath()
    context.arc(spark.x, spark.y, spark.size, 0, Math.PI * 2)
    context.fill()
    return
  }
  context.globalAlpha = spark.alpha
  context.save()
  context.translate(spark.x, spark.y)
  context.rotate(spark.rotation)
  context.fillStyle = colors.alt
  context.fillRect(-spark.size * 0.7, -spark.size * 0.9, spark.size * 1.4, spark.size * 1.8)
  context.fillStyle = colors.accent
  context.fillRect(-spark.size * 0.7, -spark.size * 0.9, spark.size * 1.4, spark.size * 0.42)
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

function render() {
  if (!context) return
  // 先整体减淡上一帧，形成拖尾；destination-out 保持画布透明，不污染页面背景。
  context.globalCompositeOperation = 'destination-out'
  context.fillStyle = 'rgba(0, 0, 0, 0.15)'
  context.fillRect(0, 0, width, height)
  // 火花与闪光使用加法混合，重叠处更亮，接近真实烟花观感。
  context.globalCompositeOperation = 'lighter'

  rockets = rockets.filter((rocket) => {
    stepRocket(rocket)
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

  sparks = sparks.filter((spark) => (spark.kind === 2 ? spark.y < height + 40 : spark.alpha > 0))
  const packets: Spark[] = []
  for (const spark of sparks) {
    spark.age += 1
    spark.x += spark.vx
    spark.y += spark.vy
    if (spark.kind === 0) {
      spark.vy += spark.gravity
      spark.vx *= spark.drag
      spark.vy *= spark.drag
      spark.alpha -= spark.decay
      drawSpark(spark)
    } else {
      spark.rotation += spark.spin
      packets.push(spark)
    }
  }
  // 红包为实体形状，改回正常混合，避免被加法混合冲淡。
  context.globalCompositeOperation = 'source-over'
  for (const packet of packets) drawSpark(packet)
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

function clearTimers() {
  if (autoTimer) clearTimeout(autoTimer)
  autoTimer = undefined
  for (const timer of salvoTimers) clearTimeout(timer)
  salvoTimers = []
}

function schedule() {
  if (!mounted || reduced || document.hidden || autoTimer) return
  const [min, max] = FESTIVAL_EFFECTS.fireworkInterval
  autoTimer = setTimeout(
    () => {
      autoTimer = undefined
      launch()
      schedule()
    },
    random(min, max),
  )
}

function sync() {
  if (reduced || document.hidden) {
    stop()
    if (reduced) {
      rockets = []
      sparks = []
      flashes = []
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
    rockets = []
    sparks = []
    flashes = []
    readColors()
  },
)

watch(
  () => props.burst,
  (value) => {
    if (value <= 0 || reduced) return
    for (let index = 0; index < FESTIVAL_EFFECTS.fireworkSalvo; index++) {
      salvoTimers.push(setTimeout(launch, index * 190))
    }
    if (props.festival === 'spring-festival') rainPackets()
  },
)

onMounted(() => {
  mounted = true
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
  rockets = []
  sparks = []
  flashes = []
})
</script>

<template>
  <canvas
    ref="canvas"
    class="festival-canvas festival-canvas--fireworks"
    aria-hidden="true"
  ></canvas>
</template>
