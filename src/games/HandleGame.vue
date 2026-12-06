<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { Lightbulb, RotateCcw, Send } from 'lucide-vue-next'
import GameFullscreenButton from './GameFullscreenButton.vue'
import GameResult from './GameResult.vue'
import SegmentedControl from '../components/SegmentedControl.vue'
import {
  answers,
  dailyDate,
  isKnownIdiom,
  localDailyIndex,
  matchGuess,
  maxGuesses,
  type Answer,
  type CharFeedback,
} from './handle/logic'

type Mode = 'daily' | 'practice'
type Row = { idiom: string; feedback: CharFeedback[] }
const storageKey = 'homepage-handle-daily'
const mode = ref<Mode>('daily')
const answer = ref<Answer | null>(null)
const rows = ref<Row[]>([])
const input = ref('')
const notice = ref('')
const won = ref(false)
const lost = ref(false)
const showHint = ref(false)
const loading = ref(true)
const dictionary = ref<Set<string> | null>(null)
const attempts = computed(() => rows.value.length)
const busy = computed(() => !answer.value || lost.value || won.value)
const masked = computed(() =>
  !answer.value ? '……' : won.value ? answer.value.idiom : answer.value.idiom.replace(/./g, '?'),
)

let practiceSeed = 0
function pickPractice() {
  practiceSeed++
  answer.value = answers[(practiceSeed * 7919 + Date.now()) % answers.length]!
}
async function loadDaily() {
  loading.value = true
  try {
    const response = await fetch('/api/handle/daily')
    if (!response.ok) throw new Error(String(response.status))
    const value = (await response.json()) as { date?: string; index?: number }
    if (typeof value.index !== 'number' || !(value.index >= 0) || value.index >= answers.length)
      throw new Error('bad index')
    answer.value = answers[value.index]!
  } catch {
    // The local derivation mirrors the Worker, so it is a safe fallback.
    answer.value = answers[localDailyIndex()]!
  } finally {
    loading.value = false
    restore()
  }
}
function resetBoard() {
  rows.value = []
  won.value = false
  lost.value = false
  showHint.value = false
  notice.value = ''
}
function restore() {
  resetBoard()
  let stored: { date: string; guesses: string[] } | null = null
  try {
    stored = JSON.parse(localStorage.getItem(storageKey) ?? 'null') as {
      date: string
      guesses: string[]
    } | null
  } catch {
    stored = null
  }
  if (stored && stored.date === dailyDate() && Array.isArray(stored.guesses))
    for (const guess of stored.guesses) submit(guess, true)
}
function remember() {
  if (mode.value !== 'daily' || !answer.value) return
  try {
    localStorage.setItem(
      storageKey,
      JSON.stringify({ date: dailyDate(), guesses: rows.value.map((row) => row.idiom) }),
    )
  } catch {
    /* storage is best-effort; the round continues without persistence */
  }
}
function submit(raw?: string, silent = false) {
  if (!answer.value || busy.value) return
  const guess = (raw ?? input.value).trim()
  notice.value = ''
  if (!isKnownIdiom(guess)) {
    if (!silent) notice.value = '请输入 4 个汉字的成语。'
    return
  }
  if (dictionary.value && !dictionary.value.has(guess)) {
    if (!silent) notice.value = '词库里没有这个成语，换一个试试。'
    return
  }
  const feedback = matchGuess(guess, answer.value)
  if (!feedback) return
  rows.value.push({ idiom: guess, feedback })
  input.value = ''
  if (guess === answer.value.idiom) won.value = true
  else if (rows.value.length >= maxGuesses) lost.value = true
  remember()
}
function switchMode(value: Mode) {
  if (mode.value === value) return
  mode.value = value
  if (value === 'daily') void loadDaily()
  else {
    resetBoard()
    pickPractice()
  }
}
function restart() {
  if (mode.value === 'daily') {
    resetBoard()
    notice.value = '已清空本页记录，重新开始猜。'
  } else pickPractice()
}
const dictionaryRequest = new AbortController()
onMounted(async () => {
  void loadDaily()
  try {
    const response = await fetch('/game-assets/handle/idioms.txt', {
      signal: dictionaryRequest.signal,
    })
    const text = await response.text()
    dictionary.value = new Set(text.split('\n').map((line) => line.trim()).filter(Boolean))
  } catch {
    /* offline words stay allowed; matching still works locally */
  }
})
onBeforeUnmount(() => dictionaryRequest.abort())
</script>

<template>
  <div class="game-layout">
    <section class="game-surface handle-surface" aria-label="汉兜成语猜词">
      <div class="game-toolbar">
        <div class="game-stats">
          <div>
            <span>已尝试</span><strong>{{ attempts }}<small> / {{ maxGuesses }}</small></strong>
          </div>
          <div>
            <span>今日答案</span><strong class="handle-answer">{{ masked }}</strong>
          </div>
        </div>
        <div class="game-actions">
          <button class="game-button" :disabled="!attempts" @click="restart">
            <RotateCcw :size="16" aria-hidden="true" />清空重猜
          </button>
          <GameFullscreenButton />
        </div>
      </div>
      <SegmentedControl
        class="handle-mode"
        :model-value="mode"
        :options="[
          { value: 'daily', label: '每日一题' },
          { value: 'practice', label: '练习模式' },
        ]"
        label="汉兜模式"
        @update:model-value="switchMode"
      />
      <p v-if="loading" class="room-help" role="status">正在准备今日的成语……</p>
      <div
        v-else
        class="handle-board"
        role="log"
        aria-label="猜词记录"
        aria-live="polite"
      >
        <p v-if="!rows.length" class="room-help handle-empty">
          输入一个四字成语开始。答案就在词库里，八次机会。
        </p>
        <div
          v-for="(row, rowIndex) in rows"
          :key="row.idiom + rowIndex"
          class="handle-row"
        >
          <div
            v-for="(tile, tileIndex) in row.feedback"
            :key="tileIndex"
            class="handle-tile"
            :data-match="tile.char"
          >
            <span class="handle-char">{{ row.idiom[tileIndex] }}</span>
            <span class="handle-py">
              <em :data-match="tile.initial">{{ tile.pinyin.initial || '·' }}</em
              ><em :data-match="tile.final">{{ tile.pinyin.final }}</em
              ><em :data-match="tile.tone">{{ tile.pinyin.tone || '·' }}</em>
            </span>
          </div>
        </div>
      </div>
      <p v-if="notice" class="room-help" role="alert">{{ notice }}</p>
      <form class="handle-form" @submit.prevent="submit()">
        <input
          v-model="input"
          class="handle-input"
          maxlength="4"
          placeholder="输入一个四字成语"
          :disabled="busy || loading"
          autocomplete="off"
          enterkeyhint="send"
          aria-label="猜一个四字成语"
        />
        <button class="game-button room-primary" :disabled="busy || loading" aria-label="提交猜测">
          <Send :size="16" aria-hidden="true" />提交
        </button>
        <button
          v-if="answer?.hint"
          type="button"
          class="game-button"
          @click="showHint = !showHint"
        >
          <Lightbulb :size="16" aria-hidden="true" />{{ showHint ? '提示：' + answer.hint : '看提示' }}
        </button>
      </form>
      <GameResult
        v-if="won && answer"
        :message="`猜到了！今日成语就是「${answer.idiom}」，共用了 ${attempts} 次。`"
        tone="success"
      />
      <GameResult
        v-else-if="lost && answer"
        :message="`今天没猜到。答案是「${answer.idiom}」，明天再来。`"
        tone="ended"
      />
      <p class="room-help handle-legend">
        每个字按四项比对：蓝色正确、棕色存在但位置不对、灰色没有。字、声母、韵母、声调各自独立判断。
      </p>
    </section>
  </div>
</template>
