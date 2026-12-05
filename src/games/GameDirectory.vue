<script setup lang="ts">
import { ArrowUpRight, Gamepad2 } from 'lucide-vue-next'
import SiteFooter from '../components/SiteFooter.vue'
import { pages } from '../pages'
import { gameCatalog, gameIds } from './catalog'
import ChessPiece from './ChessPiece.vue'
</script>

<template>
  <div>
    <main id="main" class="directory-main shell games-directory">
      <section class="directory-intro directory-entry">
        <p class="overline">PLAYGROUND / {{ String(gameIds.length).padStart(2, '0') }}</p>
        <h1>不赶时间，<span class="games-accent">来玩一会儿。</span></h1>
        <p>给自己留一点放空的时间。<br />几款熟悉的小游戏，打开就能玩。</p>
      </section>
      <div class="games-directory-meta">
        <span><Gamepad2 :size="18" aria-hidden="true" /> 随时开局，慢慢玩</span
        ><span>{{ gameIds.length }} 款游戏</span>
      </div>
      <div class="games-grid">
        <a v-for="(id, index) in gameIds" :key="id" :href="pages[id]" class="game-card">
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
            <span class="game-preview-index">{{ String(index + 1).padStart(2, '0') }}</span>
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
