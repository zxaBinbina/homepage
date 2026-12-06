<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-vue-next'
import GameResult from '../GameResult.vue'
import type { Direction } from '../twenty48'
import type { GameView, RoomPlayer, RoomCommand } from './types'

const props = defineProps<{
  game: GameView
  players: RoomPlayer[]
  seat: number
  remaining: number | null
  enabled: boolean
}>()
const emit = defineEmits<{ action: [command: Omit<RoomCommand, 'revision'>] }>()

const race = computed(() => props.game.race!)
const rival = computed(() => (props.seat + 1) % 2)
const nameOf = (seat: number) => props.players.find((p) => p.seat === seat)?.name ?? '对手'
const levelOf = (value: number) => (value ? Math.min(11, Math.log2(value)) : 0)
const canMove = computed(
  () => props.enabled && race.value.alive[props.seat] === true && !props.game.result,
)
const statusOf = (seat: number) =>
  race.value.reached[seat]
    ? '已合成 2048'
    : race.value.alive[seat]
      ? '进行中'
      : '棋盘已满'
const resultText = computed(() =>
  !props.game.result
    ? ''
    : props.game.result.winners.includes(props.seat)
      ? '你赢了！'
      : props.game.result.winners.length
        ? '本局结束。'
        : '不分胜负。',
)

function move(direction: Direction) {
  if (!canMove.value) return
  emit('action', { type: 'move', direction })
}
const directions = [
  { id: 'up', label: '向上移动', icon: ArrowUp },
  { id: 'left', label: '向左移动', icon: ArrowLeft },
  { id: 'down', label: '向下移动', icon: ArrowDown },
  { id: 'right', label: '向右移动', icon: ArrowRight },
] as const
function onKey(event: KeyboardEvent) {
  if (event.ctrlKey || event.metaKey || event.altKey) return
  const map: Record<string, Direction> = {
    ArrowUp: 'up',
    ArrowDown: 'down',
    ArrowLeft: 'left',
    ArrowRight: 'right',
    w: 'up',
    s: 'down',
    a: 'left',
    d: 'right',
  }
  const direction = map[event.key] ?? (event.key.length === 1 ? map[event.key.toLowerCase()!] : undefined)
  if (direction) {
    event.preventDefault()
    move(direction)
  }
}
let gesture: { x: number; y: number; id: number } | null = null
function pointerStart(event: PointerEvent) {
  if (!canMove.value || !event.isPrimary || event.button !== 0) return
  gesture = { x: event.clientX, y: event.clientY, id: event.pointerId }
  board.value?.setPointerCapture(event.pointerId)
  board.value?.focus({ preventScroll: true })
}
function pointerEnd(event: PointerEvent) {
  if (!gesture || gesture.id !== event.pointerId) return
  const dx = event.clientX - gesture.x,
    dy = event.clientY - gesture.y
  gesture = null
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return
  move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up')
}
const board = ref<HTMLElement>()
onBeforeUnmount(() => {
  gesture = null
})
</script>

<template>
  <div class="race-play" @keydown="onKey">
    <div class="race-columns">
      <section class="race-column is-self" aria-label="我的棋盘">
        <header class="race-head">
          <strong>{{ nameOf(seat) }}<small>我方</small></strong>
          <span>得分 {{ race.scores[seat] ?? 0 }} · 最大 {{ race.bests[seat] ?? 0 }}</span>
          <em :class="{ 'is-done': !race.alive[seat] }">{{ statusOf(seat) }}</em>
        </header>
        <div
          ref="board"
          class="number-board race-board"
          :class="{ 'is-idle': !canMove }"
          tabindex="0"
          role="group"
          aria-label="你的 2048 棋盘，使用方向键或滑动移动"
          @pointerdown="pointerStart"
          @pointerup="pointerEnd"
          @pointercancel="gesture = null"
          @lostpointercapture="gesture = null"
        >
          <div
            v-for="(value, index) in race.boards[seat]"
            :key="index"
            class="number-face"
            :data-level="levelOf(value)"
            :aria-label="`第 ${Math.floor(index / 4) + 1} 行第 ${(index % 4) + 1} 列：${value || '空'}`"
          >
            <span>{{ value || '' }}</span>
          </div>
        </div>
      </section>
      <section class="race-column" aria-label="对手棋盘">
        <header class="race-head">
          <strong>{{ nameOf(rival) }}</strong>
          <span>得分 {{ race.scores[rival] ?? 0 }} · 最大 {{ race.bests[rival] ?? 0 }}</span>
          <em :class="{ 'is-done': !race.alive[rival] }">{{ statusOf(rival) }}</em>
        </header>
        <div
          class="number-board race-board is-rival"
          aria-label="对手的 2048 棋盘"
        >
          <div
            v-for="(value, index) in race.boards[rival]"
            :key="index"
            class="number-face"
            :data-level="levelOf(value)"
            :aria-label="`对手第 ${Math.floor(index / 4) + 1} 行第 ${(index % 4) + 1} 列：${value || '空'}`"
          >
            <span>{{ value || '' }}</span>
          </div>
        </div>
      </section>
    </div>
    <div class="number-directions race-directions" role="group" aria-label="移动方向">
      <button
        v-for="direction in directions"
        :key="direction.id"
        class="game-button"
        :aria-label="direction.label"
        :title="direction.label"
        :disabled="!canMove"
        @click="move(direction.id)"
      >
        <component :is="direction.icon" :size="20" aria-hidden="true" />
      </button>
    </div>
    <p class="room-help race-help">
      先合成 2048 立即获胜；时间到或双方棋盘停住时，比分高者获胜。剩余
      {{ remaining ?? 0 }} 秒。
    </p>
    <GameResult
      v-if="resultText"
      :message="resultText + (game.result?.message ? ' ' + game.result.message : '')"
      :tone="game.result?.winners.length ? (game.result.winners.includes(seat) ? 'success' : 'ended') : 'ended'"
    />
  </div>
</template>
