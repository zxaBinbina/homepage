<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from 'lucide-vue-next'
import GameFullscreenButton from './GameFullscreenButton.vue'
import {
  newRace,
  playerCar,
  playerY,
  raceHeight,
  raceWidth,
  steer,
  stepRace,
  trafficCar,
} from './monochromeRace'

const race = ref(newRace())
const phase = ref<'idle' | 'playing' | 'paused' | 'crashed'>('idle')
const track = ref<HTMLCanvasElement>()
const panel = ref<HTMLElement>()
const startButton = ref<HTMLButtonElement>()
const elapsed = computed(() => {
  const seconds = Math.floor(race.value.elapsed / 60)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
})
const pixels = 20
const frameTime = 1000 / 60
let frame = 0
let previous = 0
let remainder = 0

function draw() {
  const context = track.value?.getContext('2d')
  if (!context) return
  context.fillStyle = '#acbeac'
  context.fillRect(0, 0, raceWidth * pixels, raceHeight * pixels)
  context.fillStyle = '#94ab97'
  for (let x = 3; x < raceWidth; x += 3) {
    for (let y = 0; y < raceHeight; y += 2) {
      const stripe = (y + Math.floor(race.value.elapsed / 5)) % raceHeight
      context.fillRect(x * pixels - 1, stripe * pixels, 2, pixels)
    }
  }
  function car(sprite: string[], x: number, y: number) {
    for (let row = 0; row < sprite.length; row++) {
      for (let column = 0; column < sprite[row].length; column++) {
        if (sprite[row][column] === '1')
          context!.fillRect(
            (x + column) * pixels + 1,
            (Math.floor(y) + row) * pixels + 1,
            pixels - 2,
            pixels - 2,
          )
      }
    }
  }
  context.fillStyle = '#475748'
  for (const enemy of race.value.traffic) car(trafficCar, enemy.x, enemy.y)
  context.fillStyle = '#20362d'
  car(playerCar, race.value.x, playerY)
}
function tick(timestamp: number) {
  remainder += previous ? Math.min(timestamp - previous, 100) : 0
  previous = timestamp
  while (remainder >= frameTime) {
    remainder -= frameTime
    if (!stepRace(race.value)) {
      phase.value = 'crashed'
      draw()
      return
    }
  }
  draw()
  frame = requestAnimationFrame(tick)
}
function start() {
  if (phase.value === 'playing') return
  if (phase.value !== 'paused') race.value = { ...newRace(), best: race.value.best }
  phase.value = 'playing'
  previous = remainder = 0
  frame = requestAnimationFrame(tick)
  panel.value?.focus({ preventScroll: true })
}
function pause() {
  if (phase.value !== 'playing') return
  cancelAnimationFrame(frame)
  phase.value = 'paused'
}
function pauseFromButton() {
  pause()
  void nextTick(() => startButton.value?.focus({ preventScroll: true }))
}
function toggle() {
  if (phase.value === 'playing') pause()
  else start()
}
function move(direction: -1 | 1) {
  if (phase.value !== 'playing') return
  steer(race.value, direction)
  draw()
}
function keyboard(event: KeyboardEvent) {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault()
    move(event.key === 'ArrowLeft' ? -1 : 1)
  } else if (
    event.target === panel.value &&
    (event.code === 'Space' || event.key.toLowerCase() === 'p') &&
    !event.repeat
  ) {
    event.preventDefault()
    toggle()
  }
}
function visibility() {
  if (document.hidden) pause()
}
onMounted(() => {
  draw()
  document.addEventListener('visibilitychange', visibility)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  document.removeEventListener('visibilitychange', visibility)
})
</script>

<template>
  <section
    ref="panel"
    class="game-surface monochrome-race"
    aria-label="单色赛车"
    tabindex="0"
    @keydown="keyboard"
  >
    <div class="race-toolbar">
      <dl class="race-stats">
        <div>
          <dt>超车</dt>
          <dd>{{ race.score }}</dd>
        </div>
        <div>
          <dt>最佳</dt>
          <dd>{{ race.best }}</dd>
        </div>
        <div>
          <dt>用时</dt>
          <dd>{{ elapsed }}</dd>
        </div>
      </dl>
      <div class="game-restart-actions">
        <button v-if="phase === 'playing'" class="game-button" @click="pauseFromButton">
          <Pause :size="16" aria-hidden="true" />暂停
        </button>
        <GameFullscreenButton />
      </div>
    </div>
    <div class="race-track">
      <canvas
        ref="track"
        :width="raceWidth * pixels"
        :height="raceHeight * pixels"
        aria-label="四车道像素赛道"
      ></canvas>
      <div v-if="phase !== 'playing'" class="race-overlay">
        <p v-if="phase === 'crashed'" role="status">撞车了，本局超越 {{ race.score }} 辆。</p>
        <p v-else-if="phase === 'paused'" role="status">比赛已暂停</p>
        <button ref="startButton" class="game-button" @click="start">
          <RotateCcw v-if="phase === 'crashed'" :size="16" aria-hidden="true" />
          <Play v-else :size="16" aria-hidden="true" />
          {{ phase === 'paused' ? '继续比赛' : phase === 'crashed' ? '再跑一局' : '开始比赛' }}
        </button>
      </div>
    </div>
    <div class="race-controls">
      <button class="game-button" :disabled="phase !== 'playing'" @click="move(-1)">
        <ChevronLeft :size="20" aria-hidden="true" />向左
      </button>
      <button class="game-button" :disabled="phase !== 'playing'" @click="move(1)">
        向右<ChevronRight :size="20" aria-hidden="true" />
      </button>
    </div>
    <p class="games-source">
      原作
      <a
        href="https://github.com/js13kGames/404-f1-race-monochrome"
        target="_blank"
        rel="noopener noreferrer"
        >John Swana · F1 Race Monochrome</a
      >
      <a href="/licenses/monochrome-race.txt">MIT 许可</a>
    </p>
  </section>
</template>
