<script setup lang="ts">
import { computed, inject, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Pause, Play, RotateCcw } from 'lucide-vue-next'
import GameFullscreenButton from './GameFullscreenButton.vue'
import { gameFullscreenKey } from './fullscreen'
import { embeddedGames, type EmbeddedGameId } from './embeddedGames'
import { gameCatalog } from './catalog'

const props = defineProps<{ gameId: EmbeddedGameId }>()
const game = embeddedGames[props.gameId]
const name = gameCatalog[props.gameId].name

const fullscreen = inject(gameFullscreenKey)!
const frame = ref<HTMLIFrameElement>()
const stage = ref<HTMLElement>()
const resumeButton = ref<HTMLButtonElement>()
const status = ref<'idle' | 'loading' | 'playing' | 'paused' | 'error'>('idle')
const unsupported = ref(false)
const attempt = ref(0)
const towerMode = ref<'campaign' | 'endless'>('campaign')
const runtimeUrl = computed(() => {
  const path = `/game-assets/${props.gameId}/runtime.html`
  return props.gameId === 'elematter' && towerMode.value === 'endless'
    ? `${path}?mode=endless`
    : path
})
const channel = `homepage-${props.gameId}`
let timeout: ReturnType<typeof setTimeout> | undefined

function command(type: 'pause' | 'resume') {
  frame.value?.contentWindow?.postMessage({ channel, type }, '*')
}

function syncFullscreen(active: boolean) {
  frame.value?.contentWindow?.postMessage({ channel, type: 'fullscreen', active }, '*')
}
watch(fullscreen.active, syncFullscreen)
function fail() {
  clearTimeout(timeout)
  status.value = 'error'
}
function start() {
  const focusStage = stage.value?.contains(document.activeElement)
  clearTimeout(timeout)
  if (props.gameId === 'fireboy-watergirl-4') {
    const gl = document.createElement('canvas').getContext('webgl2')
    unsupported.value = !gl || !window.WebAssembly
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    if (unsupported.value) return fail()
  }
  status.value = 'loading'
  attempt.value++
  timeout = setTimeout(fail, props.gameId === 'fireboy-watergirl-4' ? 60000 : 12000)
  if (focusStage) stage.value?.focus({ preventScroll: true })
}
watch(towerMode, () => {
  if (attempt.value) start()
})
function pause(focus = false) {
  if (status.value !== 'playing' || !game.canPause) return
  command('pause')
  status.value = 'paused'
  if (focus) void nextTick(() => resumeButton.value?.focus({ preventScroll: true }))
}
function resume() {
  command('resume')
  status.value = 'playing'
  void nextTick(() => frame.value?.focus({ preventScroll: true }))
}
function receive(event: MessageEvent) {
  if (event.source !== frame.value?.contentWindow || event.origin !== 'null') return
  if (event.data?.channel !== channel) return
  if (event.data.type === 'ready' && status.value === 'loading') {
    clearTimeout(timeout)
    status.value = 'playing'
    syncFullscreen(fullscreen.active.value)
    if (document.hidden) pause()
    else if (document.activeElement === stage.value) {
      void nextTick(() => frame.value?.focus({ preventScroll: true }))
    }
  } else if (event.data.type === 'error') {
    fail()
  } else if (event.data.type === 'restart') {
    start()
  } else if (event.data.type === 'escape') {
    if (fullscreen.active.value) void fullscreen.toggle()
    else pause(true)
  }
}
function visibility() {
  if (document.hidden) pause()
}
onMounted(() => {
  window.addEventListener('message', receive)
  document.addEventListener('visibilitychange', visibility)
})
onBeforeUnmount(() => {
  clearTimeout(timeout)
  window.removeEventListener('message', receive)
  document.removeEventListener('visibilitychange', visibility)
})
</script>

<template>
  <section class="embedded-layout game-surface" :data-game="gameId" :aria-label="name">
    <div class="embedded-toolbar">
      <div v-if="gameId === 'elematter'" class="game-select">
        <label for="elematter-mode">游戏模式</label>
        <select id="elematter-mode" v-model="towerMode">
          <option value="campaign">战役模式</option>
          <option value="endless">无尽模式</option>
        </select>
      </div>
      <div class="game-restart-actions">
        <button
          v-if="status === 'playing' && game.canPause"
          class="game-button"
          @click="pause(true)"
        >
          <Pause :size="16" aria-hidden="true" />暂停
        </button>
        <button v-if="attempt && status !== 'error'" class="game-button" @click="start">
          <RotateCcw :size="16" aria-hidden="true" />重开
        </button>
        <GameFullscreenButton />
      </div>
    </div>
    <div ref="stage" class="embedded-stage" tabindex="-1" :aria-busy="status === 'loading'">
      <iframe
        v-if="attempt && status !== 'error'"
        :key="attempt"
        ref="frame"
        :src="runtimeUrl"
        :title="`${name}游戏画面`"
        sandbox="allow-scripts"
        :inert="status !== 'playing'"
        @error="fail"
      ></iframe>
      <Transition name="game-feedback">
        <div
          v-if="status !== 'playing'"
          class="embedded-overlay"
          :class="{ 'is-paused': status === 'paused', 'is-idle': status === 'idle' }"
        >
          <p v-if="status === 'loading'" role="status">正在载入游戏画面……</p>
          <template v-else-if="status === 'paused'">
            <p role="status">游戏已暂停</p>
            <button ref="resumeButton" class="game-button" @click="resume">
              <Play :size="16" aria-hidden="true" />继续
            </button>
          </template>
          <template v-else>
            <p v-if="unsupported" role="alert">
              请使用支持 WebGL 2 和 WebAssembly 的浏览器，并开启硬件加速。
            </p>
            <p v-else-if="status === 'error'" role="alert">游戏暂时未能载入。</p>
            <button class="game-button" @click="start">
              <Play :size="16" aria-hidden="true" />{{
                status === 'error' ? '重新载入' : '载入游戏'
              }}
            </button>
          </template>
        </div>
      </Transition>
    </div>
    <p v-if="!('repository' in game)" class="games-source">
      <span>{{ game.original }}</span>
      <a href="/game-assets/fireboy-watergirl-4/LICENSE_MIT.txt">Ruffle · MIT 许可</a>
    </p>
    <p v-else class="games-source">
      原作
      <a :href="game.repository" target="_blank" rel="noopener noreferrer">{{ game.original }}</a>
      <a :href="`/licenses/${gameId}.txt`">MIT 许可</a>
      <a v-if="game.extraLicense" :href="game.extraLicense">音效声明</a>
    </p>
  </section>
</template>
