// Adapts David Peter's MIT-licensed Cube Composer (see /licenses/cube-composer.txt).
import levelData from './cubeComposerLevels.json'

type Wall = readonly string[]
type Transform = (wall: Wall) => Wall
const replace =
  (color: string, replacement: string): Transform =>
  (wall) =>
    wall.map((column) => column.replaceAll(color, replacement))
const remove =
  (color: string): Transform =>
  (wall) =>
    replace(color, '')(wall).filter(Boolean)
const stack =
  (color: string): Transform =>
  (wall) =>
    wall.map((column) => column + color)
const partition =
  (color: string): Transform =>
  (wall) => [
    ...wall.filter((column) => !column.includes(color)),
    ...wall.filter((column) => column.includes(color)),
  ]

function stackAdjacent(wall: Wall) {
  const stacks: string[] = []
  let previous: string | undefined
  for (const column of wall) {
    if (column === previous) stacks[stacks.length - 1] += column
    else stacks.push(column)
    previous = column
  }
  return stacks
}

const bits = [1, 2, 4]
const columnNumber = (column: string) =>
  bits.reduce((value, bit, index) => value + (column[index] === 'B' ? bit : 0), 0)
const mapNumber =
  (operation: (value: number) => number): Transform =>
  (wall) =>
    wall.map((column) => {
      const value = operation(columnNumber(column))
      return bits.map((bit) => (value & bit ? 'B' : 'O')).join('')
    })

const rules = {
  replaceYbyR: ['黄 → 红', replace('Y', 'R')],
  stackY: ['叠一层黄', stack('Y')],
  replaceYbyYR: ['黄 → 下黄上红', replace('Y', 'YR')],
  rejectY: ['移除黄色', remove('Y')],
  mapYtoYR: ['黄 → 下黄上红', replace('Y', 'YR')],
  mapCtoRC: ['青 → 下红上青', replace('C', 'RC')],
  rejectC: ['移除青色', remove('C')],
  filterContainsR: ['保留含红列', (wall) => wall.filter((column) => column.includes('R'))],
  stackR: ['叠一层红', stack('R')],
  mapReverse: ['上下翻转', (wall) => wall.map((column) => [...column].reverse().join(''))],
  replaceYbyB: ['黄 → 棕', replace('Y', 'B')],
  replaceYbyBY: ['黄 → 下棕上黄', replace('Y', 'BY')],
  replaceBbyOO: ['棕 → 两块橙', replace('B', 'OO')],
  rejectO: ['移除橙色', remove('O')],
  stackEqualColumns: ['合并相邻同列', stackAdjacent],
  mapXtoOX: ['每块下垫一块橙', (wall) => wall.map((column) => column.replace(/./g, 'O$&'))],
  mapCXtoX: [
    '移除上方还有方块的青块',
    (wall) => wall.map((column) => column.replace(/C(.)/g, '$1')),
  ],
  mapOOtoC: ['上下两块橙 → 一块青', replace('OO', 'C')],
  mapCtoO: ['青 → 橙', replace('C', 'O')],
  replaceRbyC: ['红 → 青', replace('R', 'C')],
  replaceCbyY: ['青 → 黄', replace('C', 'Y')],
  partitionContainsC: ['含青的列移到右侧', partition('C')],
  partitionContainsR: ['含红的列移到右侧', partition('R')],
  mapAdd1: ['每列 +1', mapNumber((value) => value + 1)],
  mapSub1: ['每列 −1', mapNumber((value) => value - 1)],
  mapMul2: ['每列 ×2', mapNumber((value) => value * 2)],
  mapPow2: ['每列平方', mapNumber((value) => value ** 2)],
  filterEven: ['只保留偶数列', (wall) => wall.filter((column) => columnNumber(column) % 2 === 0)],
} satisfies Record<string, [string, Transform]>

export type CubeRule = (typeof rules)[keyof typeof rules]
export const cubeChapters = levelData.map((chapter) => ({
  ...chapter,
  rules: chapter.rules.map((id) => rules[id as keyof typeof rules]),
}))
export const cubeLevels = cubeChapters.flatMap((chapter) => chapter.levels)

export function sameWall(left: Wall, right: Wall) {
  return left.length === right.length && left.every((column, index) => column === right[index])
}
