<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { ArrowUpRight, Pause, Play, RotateCcw, Zap } from 'lucide-vue-next'
import GameFullscreenButton from './GameFullscreenButton.vue'
import SegmentedControl from '../components/SegmentedControl.vue'
import {
  arenaRadius,
  comboWindow,
  newArena,
  powerNames,
  powers,
  stepArena,
  xpGoal,
  type Arena,
  type ArenaEvent,
  type Power,
  type WorldId,
} from './eworm/arena'
import { wormSkins, wormWorlds, type WormSkin } from './eworm/look'
import type { WormScene } from './eworm/scene'

const phase = ref<'menu' | 'playing' | 'paused' | 'ended'>('menu')
const world = ref<WorldId>('meadow')
const skin = ref<WormSkin>('moss')
const worlds = Object.entries(wormWorlds).map(([value, entry]) => ({
  value: value as WorldId,
  label: entry.name,
}))
const skins = Object.entries(wormSkins).map(([value, entry]) => ({
  value: value as WormSkin,
  label: entry.name,
}))
const canvas = ref<HTMLCanvasElement>()
const minimap = ref<HTMLCanvasElement>()
const stage = ref<HTMLElement>()
const resumeButton = ref<HTMLButtonElement>()
const replayButton = ref<HTMLButtonElement>()
const ready = ref(false)
const failed = ref(false)
const reduced = ref(false)
const best = ref(0)
const notice = shallowRef<{ id: number; message: string }>()
const points = shallowRef<{ id: number; value: number }>()
const view = shallowRef(snapshot())
let arena: Arena = newArena(world.value)
let renderScene: WormScene | undefined
let observer: ResizeObserver | undefined
let preference: MediaQueryList | undefined
let frame = 0
let referenceTime = 0
let accumulator = 0
let lastPublish = 0
let noticeId = 0
let noticeUntil = 0
let keyboardAngle: number | null = null
let pointer: { id: number; x: number; y: number; pressed: boolean } | null = null
let boostPointer: number | null = null
const boostKey = ref(false)
let disposed = false
let loadAttempt = 0
const timestep = 1 / 60
const keys: Record<string, number> = {
  ArrowRight: 0,
  d: 0,
  ArrowDown: Math.PI / 2,
  s: Math.PI / 2,
  ArrowLeft: Math.PI,
  a: Math.PI,
  ArrowUp: -Math.PI / 2,
  w: -Math.PI / 2,
}
const canStart = computed(() => ready.value && !failed.value)
const activePowers = computed(() => view.value.powers.map((power) => powerNames[power]))
const clock = computed(() => {
  const seconds = view.value.seconds
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
})

function snapshot(state?: Arena) {
  return {
    score: state?.score ?? 0,
    length: state?.body.length ?? 7,
    bites: state?.bites ?? 0,
    seconds: Math.floor(state?.age ?? 0),
    maxCombo: state?.maxCombo ?? 0,
    combo: state?.combo ?? 0,
    comboLeft: state ? Math.max(0, 1 - (state.age - state.lastBite) / comboWindow) : 0,
    energy: state?.energy ?? 100,
    level: state?.level ?? 1,
    xp: state?.xp ?? 0,
    speeding: state?.speeding ?? false,
    result: state?.result ?? '',
    powers: state
      ? powers.filter((power) =>
          power === 'shield' ? state.shield : state.timers[power] > state.age,
        )
      : ([] as Power[]),
  }
}
function drawMap() {
  const ctx = minimap.value?.getContext('2d')
  if (!ctx) return
  const middle = 48
  const scale = 40 / arenaRadius
  ctx.clearRect(0, 0, 96, 96)
  ctx.beginPath()
  ctx.arc(middle, middle, 40, 0, Math.PI * 2)
  ctx.strokeStyle = '#c0d299'
  ctx.lineWidth = 2
  ctx.stroke()
  for (const item of arena.food) {
    const key = item.kind === 'gold' ? '#ffdb75' : item.kind === 'thorn' ? '#ff8f86' : '#adbea1'
    ctx.fillStyle = key
    ctx.fillRect(middle + item.x * scale - 1, middle + item.y * scale - 1, 2, 2)
  }
  ctx.beginPath()
  arena.body.forEach(({ x, y }, index) => {
    if (index === 0) ctx.moveTo(middle + x * scale, middle + y * scale)
    else ctx.lineTo(middle + x * scale, middle + y * scale)
  })
  ctx.strokeStyle = wormSkins[skin.value].tip
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.beginPath()
  const head = arena.body[0]!
  ctx.arc(middle + head.x * scale, middle + head.y * scale, 3, 0, Math.PI * 2)
  ctx.fillStyle = '#fff8d7'
  ctx.fill()
}
function publish() {
  lastPublish = arena.age
  view.value = snapshot(arena)
  drawMap()
}
function draw(dt = 0, events: ArenaEvent[] = []) {
  renderScene?.render(arena, skin.value, reduced.value, dt, events)
}
function present(events: ArenaEvent[]) {
  for (const event of events) {
    if (event.points) points.value = { id: ++noticeId, value: event.points }
    const message =
      event.kind === 'level'
        ? `升到 ${arena.level} 级`
        : event.kind === 'rush'
          ? '金果来袭！'
          : event.kind === 'shield-used'
            ? '护盾挡住了一次碰撞'
            : powerNames[event.kind as Power]
    if (message) {
      notice.value = { id: ++noticeId, message }
      noticeUntil = arena.age + 2.3
    }
  }
}
function tick(time: number) {
  if (phase.value !== 'playing') return
  const dt = referenceTime ? Math.min((time - referenceTime) / 1000, 0.08) : 0
  referenceTime = time
  accumulator += dt
  const events: ArenaEvent[] = []
  while (accumulator >= timestep && !arena.result) {
    accumulator -= timestep
    let angle = keyboardAngle
    if (pointer) {
      const target = renderScene?.pointAt(pointer.x, pointer.y)
      const head = arena.body[0]!
      if (target && Math.hypot(target.x - head.x, target.y - head.y) > 1.4)
        angle = Math.atan2(target.y - head.y, target.x - head.x)
    }
    events.push(
      ...stepArena(
        arena,
        angle,
        boostKey.value || boostPointer !== null || (pointer?.pressed ?? false),
        timestep,
      ),
    )
  }
  present(events)
  if (notice.value && arena.age >= noticeUntil) notice.value = undefined
  if (events.length || arena.age - lastPublish >= 0.08) publish()
  draw(dt, events)
  if (arena.result) {
    best.value = Math.max(best.value, arena.score)
    stop()
    phase.value = 'ended'
    publish()
    void nextTick(() => replayButton.value?.focus({ preventScroll: true }))
  } else {
    frame = requestAnimationFrame(tick)
  }
}
function stop() {
  cancelAnimationFrame(frame)
  pointer = null
  boostPointer = null
  boostKey.value = false
}
function begin() {
  stop()
  if (phase.value !== 'paused') {
    arena = newArena(world.value)
    points.value = notice.value = undefined
    keyboardAngle = null
  }
  referenceTime = accumulator = 0
  phase.value = 'playing'
  publish()
  void nextTick(() => {
    if (phase.value !== 'playing' || disposed) return
    stage.value?.focus({ preventScroll: true })
    draw()
    frame = requestAnimationFrame(tick)
  })
}
function pause(focus = true) {
  if (phase.value !== 'playing') return
  stop()
  phase.value = 'paused'
  if (focus) void nextTick(() => resumeButton.value?.focus({ preventScroll: true }))
}
function menu() {
  stop()
  arena = newArena(world.value)
  points.value = notice.value = undefined
  phase.value = 'menu'
  publish()
  draw()
}
function keyDown(event: KeyboardEvent) {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key
  if (key === 'p' && !event.repeat) {
    if (phase.value === 'playing' || phase.value === 'paused') event.preventDefault()
    if (phase.value === 'playing') pause()
    else if (phase.value === 'paused') begin()
    return
  }
  if (event.target !== stage.value) return
  const angle = keys[key]
  if (angle !== undefined && phase.value === 'playing') {
    event.preventDefault()
    keyboardAngle = angle
    pointer = null
  } else if (event.code === 'Space' && phase.value === 'playing') {
    event.preventDefault()
    boostKey.value = true
  }
}
function releaseKey(event: KeyboardEvent) {
  if (event.code === 'Space') boostKey.value = false
}
function aim(event: PointerEvent) {
  if (phase.value !== 'playing' || (pointer?.pressed && pointer.id !== event.pointerId)) return
  if (
    event.pointerType !== 'mouse' &&
    event.type === 'pointermove' &&
    pointer?.id !== event.pointerId
  )
    return
  if (event.type === 'pointerdown') {
    canvas.value?.setPointerCapture(event.pointerId)
    stage.value?.focus({ preventScroll: true })
  }
  keyboardAngle = null
  pointer = {
    id: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    pressed: event.pointerType === 'mouse' && (event.type === 'pointerdown' || !!pointer?.pressed),
  }
}
function clearPointer(event: PointerEvent) {
  if (pointer?.id === event.pointerId) pointer = null
}
function holdBoost(event: PointerEvent) {
  if (phase.value !== 'playing') return
  boostPointer = event.pointerId
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
}
function releaseBoost(event: PointerEvent) {
  if (boostPointer === event.pointerId) boostPointer = null
}
function onHidden() {
  if (document.hidden) pause(false)
}
function onBlur() {
  boostKey.value = false
  boostPointer = null
  pointer = null
}
function resize() {
  renderScene?.resize()
  draw()
}
function motionChanged() {
  reduced.value = !!preference?.matches
  draw()
}
async function init() {
  const attempt = ++loadAttempt
  failed.value = false
  try {
    const { createWormScene } = await import('./eworm/scene')
    if (disposed || attempt !== loadAttempt || !canvas.value) return
    renderScene = createWormScene(canvas.value)
    resize()
    ready.value = true
  } catch {
    if (disposed || attempt !== loadAttempt) return
    ready.value = false
    failed.value = true
  }
}
watch(world, () => {
  arena = newArena(world.value)
  publish()
  draw()
})
watch(skin, () => draw())
onMounted(() => {
  preference = matchMedia('(prefers-reduced-motion: reduce)')
  preference.addEventListener('change', motionChanged)
  motionChanged()
  observer = new ResizeObserver(resize)
  if (canvas.value) observer.observe(canvas.value)
  document.addEventListener('visibilitychange', onHidden)
  window.addEventListener('blur', onBlur)
  window.addEventListener('keyup', releaseKey)
  void init()
})
onBeforeUnmount(() => {
  disposed = true
  stop()
  observer?.disconnect()
  preference?.removeEventListener('change', motionChanged)
  document.removeEventListener('visibilitychange', onHidden)
  window.removeEventListener('blur', onBlur)
  window.removeEventListener('keyup', releaseKey)
  renderScene?.dispose()
})
</script>

<template>
  <section class="worm-game game-surface" aria-label="贪吃虫">
    <div class="worm-toolbar">
      <dl class="worm-stats">
        <div>
          <dt>得分</dt>
          <dd>
            {{ view.score }}
            <span
              v-if="points && phase === 'playing'"
              :key="points.id"
              class="worm-score-pop"
              aria-hidden="true"
              >+{{ points.value }}</span
            >
          </dd>
        </div>
        <div>
          <dt>本次最佳</dt>
          <dd>{{ Math.max(best, view.score) }}</dd>
        </div>
        <div>
          <dt>长度</dt>
          <dd>{{ view.length }}</dd>
        </div>
      </dl>
      <div class="game-restart-actions">
        <button v-if="phase === 'playing'" class="game-button" @click="pause()">
          <Pause :size="16" aria-hidden="true" />暂停
        </button>
        <GameFullscreenButton />
      </div>
    </div>
    <div
      ref="stage"
      class="worm-stage"
      :data-world="world"
      tabindex="0"
      aria-label="贪吃虫游戏区域"
      @keydown="keyDown"
    >
      <canvas
        ref="canvas"
        class="worm-canvas"
        aria-label="圆形三维竞技场"
        @pointerdown="aim"
        @pointermove="aim"
        @pointerup="clearPointer"
        @pointercancel="clearPointer"
        @lostpointercapture="clearPointer"
        @pointerleave="clearPointer"
        @webglcontextlost="pause(false)"
      ></canvas>
      <div v-show="phase !== 'menu'" class="worm-map" aria-hidden="true">
        <canvas ref="minimap" width="96" height="96"></canvas>
        <span>小地图</span>
      </div>
      <div v-if="phase === 'playing'" class="worm-play-hud">
        <div
          v-if="view.combo > 1"
          class="worm-combo"
          :style="{ '--worm-combo-left': view.comboLeft }"
        >
          连击 ×{{ view.combo }}
        </div>
        <p v-if="activePowers.length" class="worm-powers">{{ activePowers.join(' · ') }}</p>
        <p v-if="notice" :key="notice.id" class="worm-notice" role="status">{{ notice.message }}</p>
      </div>
      <Transition name="game-feedback">
        <div v-if="phase === 'menu'" class="worm-overlay">
          <div class="worm-menu">
            <div class="worm-menu-heading">
              <h2>贪吃虫</h2>
              <p>吃果实拿连击，留一点能量冲刺。</p>
            </div>
            <div class="worm-menu-choices">
              <div>
                <p>场地</p>
                <SegmentedControl v-model="world" :options="worlds" label="场地" wrap />
              </div>
              <div>
                <p>外观</p>
                <SegmentedControl v-model="skin" :options="skins" label="外观" wrap>
                  <template #option="{ option }">
                    <i
                      class="worm-swatch"
                      :style="{ background: wormSkins[option.value].base }"
                      aria-hidden="true"
                    ></i
                    >{{ option.label }}
                  </template>
                </SegmentedControl>
              </div>
            </div>
            <template v-if="failed">
              <p role="alert">3D 场景未能载入。请使用支持 WebGL 2 的浏览器，或重试。</p>
              <button class="game-button" @click="init">重新载入</button>
            </template>
            <button v-else class="game-button worm-primary button-glow" :disabled="!canStart" @click="begin">
              <Play :size="16" aria-hidden="true" />{{ ready ? '开始游戏' : '正在载入场景' }}
            </button>
          </div>
        </div>
        <div v-else-if="phase === 'paused'" class="worm-overlay">
          <div class="worm-menu">
            <h2>游戏已暂停</h2>
            <button ref="resumeButton" class="game-button worm-primary button-glow" @click="begin">
              <Play :size="16" aria-hidden="true" />继续游戏
            </button>
            <button class="game-button" @click="menu">返回菜单</button>
          </div>
        </div>
        <div v-else-if="phase === 'ended'" class="worm-overlay">
          <div class="worm-menu">
            <div class="worm-menu-heading" role="status">
              <h2>{{ view.result }}</h2>
              <p>{{ view.score }} 分 · {{ view.bites }} 颗果实 · {{ clock }}</p>
            </div>
            <p>最高连击 ×{{ view.maxCombo }} · 等级 {{ view.level }}</p>
            <button ref="replayButton" class="game-button worm-primary button-glow" @click="begin">
              <RotateCcw :size="16" aria-hidden="true" />再玩一局
            </button>
            <button class="game-button" @click="menu">返回菜单</button>
          </div>
        </div>
      </Transition>
    </div>
    <div class="worm-bottom" v-if="phase !== 'menu'">
      <div class="worm-meters">
        <label>冲刺能量 <progress :value="view.energy" max="100"></progress></label>
        <label
          >{{ view.level }} 级 <progress :value="view.xp" :max="xpGoal(view.level)"></progress
        ></label>
      </div>
      <button
        class="game-button worm-boost"
        :aria-pressed="view.speeding && phase === 'playing'"
        :disabled="phase !== 'playing'"
        @pointerdown.prevent="holdBoost"
        @pointerup="releaseBoost"
        @pointercancel="releaseBoost"
        @lostpointercapture="releaseBoost"
        @keydown.space.prevent="boostKey = true"
        @keyup.space.prevent="boostKey = false"
        @blur="boostKey = false"
      >
        <Zap :size="17" aria-hidden="true" />按住冲刺
      </button>
    </div>
    <p class="games-source">
      玩法参考
      <a href="https://eworm.com/zh-cn/" target="_blank" rel="noopener noreferrer"
        >eWorm <ArrowUpRight :size="13" aria-hidden="true"
      /></a>
    </p>
  </section>
</template>
