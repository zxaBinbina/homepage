import assert from 'node:assert/strict'

export function checkBilliardAdapter(engine) {
  const settings = { turnSeconds: 0, undo: 'ask', junqi: 'open' }
  const game = engine.newOnlineGame('billiards')
  const before = JSON.stringify(game)
  for (const action of [
    { type: 'move', billiards: { type: 'place', x: -1, y: 250 } },
    { type: 'move', billiards: { type: 'place', x: 600, y: 250 } },
    { type: 'move', billiards: { type: 'shot', angle: 0, power: 0.5 } },
    { type: 'move', billiards: { type: 'shot', angle: NaN, power: 0.5 } },
  ]) {
    assert.throws(() => engine.actOnlineGame(game, settings, 0, action))
    assert.equal(
      JSON.stringify(game),
      before,
      'Rejected billiards commands must not change any state',
    )
  }
  assert.throws(
    () =>
      engine.actOnlineGame(game, settings, 1, {
        type: 'move',
        billiards: { type: 'place', x: 200, y: 250 },
      }),
    /轮到你/,
  )
  engine.actOnlineGame(game, settings, 0, {
    type: 'move',
    billiards: { type: 'place', x: 200, y: 250 },
  })
  assert.equal(game.ply, 0, 'Placement is part of the current turn')
  assert.equal(game.position.phase, 'aiming')
  for (const [angle, power] of [
    [Infinity, 0.5],
    [0, Infinity],
    [0, 0],
    [0, 1.001],
    [20, 0.5],
  ]) {
    const unchanged = JSON.stringify(game)
    assert.throws(() =>
      engine.actOnlineGame(game, settings, 0, {
        type: 'move',
        billiards: { type: 'shot', angle, power },
      }),
    )
    assert.equal(JSON.stringify(game), unchanged)
  }
  const now = Date.now()
  engine.actOnlineGame(
    game,
    settings,
    0,
    { type: 'move', billiards: { type: 'shot', angle: Math.PI / 2, power: 0.01 } },
    now,
  )
  assert.equal(game.ply, 1)
  assert.equal(game.position.current, 1)
  assert.equal(game.position.phase, 'placing', 'A miss is a foul with ball in hand')
  assert.ok(game.billiardPlayback.ticks > 0 && game.billiardPlayback.ticks < 3600)
  assert.equal(
    game.billiardPlayback.endsAt - now,
    Math.ceil((game.billiardPlayback.ticks / 120) * 1000),
  )
  const actor = engine.projectGame(game, settings, 0),
    opponent = engine.projectGame(game, settings, 1)
  assert.deepEqual(actor.billiards, opponent.billiards)
  assert.deepEqual(actor.billiardPlayback, opponent.billiardPlayback)
  assert.equal(actor.canUndo, false)
  actor.billiards.balls[0].x = -999
  assert.notEqual(game.position.balls[0].x, -999, 'Projection must not expose mutable server state')
  assert.throws(
    () =>
      engine.actOnlineGame(
        game,
        settings,
        1,
        { type: 'move', billiards: { type: 'place', x: 500, y: 200 } },
        now + 10,
      ),
    /滚动/,
  )
  engine.actOnlineGame(
    game,
    settings,
    1,
    { type: 'move', billiards: { type: 'place', x: 500, y: 200 } },
    game.billiardPlayback.endsAt + 1,
  )
  // The Alarm clears an expired playback before accepting a later shot.
  game.billiardPlayback = null
  engine.actOnlineGame(game, settings, 1, {
    type: 'move',
    billiards: { type: 'shot', angle: 0, power: 0.01 },
  })
  assert.equal(game.ply, 2)
  game.billiardPlayback = null
  assert.equal(engine.undoAllowed(game, settings, 0), true)
  engine.undoOnlineGame(game, 0)
  assert.equal(game.ply, 0)
  assert.equal(game.position.current, 0)
  assert.equal(game.position.shots, 0)
  assert.equal(game.position.phase, 'aiming')
  assert.equal(game.billiardPlayback, null)
  assert.equal(engine.undoAllowed(game, { ...settings, undo: 'disabled' }, 0), false)

  const terminal = engine.newOnlineGame('billiards')
  terminal.position.phase = 'aiming'
  terminal.position.breaking = false
  terminal.position.groups = ['solids', 'stripes']
  for (let n = 1; n <= 7; n++) terminal.position.balls[n].pocketed = true
  Object.assign(terminal.position.balls[0], { x: 576, y: 140 })
  Object.assign(terminal.position.balls[8], { x: 576, y: 80 })
  engine.actOnlineGame(terminal, settings, 0, {
    type: 'move',
    billiards: { type: 'shot', angle: -Math.PI / 2, power: 0.1 },
  })
  assert.deepEqual(
    terminal.result.winners,
    [0],
    'The server must adjudicate a physically pocketed legal eight',
  )
  assert.equal(terminal.position.phase, 'over')
  assert.ok(terminal.result.message.includes('先手方'))
  const departed = engine.newOnlineGame('billiards')
  engine.resignOnlineGame(departed, 0)
  assert.equal(departed.position.winner, 1)
  assert.equal(departed.position.phase, 'over')
  assert.deepEqual(departed.result.winners, [1])
  console.log(
    'Billiards adapter passed: server placement/physics, immutable rejection, shared replay, rolling lock, turn/undo and legal eight-ball/forfeit results.',
  )
}
