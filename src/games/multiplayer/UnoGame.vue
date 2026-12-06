<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowLeftRight, Hand, RotateCcw, SkipForward } from 'lucide-vue-next'
import GameResult from '../GameResult.vue'
import { unoValueNames } from '../uno'
import type { GameView, RoomPlayer, RoomCommand } from './types'

const props = defineProps<{
  game: GameView
  players: RoomPlayer[]
  seat: number
  enabled: boolean
  pending: boolean
}>()
const emit = defineEmits<{ action: [command: Omit<RoomCommand, 'revision'>] }>()

const uno = computed(() => props.game.uno!)
const playable = computed(() => new Set(uno.value.playable))
const canAct = computed(
  () => props.enabled && !props.pending && uno.value.turn === props.seat && uno.value.finished === null,
)
const picking = ref<number | null>(null)
const nameOf = (seat: number) => props.players.find((p) => p.seat === seat)?.name ?? '离开的玩家'
const resultText = computed(() =>
  uno.value.finished === null
    ? ''
    : uno.value.finished === props.seat
      ? '你赢了！率先出完手牌。'
      : nameOf(uno.value.finished) + '率先出完手牌。',
)
const functionalValues = new Set(['skip', 'reverse', 'draw2', 'wild', 'wild4'])
const valueLabel = (value: string) =>
  functionalValues.has(value)
    ? unoValueNames[value as keyof typeof unoValueNames]
    : value
const valueIcon = (value: string) =>
  value === 'skip' ? SkipForward : value === 'reverse' ? ArrowLeftRight : null

function play(cardId: number, color?: number) {
  if (!canAct.value) return
  emit('action', { type: 'move', card: cardId, ...(color !== undefined ? { color } : {}) })
  picking.value = null
}
function clickCard(cardId: number, color: number) {
  if (!canAct.value) return
  if (color === 4) picking.value = picking.value === cardId ? null : cardId
  else play(cardId)
}
function drawCard() {
  if (canAct.value && !uno.value.drawn) emit('action', { type: 'move', action: 'draw' })
}
function pass() {
  if (canAct.value && uno.value.drawn) emit('action', { type: 'move', action: 'pass' })
}
</script>

<template>
  <div class="game-layout">
    <section class="game-surface uno-surface" aria-label="UNO 联机对局">
      <div class="game-toolbar">
        <div class="game-stats">
          <div>
            <span>当前牌面</span>
            <strong class="uno-top-label">
              <span v-if="game.uno?.top" class="uno-chip" :data-color="game.uno.top.color">{{
                valueLabel(game.uno.top.value)
              }}</span>
              <span v-if="game.uno?.called !== null && game.uno?.called !== undefined" class="uno-called"
                >指定 {{ ['红', '黄', '绿', '蓝'][game.uno.called] }}色</span
              >
            </strong>
          </div>
          <div>
            <span>出牌方向</span
            ><strong
              ><component
                :is="uno.direction === 1 ? RotateCcw : ArrowLeftRight"
                :size="18"
                aria-hidden="true"
              />{{ uno.direction === 1 ? '顺时针' : '逆时针' }}</strong
            >
          </div>
        </div>
        <div class="game-actions">
          <button class="game-button" :disabled="!canAct || uno.drawn" @click="drawCard">
            <Hand :size="16" aria-hidden="true" />抽一张
          </button>
          <button class="game-button" :disabled="!canAct || !uno.drawn" @click="pass">
            过
          </button>
        </div>
      </div>
      <div class="uno-seats" role="list" aria-label="玩家席次">
        <article
          v-for="seatIndex in uno.counts.length"
          :key="seatIndex"
          class="uno-seat"
          role="listitem"
          :class="{
            'is-self': seatIndex - 1 === seat,
            'is-turn': uno.turn === seatIndex - 1 && uno.finished === null,
          }"
        >
          <strong>{{ seatIndex - 1 === seat ? '我' : nameOf(seatIndex - 1) }}</strong>
          <span>{{ uno.counts[seatIndex - 1] }} 张</span>
        </article>
      </div>
      <div class="uno-hand" role="group" aria-label="你的手牌">
        <button
          v-for="card in uno.hand"
          :key="card.id"
          class="uno-card"
          :data-color="card.color"
          :class="{ 'is-playable': playable.has(card.id) && canAct }"
          :disabled="!canAct || !playable.has(card.id)"
          :aria-label="`出牌 ${['红', '黄', '绿', '蓝', '万能'][card.color]} ${valueLabel(card.value)}`"
          @click="clickCard(card.id, card.color)"
        >
          <component
            v-if="valueIcon(card.value) && card.color !== 4"
            :is="valueIcon(card.value)"
            :size="20"
            aria-hidden="true"
          />
          <span>{{ valueLabel(card.value) }}</span>
          <small v-if="card.color === 4" class="uno-card-wild" aria-hidden="true"></small>
        </button>
        <p v-if="!uno.hand.length" class="room-help">手牌已出完。</p>
      </div>
      <p v-if="uno.drawn && canAct" class="room-help" role="status">
        已抽一张牌，能出就点牌面，不能出就点「过」。
      </p>
      <p v-if="!canAct && uno.finished === null" class="room-help" role="status">
        {{ props.pending ? '操作正在同步…' : '等待其他玩家出牌。' }}
      </p>
      <div v-if="picking !== null" class="uno-pick" role="group" aria-label="选择万能牌颜色">
        <button
          v-for="color in ['红', '黄', '绿', '蓝']"
          :key="color"
          class="uno-card uno-pick-card"
          :data-color="color === '红' ? 0 : color === '黄' ? 1 : color === '绿' ? 2 : 3"
          :aria-label="'指定' + color + '色'"
          @click="play(picking, color === '红' ? 0 : color === '黄' ? 1 : color === '绿' ? 2 : 3)"
        >
          <span>{{ color }}</span>
        </button>
      </div>
      <GameResult v-if="resultText" :message="resultText" :tone="uno.finished === seat ? 'success' : 'ended'" />
    </section>
  </div>
</template>
