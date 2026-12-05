<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ArrowDown, ArrowUp, Plus, RotateCcw, X } from 'lucide-vue-next'
import { cubeChapters, cubeLevels, sameWall, type CubeRule } from './cubeComposer'
import CubeWall from './CubeWall.vue'
import GameFullscreenButton from './GameFullscreenButton.vue'

const levelId = ref(cubeLevels[0].id)
const chapter = computed(() => cubeChapters[Number(levelId.value.split('.')[0])])
const level = computed(() => chapter.value.levels.find(({ id }) => id === levelId.value)!)
const next = computed(() => cubeLevels[cubeLevels.indexOf(level.value) + 1])
const programs = ref<Record<string, CubeRule[]>>({})
const completed = ref(new Set<string>())
const program = computed(() => programs.value[levelId.value] ?? [])
const activeWall = computed(() =>
  program.value.reduce((wall, rule) => rule[1](wall), level.value.initial as readonly string[]),
)
const solved = computed(() => sameWall(activeWall.value, level.value.target))
const feedback = ref('')
const columnCount = computed(() => Math.max(activeWall.value.length, level.value.target.length))
const binary = computed(() => levelId.value.startsWith('5.'))

watch(levelId, () => {
  feedback.value = ''
})
watch([levelId, solved], ([id, matched]) => {
  if (matched) completed.value.add(id)
})

function updateProgram(candidate: CubeRule[]) {
  let wall: readonly string[] = level.value.initial
  for (const rule of candidate) {
    wall = rule[1](wall)
    if (wall.some((column) => column.length > 64)) {
      feedback.value = '这一步会让某列超过 64 块，请调整指令顺序。'
      return
    }
  }
  programs.value[levelId.value] = candidate
  feedback.value = ''
}
function add(rule: CubeRule) {
  if (program.value.length >= 32) {
    feedback.value = '已放入 32 条指令，请移除几条再试。'
    return
  }
  updateProgram([...program.value, rule])
}
function move(index: number, offset: number) {
  const reordered = [...program.value]
  const target = index + offset
  reordered[index] = reordered[target]
  reordered[target] = program.value[index]
  updateProgram(reordered)
}
</script>

<template>
  <section class="game-surface cube-game" aria-label="方块编排">
    <div class="cube-toolbar">
      <label for="cube-level">选择关卡</label>
      <select id="cube-level" v-model="levelId">
        <optgroup v-for="group in cubeChapters" :key="group.name" :label="group.name">
          <option v-for="item in group.levels" :key="item.id" :value="item.id">
            {{ item.id }} {{ item.name }} · {{ item.difficulty
            }}{{ completed.has(item.id) ? ' ✓' : '' }}
          </option>
        </optgroup>
      </select>
      <div class="game-restart-actions">
        <button class="game-button" @click="updateProgram([])">
          <RotateCcw :size="16" aria-hidden="true" />重置指令
        </button>
        <GameFullscreenButton />
      </div>
    </div>
    <div class="cube-boards">
      <CubeWall label="目标图案" :wall="level.target" :columns="columnCount" :binary="binary" />
      <CubeWall label="当前图案" :wall="activeWall" :columns="columnCount" :binary="binary" />
    </div>
    <div v-if="solved" class="cube-outcome">
      <p class="game-status is-success" role="status">图案吻合，已过关。</p>
      <button v-if="next" class="game-button" @click="levelId = next.id">下一关</button>
    </div>
    <p v-else-if="level.hint" class="cube-hint">{{ level.hint }}</p>
    <div class="cube-editor">
      <section aria-labelledby="cube-rules">
        <h2 id="cube-rules">可用指令</h2>
        <div class="cube-rules">
          <button
            v-for="rule in chapter.rules"
            :key="rule[0]"
            class="game-button"
            @click="add(rule)"
          >
            <Plus :size="15" aria-hidden="true" />{{ rule[0] }}
          </button>
        </div>
      </section>
      <section aria-labelledby="cube-program">
        <h2 id="cube-program">我的指令</h2>
        <p v-if="!program.length" class="cube-hint">点选一条指令，从第一步开始。</p>
        <ol v-else class="cube-program">
          <li v-for="(rule, index) in program" :key="index">
            <span>{{ rule[0] }}</span>
            <div class="cube-step-actions">
              <button
                class="game-button"
                :disabled="index === 0"
                :aria-label="`上移第 ${index + 1} 条`"
                @click="move(index, -1)"
              >
                <ArrowUp :size="16" aria-hidden="true" />
              </button>
              <button
                class="game-button"
                :disabled="index === program.length - 1"
                :aria-label="`下移第 ${index + 1} 条`"
                @click="move(index, 1)"
              >
                <ArrowDown :size="16" aria-hidden="true" />
              </button>
              <button
                class="game-button"
                :aria-label="`删除第 ${index + 1} 条`"
                @click="updateProgram(program.filter((_, position) => position !== index))"
              >
                <X :size="16" aria-hidden="true" />
              </button>
            </div>
          </li>
        </ol>
        <p v-if="feedback" class="cube-hint" role="status">{{ feedback }}</p>
      </section>
    </div>
    <p class="games-source">
      原作
      <a href="https://github.com/sharkdp/cube-composer" target="_blank" rel="noopener noreferrer"
        >David Peter · Cube Composer</a
      >
      <a href="/licenses/cube-composer.txt">MIT 许可</a>
    </p>
  </section>
</template>
