<script setup lang="ts">
import { inject, onBeforeUnmount, onMounted, ref } from 'vue'
import { Pause, Play, RotateCcw } from 'lucide-vue-next'
import GameFullscreenButton from './GameFullscreenButton.vue'
import { gameFullscreenKey } from './fullscreen'

const fullscreen = inject(gameFullscreenKey)!
const frame = ref<HTMLIFrameElement>()
const active = ref(false)
const ready = ref(false)
const error = ref(false)
const attempt = ref(0)
let timeout: ReturnType<typeof setTimeout> | undefined
function command(type: string) {
  frame.value?.contentWindow?.postMessage({ channel: 'homepage-saltline', type }, '*')
}
function start() {
  clearTimeout(timeout)
  command('stop')
  ready.value = false
  error.value = false
  attempt.value++
  active.value = true
  timeout = setTimeout(() => {
    error.value = true
  }, 60000)
}
function receive(event: MessageEvent) {
  if (event.source !== frame.value?.contentWindow || event.origin !== 'null') return
  if (event.data?.channel !== 'homepage-saltline') return
  if (event.data.type === 'ready') {
    clearTimeout(timeout)
    ready.value = true
    error.value = false
  } else if (event.data.type === 'error') {
    clearTimeout(timeout)
    error.value = true
  } else if (event.data.type === 'exit-fullscreen' && fullscreen.active.value) {
    void fullscreen.toggle()
  } else if (event.data.type === 'toggle-fullscreen') {
    void fullscreen.toggle()
  }
}
function pause() {
  command('pause')
}
function visibility() {
  if (document.hidden) pause()
}
onMounted(() => {
  window.addEventListener('message', receive)
  window.addEventListener('blur', pause)
  document.addEventListener('visibilitychange', visibility)
})
onBeforeUnmount(() => {
  clearTimeout(timeout)
  command('stop')
  window.removeEventListener('message', receive)
  window.removeEventListener('blur', pause)
  document.removeEventListener('visibilitychange', visibility)
})
</script>

<template>
  <div class="saltline-layout">
    <div class="saltline-toolbar">
      <p>Saltline <span>· 中文版</span></p>
      <div class="game-restart-actions">
        <button v-if="ready" class="game-button" @click="pause">
          <Pause :size="16" aria-hidden="true" />暂停
        </button>
        <button v-if="active" class="game-button" @click="start">
          <RotateCcw :size="16" aria-hidden="true" />重新载入
        </button>
        <GameFullscreenButton />
      </div>
    </div>
    <div class="saltline-stage" :aria-busy="active && !ready && !error">
      <iframe
        v-if="active"
        :key="attempt"
        ref="frame"
        class="saltline-frame"
        src="/game-assets/saltline/runtime.html?q=low"
        title="Saltline 中文版游戏画面"
        sandbox="allow-scripts allow-pointer-lock"
        allow="gamepad"
        :inert="!ready || error"
        @error="error = true"
      ></iframe>
      <div v-if="!active || !ready || error" class="saltline-launch">
        <p class="overline">RAIN / RELAYS / EXTRACTION</p>
        <h2>SALTLINE</h2>
        <p v-if="error" role="alert">
          游戏暂时未能启动。请使用支持 WebGL 2 的浏览器，或重新载入再试。
        </p>
        <p v-else-if="active" role="status">正在生成雨港、材质与声音，首次载入可能需要一点时间……</p>
        <p v-else>穿过雨幕中的港区，切断中继，找到归途。</p>
        <button v-if="!active || error" class="game-button" @click="start">
          <Play :size="18" aria-hidden="true" />{{ error ? '重新载入' : '载入游戏' }}
        </button>
        <p v-if="!active" class="saltline-launch-note">
          电脑使用键鼠，手机支持触屏操作。横屏或全屏更舒适。
        </p>
      </div>
    </div>
    <p class="saltline-credit">
      原作：<a
        href="https://claude.ai/artifact/BGY1SztrAYcJQHSsnHHGmp"
        target="_blank"
        rel="noopener noreferrer"
        >Felix Rieseberg</a
      >（Claude Fable 5.2） · 汉化：前端嘛。<br />
      原作及汉化许可待确认；内嵌 Three.js r180 使用 MIT。<a
        href="/licenses/saltline.txt"
        target="_blank"
        rel="noopener noreferrer"
        >来源与许可声明</a
      >
    </p>
  </div>
</template>
