<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowUpRight } from 'lucide-vue-next'
import SiteFooter from '../components/SiteFooter.vue'
import SiteSticker from '../components/SiteSticker.vue'
import SegmentedControl from '../components/SegmentedControl.vue'
import { pages } from '../pages'
import { gameCatalog, gameCategories, gameIds, type GameCategory } from './catalog'
import ChessPiece from './ChessPiece.vue'
import { isEmbeddedGameId } from './embeddedGames'
import { useGameMotion } from './useGameMotion'

const route = useRoute()
const router = useRouter()
const categories = [
  { value: 'all' as const, label: '全部' },
  ...Object.entries(gameCategories).map(([value, label]) => ({
    value: value as GameCategory,
    label,
  })),
].map((option) => ({ ...option, controls: 'game-results' }))
const category = computed(() => {
  const value = route.query.category
  return typeof value === 'string' && Object.hasOwn(gameCategories, value)
    ? (value as GameCategory)
    : 'all'
})
const visibleGames = computed(() =>
  category.value === 'all'
    ? gameIds
    : gameIds.filter((id) => gameCatalog[id].group === category.value),
)
function selectCategory(value: GameCategory | 'all') {
  if (value === category.value) return
  void router.replace({
    query: { ...route.query, category: value === 'all' ? undefined : value },
    hash: route.hash,
  })
}
const grid = ref<HTMLElement>()
const motion = useGameMotion()

watch(visibleGames, async (next, previous, onCleanup) => {
  const element = grid.value
  if (!element || motion.reduced.value || document.hidden || !element.animate) return
  let cancelled = false
  onCleanup(() => {
    cancelled = true
  })

  const paths = new Set<string>(next.map((id) => pages[id]))
  const previousPaths = new Set<string>(previous.map((id) => pages[id]))
  const origins = new Map<Element, DOMRect>()
  for (const card of element.children) {
    if (!paths.has(card.getAttribute('href') ?? '')) continue
    const rect = card.getBoundingClientRect()
    if (rect.bottom > 0 && rect.top < window.innerHeight) origins.set(card, rect)
  }
  motion.cancel()

  // Vue removes the old cards in one patch. Measure the new layout before animating.
  await nextTick()
  if (cancelled || motion.reduced.value || document.hidden) return
  const changes = []
  for (const card of element.children) {
    const rect = card.getBoundingClientRect()
    if (rect.top >= window.innerHeight || changes.length === 5) break
    if (rect.bottom <= 0) continue
    const origin = origins.get(card)
    if (origin) {
      const x = origin.left - rect.left
      const y = origin.top - rect.top
      const distance = Math.hypot(x, y)
      if (distance < 1) continue
      const scale = Math.min(1, 56 / distance)
      changes.push({ card, from: { transform: `translate(${x * scale}px, ${y * scale}px)` } })
    } else if (!previousPaths.has(card.getAttribute('href') ?? '')) {
      changes.push({ card, from: { transform: 'translateY(6px)', opacity: 0.8 } })
    }
  }
  void motion.settle(
    changes.map(({ card, from }) =>
      motion.animate(card, [from, { transform: 'none', opacity: 1 }], { duration: 150 }),
    ),
  )
})
</script>

<template>
  <div>
    <main id="main" class="directory-main shell games-directory">
      <section class="directory-intro directory-entry">
        <p class="overline">PLAYGROUND / {{ String(gameIds.length).padStart(2, '0') }}</p>
        <div class="directory-heading">
          <h1>不赶时间，<span class="games-accent">来玩一会儿。</span></h1>
          <SiteSticker mood="play" loading="eager" />
        </div>
        <p>给自己留一点放空的时间。<br />从经典棋盘到开源独立游戏，打开就能玩。</p>
      </section>
      <div class="games-directory-meta">
        <SegmentedControl
          :model-value="category"
          :options="categories"
          class="game-filters"
          label="游戏分类"
          wrap
          @update:model-value="selectCategory"
        />
        <p role="status">{{ visibleGames.length }} 款游戏</p>
      </div>
      <div id="game-results" ref="grid" class="games-grid">
        <a v-for="id in visibleGames" :key="id" :href="pages[id]" class="game-card">
          <div class="game-preview" :class="`game-preview-${id}`" aria-hidden="true">
            <div v-if="id === 'twenty48'" class="preview-numbers">
              <span v-for="n in [2, 4, 8, 16, 32, 64, 128, 2048, 256]" :key="n">{{ n }}</span>
            </div>
            <div v-else-if="id === 'minesweeper'" class="preview-mines">
              <span
                v-for="(n, i) in [
                  '',
                  '',
                  '',
                  '',
                  '',
                  '',
                  '1',
                  '1',
                  '1',
                  '',
                  '',
                  '1',
                  '⚑',
                  '1',
                  '',
                  '',
                  '1',
                  '1',
                  '1',
                  '',
                  '',
                  '',
                  '',
                  '',
                  '',
                ]"
                :key="i"
                :class="{ 'is-number': n }"
                >{{ n }}</span
              >
            </div>
            <div v-else-if="id === 'solitaire'" class="preview-cards">
              <span>J<small>♠</small></span
              ><span>Q<small>♥</small></span
              ><span>K<small>♣</small></span>
            </div>
            <div v-else-if="id === 'tetris'" class="preview-tetris">
              <span
                v-for="i in 48"
                :key="i"
                :class="{
                  'is-filled': [
                    9, 10, 16, 17, 25, 31, 32, 37, 38, 39, 40, 43, 44, 45, 46, 47, 48,
                  ].includes(i),
                }"
              ></span>
            </div>
            <div v-else-if="id === 'sudoku'" class="preview-sudoku">
              <span v-for="(n, i) in [1, '', 9, '', 5, '', 7, '', 3]" :key="i">{{ n }}</span>
            </div>
            <div v-else-if="id === 'xiangqi'" class="preview-xiangqi">
              <span>马</span><span>帅</span><span>炮</span>
            </div>
            <div v-else-if="id === 'gomoku' || id === 'go'" class="preview-gomoku">
              <span
                v-for="i in 25"
                :key="i"
                :class="{
                  'is-black': (id === 'go' ? [7, 11, 17, 13] : [7, 13, 19]).includes(i),
                  'is-white': (id === 'go' ? [12, 18, 19] : [8, 12, 18]).includes(i),
                }"
              ></span>
            </div>
            <div v-else-if="id === 'snake'" class="preview-snake">
              <span
                v-for="i in 36"
                :key="i"
                :class="{
                  'is-body': [14, 20, 26, 27, 28, 22, 16, 10].includes(i),
                  'is-head': i === 10,
                  'is-food': i === 12,
                }"
                >{{ i === 10 ? '••' : i === 12 ? '●' : '' }}</span
              >
            </div>
            <div v-else-if="id === 'popstar'" class="preview-popstar">
              <span
                v-for="(color, i) in [0, 1, 1, 2, 0, 3, 1, 2, 3, 3, 4, 4, 0, 2, 4, 4]"
                :key="i"
                class="star-gem"
                :data-color="color"
                >★</span
              >
            </div>
            <div v-else-if="id === 'huarongdao'" class="preview-sliding">
              <span
                v-for="(tile, i) in [1, 2, 3, 4, 0, 6, 7, 5, 8]"
                :key="i"
                :class="{ 'is-empty': !tile }"
                >{{ tile || '' }}</span
              >
            </div>
            <div v-else-if="id === 'jump'" class="preview-jump">
              <span class="preview-jump-platform"></span><span class="preview-jump-platform"></span>
              <span class="preview-jump-path"></span><span class="preview-jump-person"></span>
            </div>
            <div v-else-if="id === 'chess'" class="preview-chess">
              <span
                v-for="i in 16"
                :key="i"
                :class="{ 'is-dark': (Math.floor((i - 1) / 4) + ((i - 1) % 4)) % 2 === 1 }"
                ><ChessPiece v-if="i === 6" piece="k" side="b" /><ChessPiece
                  v-if="i === 11"
                  piece="n"
                  side="w"
              /></span>
            </div>
            <div v-else-if="id === 'doudizhu'" class="preview-cards">
              <span>地主</span><span>2</span><span>王</span>
            </div>
            <div v-else-if="id === 'junqi'" class="preview-xiangqi">
              <span>军</span><span>旗</span><span>雷</span>
            </div>
            <div v-else-if="id === 'handle'" class="preview-handle">
              <span data-match="none">猜</span><span data-match="misplaced">词</span
              ><span data-match="exact">成</span><span data-match="none">语</span>
            </div>
            <div v-else-if="id === 'billiards'" class="preview-billiards">
              <span class="preview-billiard-cue"></span><span class="preview-billiard-line"></span>
              <span class="preview-billiard-eight">8</span
              ><span class="preview-billiard-solid">1</span>
              <span class="preview-billiard-stripe">9</span>
            </div>
            <div v-else-if="id === 'saltline'" class="preview-saltline">
              <img
                src="/images/games/saltline-cover.webp"
                srcset="
                  /images/games/saltline-cover-small.webp  640w,
                  /images/games/saltline-cover.webp       1280w
                "
                sizes="(max-width: 480px) calc(100vw - 36px), (max-width: 760px) calc((100vw - 56px) / 2), (max-width: 1050px) calc((100vw - 88px) / 3), 370px"
                width="1280"
                height="720"
                alt=""
                loading="lazy"
                decoding="async"
              />
              <div class="preview-saltline-caption">
                <strong>SALTLINE</strong><span>雨港 · 中继 · 撤离</span>
              </div>
            </div>
            <img
              v-else-if="
                id === 'cube-composer' ||
                id === 'monochrome-race' ||
                id === 'eworm' ||
                isEmbeddedGameId(id)
              "
              class="game-preview-capture"
              :src="`/images/games/${id}-cover.webp`"
              width="768"
              height="432"
              alt=""
              loading="lazy"
              decoding="async"
            />
            <span class="game-preview-index">{{
              String(gameIds.indexOf(id) + 1).padStart(2, '0')
            }}</span>
          </div>
          <div class="game-card-content">
            <p class="overline">{{ gameCatalog[id].label }}</p>
            <h2>{{ gameCatalog[id].name }}</h2>
            <p class="game-card-description">{{ gameCatalog[id].description }}</p>
            <div class="game-card-bottom">
              <span>{{ gameCatalog[id].category }}</span
              ><span>开始游戏 <ArrowUpRight :size="17" aria-hidden="true" /></span>
            </div>
          </div>
        </a>
      </div>
      <p class="games-note">不用下载，也不用赶进度。玩得开心就好。</p>
    </main>
    <SiteFooter />
  </div>
</template>
