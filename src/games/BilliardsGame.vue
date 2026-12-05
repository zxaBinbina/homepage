<script setup lang="ts">
import {
  computed,
  inject,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  triggerRef,
  watch,
} from 'vue'
import { Crosshair, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-vue-next'
import GameFullscreenButton from './GameFullscreenButton.vue'
import GameResult from './GameResult.vue'
import { gameFullscreenKey } from './fullscreen'
import { useComputer } from './useComputer'
import { ballColors, drawBilliards } from './billiardCanvas'
import {
  BALL_R,
  RAIL,
  TABLE_H,
  TABLE_W,
  VIEW_H,
  VIEW_W,
  canPlaceCue,
  groupNumbers,
  newBilliards,
  placeCue,
  pocketedCount,
  shootBilliards,
  stepBilliards,
  type BilliardMove,
  type BilliardState,
  type BilliardPlayback,
} from './billiards'
import type { RoomCommand } from './multiplayer/types'

const props = defineProps<{
  online?: {
    state: BilliardState
    playback: BilliardPlayback | null
    seat: 0 | 1
    names: [string, string]
    enabled: boolean
    pending: boolean
    serverTime: number
  }
}>()
const emit = defineEmits<{ action: [command: Omit<RoomCommand, 'revision'>] }>()
const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value))

const game = shallowRef(newBilliards())
const canvas = ref<HTMLCanvasElement>()
const paused = ref(false),
  sound = ref(true),
  charging = ref(false)
const selectedPower = ref(50),
  power = ref(0),
  angle = ref(0)
const point = ref({ x: game.value.balls[0]!.x, y: TABLE_H / 2 })
const portrait = ref(false)
const fullscreen = inject(gameFullscreenKey)
const localSeat = computed(() => props.online?.seat ?? 0)
const names = computed(() => props.online?.names ?? ['你', '电脑'])
const replaying = ref(false)
const canAct = computed(
  () =>
    !paused.value &&
    !replaying.value &&
    game.value.current === localSeat.value &&
    ['placing', 'aiming'].includes(game.value.phase) &&
    (!props.online || (props.online.enabled && !props.online.pending)),
)
const direction = computed({
  get: () => Math.round(((angle.value * 180) / Math.PI + 360) % 360),
  set: (v: number) => {
    angle.value = (v * Math.PI) / 180
    requestDraw()
  },
})
const turnLabel = computed(() =>
  game.value.phase === 'over'
    ? '本局结束'
    : paused.value
      ? '已暂停'
      : game.value.phase === 'rolling'
        ? '球正在滚动'
        : game.value.current !== localSeat.value
          ? `${names.value[game.value.current]}正在${game.value.phase === 'placing' ? '摆放白球' : '瞄准'}`
          : game.value.phase === 'placing'
            ? '轮到你摆放白球'
            : '轮到你击球',
)
const actionLabel = computed(() => (game.value.phase === 'placing' ? '确认摆球' : '击球'))
const instructions = computed(() =>
  game.value.phase === 'placing'
    ? '点选球桌摆放白球，避开其他球和袋口。'
    : '移动或点选瞄准，按住蓄力、松开击球。',
)
const message = computed(() =>
  props.online
    ? game.value.message.replace(
        /先手方|后手方/g,
        (name) => names.value[name === '先手方' ? 0 : 1]!,
      )
    : game.value.message,
)
const resultMessage = computed(
  () =>
    `${game.value.winner === localSeat.value ? '这局你赢了！' : `这局${names.value[game.value.winner ?? 1]}赢了。`}${message.value}`,
)
let frame = 0,
  lastTime = 0,
  startedAt = 0,
  aiDue = 0,
  lastSound = 0
let planned: BilliardMove | null = null
let input:
  | { kind: 'pointer'; id: number; element: HTMLCanvasElement; placing: boolean }
  | { kind: 'key' }
  | null = null
let resizeObserver: ResizeObserver | undefined, themeObserver: MutationObserver | undefined
let audioContext: AudioContext | undefined
let disposed = false
let replay: BilliardPlayback | null = null,
  replayClock = 0,
  replayTicks = 0,
  synced = ''
const computer = useComputer<BilliardMove, BilliardState>('billiards', (move) => {
  if (disposed || paused.value || game.value.current !== 1) return
  if (!move) {
    paused.value = true
    return
  }
  planned = move
  aiDue = performance.now() + 900
  requestDraw()
})
function clearInput() {
  const previous = input
  input = null
  charging.value = false
  power.value = 0
  if (previous?.kind === 'pointer' && previous.element.hasPointerCapture(previous.id))
    previous.element.releasePointerCapture(previous.id)
}
function cancelCharge() {
  clearInput()
  requestDraw()
}
function prepareAudio() {
  if (!sound.value) return
  try {
    audioContext ??= new AudioContext()
    void audioContext.resume().catch(() => {})
  } catch {
    /* Audio is optional. */
  }
}
function playSound(strength: number, cue = false) {
  const now = performance.now()
  if (
    !sound.value ||
    !audioContext ||
    audioContext.state !== 'running' ||
    (!cue && now - lastSound < 55)
  )
    return
  lastSound = now
  const oscillator = audioContext.createOscillator(),
    gain = audioContext.createGain(),
    at = audioContext.currentTime
  oscillator.type = 'triangle'
  oscillator.frequency.setValueAtTime(cue ? 240 : 800 + Math.random() * 250, at)
  oscillator.frequency.exponentialRampToValueAtTime(100, at + 0.065)
  gain.gain.setValueAtTime(Math.min(0.07, 0.015 + strength / 18000), at)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.075)
  oscillator.connect(gain)
  gain.connect(audioContext.destination)
  oscillator.start(at)
  oscillator.stop(at + 0.08)
  oscillator.onended = () => {
    oscillator.disconnect()
    gain.disconnect()
  }
}
function scheduleComputer() {
  if (
    !props.online &&
    !paused.value &&
    game.value.current === 1 &&
    ['placing', 'aiming'].includes(game.value.phase) &&
    !computer.thinking.value &&
    !planned &&
    !computer.error.value
  )
    void computer.run(game.value, 0, 1)
}
function requestDraw() {
  if (!disposed && !frame) frame = requestAnimationFrame(tick)
}
function tick(time: number) {
  frame = 0
  const dt = lastTime ? Math.min(0.035, (time - lastTime) / 1000) : 1 / 60
  lastTime = time
  if (!paused.value) {
    if (charging.value) {
      const cycle = ((time - startedAt) / 1200) % 2
      power.value = cycle <= 1 ? cycle : 2 - cycle
    }
    if (planned && time >= aiDue) {
      const move = planned
      planned = null
      if (move.placement) placeCue(game.value, move.placement.x, move.placement.y)
      angle.value = move.angle
      if (shootBilliards(game.value, move.angle, move.power)) playSound(move.power * 1200, true)
      triggerRef(game)
    }
    if (props.online && replay) {
      const target = Math.min(
        replay.ticks,
        Math.floor((Math.max(0, time - replayClock) / 1000) * 120),
      )
      let impact = 0
      while (replayTicks < target) {
        impact = Math.max(impact, stepBilliards(game.value, 1 / 120, ['先手方', '后手方']))
        replayTicks++
      }
      if (impact > 50) playSound(impact)
      if (replayTicks >= replay.ticks) {
        replay = null
        replaying.value = false
        game.value = clone(props.online.state)
        if (game.value.phase === 'placing') findPlacement()
      }
    } else if (!props.online && game.value.phase === 'rolling') {
      const impact = stepBilliards(game.value, dt)
      if (impact > 50) playSound(impact)
      if (game.value.phase !== 'rolling') {
        if (game.value.phase === 'placing') findPlacement()
        triggerRef(game)
        scheduleComputer()
      }
    }
  }
  if (canvas.value)
    drawBilliards(canvas.value, game.value, {
      portrait: portrait.value,
      point: point.value,
      angle: angle.value,
      power: charging.value ? power.value : selectedPower.value / 100,
      paused: paused.value,
      seat: localSeat.value,
      active: !props.online || canAct.value,
    })
  if (
    (!paused.value &&
      (charging.value || game.value.phase === 'rolling' || planned || computer.thinking.value)) ||
    document.documentElement.hasAttribute('data-theme-transitioning')
  )
    requestDraw()
  else lastTime = 0
}
function syncOnline() {
  const online = props.online
  if (!online) return
  if (!online.enabled || online.pending) cancelCharge()
  const signature = JSON.stringify([
    online.state,
    online.playback?.id,
    online.playback?.startedAt,
    online.playback?.endsAt,
    online.enabled,
  ])
  if (signature === synced) return
  synced = signature
  clearInput()
  replay = null
  replaying.value = false
  game.value = clone(online.state)
  // Catch up a refreshed or slow client to the same server-relative frame.
  if (online.playback && online.enabled && online.serverTime < online.playback.endsAt) {
    replay = online.playback
    game.value = clone(replay.initial)
    angle.value = replay.angle
    shootBilliards(game.value, replay.angle, replay.power)
    replayClock = performance.now() - Math.max(0, online.serverTime - replay.startedAt)
    replayTicks = 0
    replaying.value = true
    playSound(replay.power * 1200, true)
  }
  if (game.value.phase === 'placing') findPlacement()
  requestDraw()
}
function findPlacement() {
  const cue = game.value.balls[0]!
  if (canPlaceCue(game.value, cue.x, cue.y)) {
    point.value = { x: cue.x, y: cue.y }
    return
  }
  for (let x = BALL_R * 3; x < TABLE_W; x += BALL_R * 3) {
    for (let y = BALL_R * 3; y < TABLE_H; y += BALL_R * 3) {
      if (canPlaceCue(game.value, x, y)) {
        point.value = { x, y }
        return
      }
    }
  }
}
function resize() {
  if (!canvas.value) return
  const nextPortrait = window.matchMedia('(max-width: 600px)').matches
  const ratio = Math.min(window.devicePixelRatio || 1, 2)
  const bounds = canvas.value.getBoundingClientRect()
  const width = Math.max(1, Math.round(bounds.width * ratio)),
    height = Math.max(1, Math.round(bounds.height * ratio))
  if (
    nextPortrait !== portrait.value ||
    width !== canvas.value.width ||
    height !== canvas.value.height
  )
    cancelCharge()
  portrait.value = nextPortrait
  canvas.value.width = width
  canvas.value.height = height
  requestDraw()
}
function movePointer(event: PointerEvent) {
  if (!canAct.value || (input?.kind === 'pointer' && input.id !== event.pointerId)) return
  const bounds = canvas.value!.getBoundingClientRect()
  const screenX =
    ((event.clientX - bounds.left) / bounds.width) * (portrait.value ? VIEW_H : VIEW_W)
  const screenY =
    ((event.clientY - bounds.top) / bounds.height) * (portrait.value ? VIEW_W : VIEW_H)
  const x = (portrait.value ? screenY : screenX) - RAIL,
    y = (portrait.value ? VIEW_H - screenX : screenY) - RAIL
  if (game.value.phase === 'placing') point.value = { x, y }
  else if (Math.hypot(x - game.value.balls[0]!.x, y - game.value.balls[0]!.y) > BALL_R)
    angle.value = Math.atan2(y - game.value.balls[0]!.y, x - game.value.balls[0]!.x)
  requestDraw()
}
function beginCharge() {
  prepareAudio()
  charging.value = true
  power.value = 0
  startedAt = performance.now()
  requestDraw()
}
function pointerDown(event: PointerEvent) {
  if (!event.isPrimary || event.button !== 0 || input || !canAct.value) return
  event.preventDefault()
  canvas.value!.focus({ preventScroll: true })
  movePointer(event)
  input = {
    kind: 'pointer',
    id: event.pointerId,
    element: canvas.value!,
    placing: game.value.phase === 'placing',
  }
  canvas.value!.setPointerCapture(event.pointerId)
  if (!input.placing) beginCharge()
}
function pointerUp(event: PointerEvent) {
  if (input?.kind !== 'pointer' || input.id !== event.pointerId) return
  const placing = input.placing,
    elapsed = performance.now() - startedAt,
    strength = power.value
  const bounds = canvas.value!.getBoundingClientRect()
  const inside =
    event.clientX >= bounds.left &&
    event.clientX <= bounds.right &&
    event.clientY >= bounds.top &&
    event.clientY <= bounds.bottom
  movePointer(event)
  clearInput()
  if (inside && canAct.value) {
    if (placing) confirmPlacement()
    else if (elapsed >= 80) fire(Math.max(0.02, strength))
  }
  requestDraw()
}
function pointerCancel(event: PointerEvent) {
  if (input?.kind === 'pointer' && input.id === event.pointerId) cancelCharge()
}
function confirmPlacement() {
  prepareAudio()
  if (props.online) {
    if (canAct.value && canPlaceCue(game.value, point.value.x, point.value.y))
      emit('action', {
        type: 'move',
        billiards: { type: 'place', x: point.value.x, y: point.value.y },
      })
    return
  }
  if (placeCue(game.value, point.value.x, point.value.y)) {
    game.value.message = '白球已就位，瞄准后击球。'
    triggerRef(game)
  }
  requestDraw()
}
function fire(strength = selectedPower.value / 100) {
  if (!canAct.value || input) return
  prepareAudio()
  if (props.online) {
    const normalized = ((angle.value % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)
    emit('action', {
      type: 'move',
      billiards: { type: 'shot', angle: normalized, power: strength },
    })
    return
  }
  if (shootBilliards(game.value, angle.value, strength)) {
    playSound(strength * 1200, true)
    triggerRef(game)
    requestDraw()
  }
}
function keyDown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    cancelCharge()
    return
  }
  if (event.altKey || event.ctrlKey || event.metaKey || !canAct.value) return
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
    event.preventDefault()
    if (game.value.phase === 'placing') {
      const step = event.shiftKey ? 2 : 10
      const horizontal = event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0
      const vertical = event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0
      point.value = {
        x: Math.max(
          BALL_R,
          Math.min(
            game.value.breaking ? TABLE_W / 4 - BALL_R : TABLE_W - BALL_R,
            point.value.x + (portrait.value ? vertical : horizontal),
          ),
        ),
        y: Math.max(
          BALL_R,
          Math.min(TABLE_H - BALL_R, point.value.y + (portrait.value ? -horizontal : vertical)),
        ),
      }
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight')
      angle.value +=
        ((event.key === 'ArrowLeft' ? -1 : 1) * (event.shiftKey ? 1 : 5) * Math.PI) / 180
    else
      selectedPower.value = Math.max(
        1,
        Math.min(100, selectedPower.value + (event.key === 'ArrowUp' ? 5 : -5)),
      )
    requestDraw()
    return
  }
  if (![' ', 'Enter'].includes(event.key)) return
  event.preventDefault()
  if (event.repeat || input) return
  if (game.value.phase === 'placing') {
    confirmPlacement()
    return
  }
  if (event.key === 'Enter') {
    fire()
    return
  }
  input = { kind: 'key' }
  beginCharge()
}
function keyUp(event: KeyboardEvent) {
  if (event.key !== ' ' || input?.kind !== 'key') return
  event.preventDefault()
  const strength = power.value
  clearInput()
  fire(Math.max(0.02, strength))
}
function pause() {
  cancelCharge()
  paused.value = true
  planned = null
  computer.cancel()
  requestDraw()
}
function resume() {
  paused.value = false
  computer.error.value = ''
  lastTime = 0
  prepareAudio()
  scheduleComputer()
  requestDraw()
}
function restart() {
  clearInput()
  computer.cancel()
  computer.error.value = ''
  planned = null
  game.value = newBilliards()
  point.value = { x: game.value.balls[0]!.x, y: TABLE_H / 2 }
  angle.value = 0
  paused.value = false
  lastTime = 0
  requestDraw()
}
function toggleSound() {
  sound.value = !sound.value
  if (sound.value) prepareAudio()
}
function away() {
  if (props.online) cancelCharge()
  else if (game.value.phase !== 'over') pause()
}
function visibility() {
  if (document.hidden) away()
}
if (fullscreen) watch(fullscreen.active, cancelCharge)
watch(selectedPower, requestDraw)
watch(() => props.online, syncOnline, { immediate: true })
onMounted(() => {
  resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(canvas.value!)
  themeObserver = new MutationObserver(requestDraw)
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme', 'data-palette', 'data-theme-transitioning'],
  })
  window.addEventListener('blur', away)
  window.addEventListener('resize', resize)
  document.addEventListener('visibilitychange', visibility)
  resize()
})
onBeforeUnmount(() => {
  disposed = true
  clearInput()
  computer.cancel()
  cancelAnimationFrame(frame)
  resizeObserver?.disconnect()
  themeObserver?.disconnect()
  window.removeEventListener('blur', away)
  window.removeEventListener('resize', resize)
  document.removeEventListener('visibilitychange', visibility)
  void audioContext?.close().catch(() => {})
})
</script>

<template>
  <div
    class="game-layout billiard-layout"
    :class="{ 'billiard-online': online, 'room-board': online }"
  >
    <section class="game-surface billiard-surface" aria-label="八球台球游戏">
      <div class="game-toolbar">
        <div class="game-stats billiard-stats">
          <div
            v-for="player in [0, 1] as const"
            :key="player"
            :class="{ 'is-current': game.current === player && game.phase !== 'over' }"
          >
            <span
              >{{ names[player] }} ·
              {{
                game.groups[player] === 'solids'
                  ? '全色球'
                  : game.groups[player] === 'stripes'
                    ? '花色球'
                    : '尚未分球'
              }}</span
            >
            <strong>{{ pocketedCount(game, player) }} <small>/ 7</small></strong>
          </div>
        </div>
        <div class="game-actions">
          <button
            class="game-button"
            :aria-label="sound ? '关闭音效' : '开启音效'"
            :aria-pressed="sound"
            @click="toggleSound"
          >
            <Volume2 v-if="sound" :size="17" aria-hidden="true" /><VolumeX
              v-else
              :size="17"
              aria-hidden="true"
            />
          </button>
          <button
            v-if="!online"
            class="game-button"
            :disabled="game.phase === 'over'"
            @click="paused ? resume() : pause()"
          >
            <Play v-if="paused" :size="16" aria-hidden="true" /><Pause
              v-else
              :size="16"
              aria-hidden="true"
            />{{ paused ? '继续' : '暂停' }}
          </button>
          <div v-if="!online" class="game-restart-actions">
            <button class="game-button" @click="restart">
              <RotateCcw :size="16" aria-hidden="true" />重新开始</button
            ><GameFullscreenButton />
          </div>
        </div>
      </div>
      <div class="billiard-turn" role="status" aria-live="polite">
        <strong>{{ turnLabel }}</strong
        ><span>{{ message }}</span>
      </div>
      <div class="billiard-stage">
        <canvas
          ref="canvas"
          class="billiard-canvas"
          tabindex="0"
          role="group"
          aria-label="八球球桌，点选摆球或瞄准，按住蓄力松开击球；键盘用方向键调整，回车确认或空格蓄力"
          :data-phase="game.phase"
          :data-shots="game.shots"
          :data-charging="charging"
          :data-turn="game.current"
          :data-replaying="replaying"
          :aria-busy="game.phase === 'rolling' || computer.thinking.value"
          @pointerdown="pointerDown"
          @pointermove="movePointer"
          @pointerup="pointerUp"
          @pointercancel="pointerCancel"
          @lostpointercapture="pointerCancel"
          @contextmenu.prevent
          @keydown="keyDown"
          @keyup="keyUp"
          @blur="cancelCharge"
          >你的浏览器需要支持 Canvas 才能显示球桌。</canvas
        >
        <GameResult
          v-if="game.phase === 'over'"
          :tone="game.winner === localSeat ? 'success' : 'ended'"
          :message="resultMessage"
          ><button v-if="!online" class="game-button" @click="restart">再来一局</button></GameResult
        >
        <GameResult v-else-if="paused" message="休息一下，球桌会留在这里。" no-animation
          ><button class="game-button" @click="resume">
            <Play :size="16" aria-hidden="true" />继续游戏
          </button></GameResult
        >
      </div>
      <div class="billiard-targets" aria-label="双方目标球">
        <div v-for="player in [0, 1] as const" :key="player">
          <span>{{ player === localSeat ? '你的目标' : `${names[player]}的目标` }}</span>
          <div v-if="game.groups[player]" class="billiard-ball-list">
            <span
              v-for="n in groupNumbers(game.groups[player])"
              :key="n"
              class="billiard-ball-chip"
              :class="{ 'is-stripe': n > 8, 'is-pocketed': game.balls[n]!.pocketed }"
              :style="{ '--ball-color': ballColors[n > 8 ? n - 8 : n] }"
              :aria-label="`${n} 号球${game.balls[n]!.pocketed ? '已入袋' : '未入袋'}`"
              >{{ n }}</span
            >
          </div>
          <small v-else>首次合法进球后确定</small>
        </div>
      </div>
      <div class="billiard-controls">
        <label
          >瞄准方向 <span>{{ direction }}°</span
          ><input
            v-model.number="direction"
            type="range"
            min="0"
            max="359"
            step="1"
            :disabled="!canAct || game.phase !== 'aiming' || charging"
            aria-label="瞄准方向"
        /></label>
        <label
          >击球力量 <span>{{ Math.round(charging ? power * 100 : selectedPower) }}%</span
          ><input
            v-model.number="selectedPower"
            type="range"
            min="1"
            max="100"
            :disabled="!canAct || game.phase !== 'aiming' || charging"
            aria-label="击球力量"
        /></label>
        <button
          class="game-button billiard-fire"
          :disabled="
            !canAct ||
            charging ||
            (game.phase === 'placing' && !canPlaceCue(game, point.x, point.y))
          "
          @click="game.phase === 'placing' ? confirmPlacement() : fire()"
        >
          <Crosshair :size="17" aria-hidden="true" />{{ actionLabel }}
        </button>
      </div>
      <p class="billiard-help">{{ instructions }}</p>
      <p v-if="computer.error.value" class="game-status" role="alert">
        {{ computer.error.value }} <button class="game-button" @click="resume">重试</button>
      </p>
    </section>
  </div>
</template>
