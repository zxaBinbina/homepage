<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  label: string
  wall: readonly string[]
  columns: number
  binary: boolean
}>()
const colors: Record<string, string> = { R: '红', Y: '黄', O: '橙', B: '棕', C: '青' }
const description = computed(() =>
  props.wall.length
    ? '各列从左到右，每列从下到上：' +
      props.wall.map((column) => [...column].map((color) => colors[color]).join('、')).join('；')
    : '没有方块',
)
</script>

<template>
  <figure class="cube-wall">
    <figcaption>{{ label }}</figcaption>
    <div
      v-if="wall.length"
      class="cube-wall-board"
      role="img"
      :aria-label="description"
      :style="{ '--cube-columns': columns }"
    >
      <div class="cube-wall-stacks" aria-hidden="true">
        <div v-for="(column, index) in wall" :key="index" class="cube-wall-column">
          <span v-for="(color, row) in [...column]" :key="row" :data-color="color">{{
            binary ? (color === 'B' ? '1' : '0') : colors[color]
          }}</span>
        </div>
      </div>
    </div>
    <p v-else class="cube-wall-empty">没有方块</p>
  </figure>
</template>
