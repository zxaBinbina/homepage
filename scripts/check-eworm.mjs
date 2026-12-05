import assert from 'node:assert/strict'
import { build } from 'esbuild'

const bundle = await build({
  entryPoints: ['src/games/eworm/arena.ts'],
  bundle: true,
  format: 'esm',
  write: false,
})
const { arenaRadius, newArena, stepArena } = await import(
  `data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`
)

const random = () => 0.41
const step = (arena, angle = null, boost = false) => stepArena(arena, angle, boost, 1 / 60, random)
const field = newArena('meadow', random)
field.food = [
  { id: 0, kind: 'berry', x: 3, y: 0 },
  { id: 1, kind: 'lime', x: 7, y: 0 },
]
for (let frame = 0; frame < 40; frame++) step(field)
assert.equal(field.bites, 2)
assert.equal(field.score, 50)
assert.equal(field.body.length, 9)
assert.equal(field.maxCombo, 2)

const boost = newArena('meadow', random)
const straight = newArena('meadow', random)
for (let frame = 0; frame < 30; frame++) {
  step(boost, null, true)
  step(straight)
}
assert(boost.body[0].x > straight.body[0].x)
assert(boost.energy < straight.energy)
const initialHeading = boost.heading
step(boost, Math.PI / 2)
assert(boost.heading > initialHeading && boost.heading < Math.PI / 2)

const power = newArena('meadow', random)
power.food = [
  { id: 0, kind: 'shield', x: 1, y: 0 },
  { id: 1, kind: 'thorn', x: 3, y: 0 },
]
assert.equal(step(power)[0].kind, 'shield')
for (let frame = 0; frame < 20; frame++) step(power)
assert.equal(power.shield, false)
assert.equal(power.food.length, 0)
assert.equal(power.result, '')
power.body[0].x = arenaRadius
step(power)
assert.equal(power.result, '撞到了场地边缘')

const levels = newArena('meadow', random)
levels.level = 2
levels.xp = 239
levels.food = [{ id: 0, kind: 'gold', x: 1, y: 0 }]
assert.deepEqual(
  step(levels).map(({ kind }) => kind),
  ['gold', 'level'],
)
assert.equal(levels.level, 3)
assert(levels.food.some(({ kind }) => kind === 'thorn'))
levels.age = levels.nextRush
assert(step(levels).some(({ kind }) => kind === 'rush'))
assert(levels.food.some(({ kind }) => kind === 'gold'))

console.log(
  'eWorm rules passed: combo, score, growth, steering, boost, shield, collisions, levels, thorns and timed golden fruit.',
)
