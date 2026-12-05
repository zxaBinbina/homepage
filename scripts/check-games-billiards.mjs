import assert from 'node:assert/strict'
import { build } from 'esbuild'

const bundle = await build({
  entryPoints: ['src/games/billiards.ts'],
  bundle: true,
  format: 'esm',
  write: false,
})
const b = await import(
  `data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`
)
const game = b.newBilliards()
assert.equal(game.balls.length, 16)
assert.deepEqual(
  game.balls.map((ball) => ball.number),
  Array.from({ length: 16 }, (_, i) => i),
)
assert.equal(game.balls[8].x, b.TABLE_W * 0.75 + Math.sqrt(3) * (b.BALL_R + 0.2) * 2)
for (const a of game.balls)
  for (const other of game.balls)
    if (a !== other) assert.ok(Math.hypot(a.x - other.x, a.y - other.y) >= b.BALL_R * 2)
assert.equal(b.shootBilliards(game, 0, 1), false)
for (const [x, y] of [
  [NaN, 100],
  [100, Infinity],
  [0, 0],
  [500, 200],
  [b.BALL_R, b.BALL_R],
])
  assert.equal(b.canPlaceCue(game, x, y), false)
assert.equal(b.placeCue(game, 200, 250), true)
assert.equal(b.shootBilliards(game, NaN, 1), false)
assert.equal(b.shootBilliards(game, 0, 0), false)
assert.equal(b.shootBilliards(game, 0, 1), true)
assert.equal(b.shootBilliards(game, 0, 1), false, 'Rolling locks a second shot')
let touched = false
for (let i = 0; i < 1800 && game.phase === 'rolling'; i++) {
  b.stepBilliards(game, 1 / 120)
  if (game.shot && game.shot.firstContact !== null) touched = true
}
assert.ok(touched, 'A real break must contact the rack')
assert.notEqual(game.phase, 'rolling', 'Physics must settle')

function shot({
  groups = [null, null],
  current = 0,
  first = 1,
  pocketed = [],
  onEight = false,
  existing = [],
} = {}) {
  const state = b.newBilliards()
  state.groups = groups
  state.current = current
  state.breaking = false
  state.phase = 'rolling'
  for (const n of [...existing, ...pocketed]) state.balls[n].pocketed = true
  state.shot = { firstContact: first, pocketed, elapsed: 1, onEight }
  b.finishBilliardShot(state)
  return state
}
let state = shot({ pocketed: [1, 3] })
assert.deepEqual(state.groups, ['solids', 'stripes'])
assert.equal(state.current, 0)
assert.equal(b.pocketedCount(state, 0), 2)
state = shot({ pocketed: [9] })
assert.deepEqual(state.groups, ['stripes', 'solids'])
state = shot({ pocketed: [1, 9] })
assert.deepEqual(state.groups, [null, null], 'A mixed open-table shot does not assign groups')
state = shot({ first: null })
assert.equal(state.phase, 'placing')
assert.equal(state.current, 1)
state = shot({ groups: ['solids', 'stripes'], first: 9, pocketed: [1] })
assert.equal(state.phase, 'placing')
assert.equal(state.current, 1)
state = shot({ groups: ['solids', 'stripes'], first: 1, pocketed: [0, 1] })
assert.equal(state.phase, 'placing')
assert.equal(state.current, 1)
assert.equal(
  b.pocketedCount(state, 0),
  1,
  'Pocketed target balls still belong to their group after a foul',
)
state = shot({ groups: ['solids', 'stripes'], pocketed: [9] })
assert.equal(state.current, 1)
assert.equal(state.phase, 'aiming')
assert.equal(b.pocketedCount(state, 1), 1)
state = shot({ groups: ['solids', 'stripes'], first: 8, pocketed: [8] })
assert.equal(state.phase, 'over')
assert.equal(state.winner, 1)
state = shot({
  groups: ['solids', 'stripes'],
  first: 1,
  pocketed: [1, 8],
  existing: [2, 3, 4, 5, 6, 7],
})
assert.equal(state.winner, 1, 'The final target and eight cannot be cleared in the same shot')
for (const pocketed of [[8, 0], [8]]) {
  state = shot({
    groups: ['solids', 'stripes'],
    first: 8,
    pocketed,
    onEight: true,
    existing: [1, 2, 3, 4, 5, 6, 7],
  })
  assert.equal(state.winner, pocketed.includes(0) ? 1 : 0)
  assert.equal(b.shootBilliards(state, 0, 1), false)
}
state = shot({
  groups: ['solids', 'stripes'],
  current: 1,
  first: 8,
  pocketed: [8],
  onEight: true,
  existing: [9, 10, 11, 12, 13, 14, 15],
})
assert.equal(state.winner, 1)

function isolated() {
  const state = b.newBilliards()
  state.phase = 'aiming'
  state.breaking = false
  for (const ball of state.balls) ball.pocketed = ball.number > 1
  Object.assign(state.balls[0], { x: 200, y: 200 })
  Object.assign(state.balls[1], { x: 350, y: 200 })
  return state
}
state = isolated()
b.shootBilliards(state, 0, 0.5)
for (let i = 0; i < 100; i++) b.stepBilliards(state, 1 / 120)
assert.ok(state.balls[1].x > 350, 'A head-on collision transfers motion')
assert.equal(state.shot.firstContact, 1)
state = isolated()
state.balls[1].pocketed = true
b.shootBilliards(state, -Math.PI / 2, 0.3)
let bounced = false
for (let i = 0; i < 600 && state.phase === 'rolling'; i++) {
  b.stepBilliards(state, 1 / 120)
  bounced ||= state.balls[0].vy > 0
}
assert.ok(bounced, 'A cushion must reflect the cue')
assert.equal(state.balls[0].pocketed, false)
state = isolated()
Object.assign(state.balls[1], { x: b.TABLE_W / 2, y: 40, vy: -200 })
b.shootBilliards(state, 0, 0.1)
for (let i = 0; i < 40; i++) b.stepBilliards(state, 1 / 120)
assert.equal(state.balls[1].pocketed, true, 'The middle pocket must swallow a moving ball')
assert.ok(state.shot.pocketed.includes(1))

let seed = 27
state = b.newBilliards()
state.current = 1
state.phase = 'aiming'
for (const ball of state.balls) if (b.ballGroup(ball.number)) ball.pocketed = true
assert.ok(
  b.chooseBilliards(state, () => 0),
  'An unassigned table with only the eight remaining must not stall the computer',
)
const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32
let simulatedTurns = 0
for (let round = 0; simulatedTurns < 200; round++) {
  state = b.newBilliards()
  for (let turn = 0; turn < 20 && state.phase !== 'over' && simulatedTurns < 200; turn++) {
    simulatedTurns++
    // Exercise the exact computer planner on both seats to sample complete games.
    const snapshot = structuredClone(state)
    snapshot.current = 1
    snapshot.groups[1] = state.groups[state.current]
    const before = JSON.stringify(snapshot)
    const move = b.chooseBilliards(snapshot, random)
    assert.equal(
      JSON.stringify(snapshot),
      before,
      'The worker planner must not mutate its snapshot',
    )
    assert.ok(move)
    if (move.placement) assert.equal(b.placeCue(state, move.placement.x, move.placement.y), true)
    assert.equal(b.shootBilliards(state, move.angle, move.power), true)
    for (let tick = 0; tick < 3600 && state.phase === 'rolling'; tick++)
      b.stepBilliards(state, 1 / 120)
    assert.notEqual(state.phase, 'rolling')
    for (const ball of state.balls) {
      assert.ok(Number.isFinite(ball.x) && Number.isFinite(ball.y))
      if (!ball.pocketed)
        assert.ok(ball.x >= 0 && ball.x <= b.TABLE_W && ball.y >= 0 && ball.y <= b.TABLE_H)
    }
  }
}
console.log(
  'Billiards passed: rack, placement, collision/cushion/pockets, groups, fouls, eight-ball wins/losses and 200 simulated turns.',
)
