<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, provide, ref } from 'vue'
import { ArrowLeft } from 'lucide-vue-next'
import SiteFooter from '../components/SiteFooter.vue'
import GameGuide from './GameGuide.vue'
import SegmentedControl from '../components/SegmentedControl.vue'
import { isOnlineKind } from './multiplayer/types'
import { savedRoom } from './multiplayer/useGameRoom'
import { gameCatalog, type GameId } from './catalog'
import { isEmbeddedGameId } from './embeddedGames'
import { gameFullscreenKey } from './fullscreen'
import { useGameMotion } from './useGameMotion'
import { useGameFit } from './useGameFit'
import { usePageLoading } from '../composables/usePageLoading'

const props = defineProps<{ id: GameId }>()
const game = computed(() => gameCatalog[props.id])
// UNO ships online-only: there is no local bot table, so the page opens in
// room mode and hides the single/online switch.
const onlineOnly = computed(() => props.id === 'uno')
const mode = ref<'single' | 'online'>(
  savedRoom()?.kind === props.id || onlineOnly.value ? 'online' : 'single',
)
const onlineComponent = defineAsyncComponent(() => import('./multiplayer/MultiplayerGame.vue'))
const roomComponent = ref<{ requestLeave: () => void }>()
function changeMode(value: 'single' | 'online') {
  if (value === mode.value) return
  if (mode.value === 'online' && roomComponent.value) roomComponent.value.requestLeave()
  else mode.value = value
}
const { pending, resolved, failed } = usePageLoading()
const embeddedGame = defineAsyncComponent(() => import('./EmbeddedGame.vue'))
const components = {
  twenty48: defineAsyncComponent(() => import('./NumberGame.vue')),
  minesweeper: defineAsyncComponent(() => import('./MinesweeperGame.vue')),
  solitaire: defineAsyncComponent(() => import('./SolitaireGame.vue')),
  tetris: defineAsyncComponent(() => import('./TetrisGame.vue')),
  sudoku: defineAsyncComponent(() => import('./SudokuGame.vue')),
  xiangqi: defineAsyncComponent(() => import('./BoardGame.vue')),
  gomoku: defineAsyncComponent(() => import('./BoardGame.vue')),
  snake: defineAsyncComponent(() => import('./SnakeGame.vue')),
  popstar: defineAsyncComponent(() => import('./PopstarGame.vue')),
  huarongdao: defineAsyncComponent(() => import('./HuarongdaoGame.vue')),
  jump: defineAsyncComponent(() => import('./JumpGame.vue')),
  chess: defineAsyncComponent(() => import('./ChessGame.vue')),
  go: defineAsyncComponent(() => import('./GoGame.vue')),
  doudizhu: defineAsyncComponent(() => import('./DoudizhuGame.vue')),
  junqi: defineAsyncComponent(() => import('./JunqiGame.vue')),
  billiards: defineAsyncComponent(() => import('./BilliardsGame.vue')),
  saltline: defineAsyncComponent(() => import('./SaltlineGame.vue')),
  'cube-composer': defineAsyncComponent(() => import('./CubeComposerGame.vue')),
  'monochrome-race': defineAsyncComponent(() => import('./MonochromeRaceGame.vue')),
  eworm: defineAsyncComponent(() => import('./EwormGame.vue')),
  handle: defineAsyncComponent(() => import('./HandleGame.vue')),
  uno: defineAsyncComponent(() => import('./multiplayer/UnoGame.vue')),
}
const frameInPlace = computed(() => props.id === 'saltline' || isEmbeddedGameId(props.id))
const fullscreen = ref(false)
const fullscreenDialog = ref<HTMLDialogElement>()
const viewport = ref<HTMLElement>()
const fitFrame = ref<HTMLElement>()
const fitContent = ref<HTMLElement>()
const { scale, fit } = useGameFit(fullscreen, fitFrame, fitContent)
const placeholderHeight = ref(0)
const motion = useGameMotion()
let previousScroll = { left: 0, top: 0 }
let transition = 0
let leaving = false
function currentDialog() {
  // Teleport reloads iframes, so switch their existing dialog between display modes.
  return frameInPlace.value
    ? (viewport.value as HTMLDialogElement | undefined)
    : fullscreenDialog.value
}
function focusToggle() {
  viewport.value
    ?.querySelector<HTMLButtonElement>('.game-fullscreen-toggle')
    ?.focus({ preventScroll: true })
}
async function fade(element: HTMLElement | undefined, from: number, to: number, duration: number) {
  await motion.settle([
    motion.animate(element, [{ opacity: from }, { opacity: to }], { duration, fill: 'both' }),
  ])
}
async function toggleFullscreen() {
  if (leaving) return
  const current = ++transition
  const dialog = currentDialog()
  const opacity = dialog ? Number(getComputedStyle(dialog).opacity) : 1
  motion.cancel()
  if (fullscreen.value) {
    leaving = true
    await fade(dialog, opacity, 0, 140)
    if (current !== transition) return
    fullscreen.value = false
    await nextTick()
    if (current !== transition) return
    dialog?.close()
    if (frameInPlace.value) dialog?.show()
    document.documentElement.classList.remove('game-fullscreen-open')
    window.scrollTo({ ...previousScroll, behavior: 'instant' })
    leaving = false
    focusToggle()
    await fade(viewport.value, 0, 1, 120)
  } else {
    previousScroll = { left: window.scrollX, top: window.scrollY }
    // Keep the document canvas and footer stationary while Teleport moves the game.
    placeholderHeight.value = viewport.value?.getBoundingClientRect().height ?? 0
    if (frameInPlace.value) dialog?.close()
    dialog?.showModal()
    fullscreen.value = true
    document.documentElement.classList.add('game-fullscreen-open')
    await nextTick()
    if (current !== transition) return
    fit()
    focusToggle()
    await fade(dialog, 0, 1, 180)
  }
}
provide(gameFullscreenKey, {
  active: fullscreen,
  toggle: toggleFullscreen,
  scale,
  fit,
  overlay: fullscreenDialog,
})
function closeFullscreen() {
  if (fullscreen.value) void toggleFullscreen()
}
onBeforeUnmount(() => {
  transition++
  fullscreen.value = false
  currentDialog()?.close()
  document.documentElement.classList.remove('game-fullscreen-open')
})
</script>

<template>
  <div>
    <main id="main" class="game-main shell" :class="`game-page-${id}`">
      <a href="/game" class="tool-back"><ArrowLeft :size="16" aria-hidden="true" />全部游戏</a>
      <header class="game-heading">
        <div>
          <p class="overline">{{ game.label }}</p>
          <h1>{{ game.name }}</h1>
        </div>
      </header>
      <div :style="{ minHeight: fullscreen ? `${placeholderHeight}px` : undefined }">
        <Teleport :to="fullscreenDialog || 'body'" :disabled="!fullscreen || frameInPlace">
          <component
            :is="frameInPlace ? 'dialog' : 'section'"
            ref="viewport"
            class="game-viewport"
            :open="frameInPlace ? true : undefined"
            :class="{
              'is-fullscreen': fullscreen,
              'saltline-dialog': id === 'saltline',
              'game-frame-dialog': frameInPlace,
              'game-fullscreen-dialog': frameInPlace && fullscreen,
            }"
            :style="{
              '--game-fit-min':
                id === 'solitaire'
                  ? '560px'
                  : id === 'minesweeper'
                    ? '440px'
                    : id === 'doudizhu' || id === 'junqi' || id === 'billiards'
                      ? '320px'
                      : '360px',
              '--game-fit-max':
                id === 'solitaire' || id === 'doudizhu' || id === 'billiards' ? '1100px' : '760px',
            }"
            :aria-label="game.name"
            @cancel.prevent="closeFullscreen"
          >
            <div ref="fitFrame" class="game-play-content">
              <div ref="fitContent" class="game-fit-content">
                <SegmentedControl
                  v-if="isOnlineKind(id) && !onlineOnly"
                  class="game-mode-control"
                  :model-value="mode"
                  :options="[
                    { value: 'single', label: '单机对战' },
                    { value: 'online', label: '朋友联机' },
                  ]"
                  label="游戏模式"
                  @update:model-value="changeMode"
                />
                <GameGuide :id="id" :online="mode === 'online'" />
                <p v-if="failed" class="game-load-feedback" role="alert">
                  游戏暂时未能加载，请重新加载后再试。
                </p>
                <Suspense v-else @pending="pending" @resolve="resolved">
                  <component
                    v-if="mode === 'online' && isOnlineKind(id)"
                    :is="onlineComponent"
                    ref="roomComponent"
                    :key="id + '-online'"
                    :kind="id"
                    @left="mode = 'single'"
                  />
                  <component
                    v-else-if="isEmbeddedGameId(id)"
                    :is="embeddedGame"
                    :key="id"
                    :game-id="id"
                  />
                  <component
                    v-else
                    :is="components[id]"
                    :key="id"
                    v-bind="id === 'xiangqi' || id === 'gomoku' ? { kind: id } : {}"
                  />
                </Suspense>
              </div>
            </div>
          </component>
        </Teleport>
      </div>
    </main>
    <SiteFooter />
    <dialog
      ref="fullscreenDialog"
      class="game-fullscreen-dialog"
      :aria-label="`${game.name}，网页全屏`"
      @cancel.prevent="closeFullscreen"
      @close="closeFullscreen"
    ></dialog>
  </div>
</template>
