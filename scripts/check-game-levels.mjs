import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { LEVELS as originalLevels } from '../third_party/github-games/drift-dock/src/levels.js'
import { parseLevel, Session, blockAt } from '../third_party/github-games/drift-dock/src/engine.js'
import { solve } from '../third_party/github-games/drift-dock/src/solver.js'
import { fastSolve } from '../third_party/github-games/drift-dock/src/fastsolver.js'

const extra = JSON.parse(readFileSync('src/games/arcade/driftDockLevels.json', 'utf8'))
assert.equal(extra.levels.length, 24)
const ids = new Set(originalLevels.map(({ id }) => id))
const maps = new Set(originalLevels.map(({ map }) => map.join('\n')))
for (const [index, definition] of extra.levels.entries()) {
  const { id, map, par, chapter } = definition
  assert(!ids.has(id), `Duplicate Drift Dock id: ${id}`)
  assert(!maps.has(map.join('\n')), `Duplicate Drift Dock map: ${id}`)
  ids.add(id)
  maps.add(map.join('\n'))
  assert.equal(chapter, 7)
  const level = parseLevel(definition)
  assert(level.W * level.H <= 64, 'Maps must fit the in-game hint solver')
  const reference = solve(level)
  const fast = fastSolve(level)
  assert(reference.solvable && !reference.capped, `${id} must be solvable`)
  assert(fast.solvable && !fast.capped, `${id} must work with in-game hints`)
  assert.equal(reference.moves.length, par, `${id} must have an accurate three-star target`)
  assert.equal(fast.moves.length, par)
  const session = new Session(level)
  let painted = false,
    wrapped = false,
    stone = false
  for (const move of reference.moves) {
    const block = blockAt(session.blocks, move.x, move.y)
    stone ||= block.color === 'S'
    const result = session.move(block.id, move.dir)
    assert(result.ok, `${id} has an invalid solution step`)
    painted ||= result.painted
    wrapped ||= result.wrapped
  }
  assert(session.won)
  if (index >= 6 && index < 12) assert(stone, `${id} must use the stone`)
  if (index >= 12 && index < 18) assert(painted, `${id} must use paint`)
  if (index >= 18) assert(wrapped && stone, `${id} must use portals and stone`)
  assert(session.undo())
  assert(!session.won)
  session.restart()
  assert.equal(session.moves, 0)
  assert.deepEqual(session.blocks, level.blocks)
}
console.log(
  'Drift Dock: 24 new maps solved by both solvers, exact pars, required mechanics and undo verified.',
)

const extraWaves = JSON.parse(readFileSync('src/games/arcade/elematterWaves.json', 'utf8'))
const g = { data: {} }
runInNewContext(readFileSync('third_party/github-games/elematter/src/js/data/waves.js', 'utf8'), {
  g,
})
const waves = [...g.data.waves, ...extraWaves]
assert.equal(waves.length, 40)
const waveKeys = new Set()
for (const [index, wave] of waves.entries()) {
  const key = JSON.stringify(wave)
  assert(!waveKeys.has(key), `Duplicate Elematter wave: ${index + 1}`)
  waveKeys.add(key)
  assert(50 - index > 0, 'Spawn interval must remain positive')
  for (const group of wave) {
    // The original air boss includes a comma; retain the pinned source as-is.
    const [type, count, boss] = group.replace(',', '').split(' ')
    assert(['e', 'w', 'a', 'f'].includes(type))
    assert(Number.isInteger(Number(count)) && Number(count) > 0)
    assert(boss === undefined || boss === '1')
  }
}
assert.deepEqual(
  waves.at(-1).filter((group) => group.endsWith(' 1 1')),
  ['e 1 1', 'w 1 1', 'a 1 1', 'f 1 1'],
)
console.log(
  'Elematter: 40 distinct waves, valid enemy groups, positive spawn intervals and four final bosses verified.',
)
