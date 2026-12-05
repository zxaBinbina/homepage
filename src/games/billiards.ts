// Adapted from the supplied “Bad AI Billiard Battle” HTML. Positions and table
// proportions retain the original; physics and turn rules are isolated from UI.
export const TABLE_W = 1152
export const TABLE_H = 504
export const BALL_R = 14.625
export const POCKET_R = 27
export const RAIL = 60
export const RETURN_H = BALL_R * 3.5
export const VIEW_W = TABLE_W + RAIL * 2
export const VIEW_H = TABLE_H + RAIL * 2 + RETURN_H
export const pockets = [
  { x: 0, y: 0 },
  { x: TABLE_W / 2, y: 0 },
  { x: TABLE_W, y: 0 },
  { x: 0, y: TABLE_H },
  { x: TABLE_W / 2, y: TABLE_H },
  { x: TABLE_W, y: TABLE_H },
]
export type BallGroup = 'solids' | 'stripes'
export type BilliardBall = {
  number: number
  x: number
  y: number
  vx: number
  vy: number
  pocketed: boolean
}
export type BilliardShot = {
  firstContact: number | null
  pocketed: number[]
  elapsed: number
  onEight: boolean
}
export type BilliardState = {
  balls: BilliardBall[]
  current: 0 | 1
  groups: [BallGroup | null, BallGroup | null]
  phase: 'placing' | 'aiming' | 'rolling' | 'over'
  breaking: boolean
  shot: BilliardShot | null
  shots: number
  winner: 0 | 1 | null
  message: string
}
export type BilliardMove = {
  placement: { x: number; y: number } | null
  angle: number
  power: number
}
export type BilliardPlayback = {
  id: number
  initial: BilliardState
  angle: number
  power: number
  ticks: number
  startedAt: number
  endsAt: number
}
export function ballGroup(number: number): BallGroup | null {
  return number > 0 && number < 8 ? 'solids' : number > 8 && number <= 15 ? 'stripes' : null
}
export function groupNumbers(group: BallGroup | null) {
  return group === null ? [] : Array.from({ length: 7 }, (_, i) => i + (group === 'solids' ? 1 : 9))
}
export function pocketedCount(game: BilliardState, player: 0 | 1) {
  return game.balls.filter(
    (b) =>
      b.pocketed && ballGroup(b.number) === game.groups[player] && ballGroup(b.number) !== null,
  ).length
}
export function newBilliards(): BilliardState {
  const balls: BilliardBall[] = [
    { number: 0, x: TABLE_W / 4 - BALL_R, y: TABLE_H / 2, vx: 0, vy: 0, pocketed: false },
  ]
  // Black eight in the middle, one solid and one stripe at the rear corners.
  const rack = [1, 2, 9, 3, 8, 10, 4, 11, 7, 14, 12, 6, 13, 15, 5]
  let index = 0
  for (let row = 0; row < 5; row++) {
    for (let column = 0; column <= row; column++) {
      balls.push({
        number: rack[index++]!,
        x: TABLE_W * 0.75 + row * Math.sqrt(3) * (BALL_R + 0.2),
        y: TABLE_H / 2 + (column * 2 - row) * (BALL_R + 0.2),
        vx: 0,
        vy: 0,
        pocketed: false,
      })
    }
  }
  balls.sort((a, b) => a.number - b.number)
  return {
    balls,
    current: 0,
    groups: [null, null],
    phase: 'placing',
    breaking: true,
    shot: null,
    shots: 0,
    winner: null,
    message: '先在开球线左侧摆放白球。',
  }
}
export function canPlaceCue(game: BilliardState, x: number, y: number) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false
  const maxX = game.breaking ? TABLE_W / 4 - BALL_R : TABLE_W - BALL_R
  return (
    x >= BALL_R &&
    x <= maxX &&
    y >= BALL_R &&
    y <= TABLE_H - BALL_R &&
    game.balls.every(
      (b) => !b.number || b.pocketed || Math.hypot(b.x - x, b.y - y) >= BALL_R * 2 + 1,
    ) &&
    pockets.every((p) => Math.hypot(p.x - x, p.y - y) > POCKET_R + BALL_R)
  )
}
export function placeCue(game: BilliardState, x: number, y: number) {
  if (game.phase !== 'placing' || !canPlaceCue(game, x, y)) return false
  Object.assign(game.balls[0]!, { x, y, vx: 0, vy: 0, pocketed: false })
  game.phase = 'aiming'
  return true
}
export function shootBilliards(game: BilliardState, angle: number, power: number) {
  if (game.phase !== 'aiming' || !Number.isFinite(angle) || !Number.isFinite(power) || power <= 0)
    return false
  const speed = 100 + Math.min(1, power) * 1650
  const cue = game.balls[0]!
  cue.vx = Math.cos(angle) * speed
  cue.vy = Math.sin(angle) * speed
  game.shot = {
    firstContact: null,
    pocketed: [],
    elapsed: 0,
    onEight: game.groups[game.current] !== null && pocketedCount(game, game.current) === 7,
  }
  game.phase = 'rolling'
  game.breaking = false
  game.shots++
  return true
}
function pocketBall(game: BilliardState, ball: BilliardBall) {
  ball.pocketed = true
  ball.vx = ball.vy = 0
  game.shot!.pocketed.push(ball.number)
}
/** Resolve a completed shot once. This is a casual eight-ball variant, without
 * called pockets, cushion-count requirements or tournament break exceptions. */
export function finishBilliardShot(
  game: BilliardState,
  names: readonly [string, string] = ['你', '电脑'],
) {
  if (game.phase !== 'rolling' || !game.shot) return
  const shot = game.shot,
    current = game.current,
    other = (1 - current) as 0 | 1
  const group = game.groups[current]
  const scratch = shot.pocketed.includes(0)
  const validContact =
    shot.firstContact !== null &&
    (shot.onEight
      ? shot.firstContact === 8
      : group
        ? ballGroup(shot.firstContact) === group
        : ballGroup(shot.firstContact) !== null)
  const foul = scratch || !validContact
  const who = names[current]
  if (shot.pocketed.includes(8)) {
    game.winner = shot.onEight && !foul ? current : other
    game.phase = 'over'
    game.message =
      game.winner === current
        ? `${who}清完目标球，打进黑八。`
        : `${who}${scratch ? '打进黑八时白球也落袋' : !shot.onEight ? '提前打进了黑八' : '犯规打进了黑八'}。`
  } else {
    const scoredGroups = new Set(shot.pocketed.map(ballGroup).filter((g) => g !== null))
    if (!group && !foul && scoredGroups.size === 1) {
      const assigned = [...scoredGroups][0]!
      game.groups[current] = assigned
      game.groups[other] = assigned === 'solids' ? 'stripes' : 'solids'
    }
    const ownPocket = shot.pocketed.some(
      (n) =>
        ballGroup(n) !== null && (!game.groups[current] || ballGroup(n) === game.groups[current]),
    )
    if (foul || !ownPocket) game.current = other
    game.phase = foul ? 'placing' : 'aiming'
    game.message = scratch
      ? `${who}的白球落袋，对方可自由摆球。`
      : !validContact
        ? `${who}${shot.firstContact === null ? '没有碰到目标球' : '先碰到了错误的球'}，对方可自由摆球。`
        : ownPocket
          ? `${who}打进目标球，继续击球。`
          : '没有打进目标球，换对方击球。'
  }
  for (const ball of game.balls) ball.vx = ball.vy = 0
  game.shot = null
}
/** Fixed substeps prevent fast balls crossing each other or pocket mouths.
 * Returns the strongest collision in this tick for the optional local sound. */
export function stepBilliards(
  game: BilliardState,
  seconds: number,
  names?: readonly [string, string],
) {
  if (game.phase !== 'rolling' || !game.shot || !Number.isFinite(seconds) || seconds <= 0) return 0
  const count = Math.ceil(Math.min(seconds, 0.1) * 240),
    dt = Math.min(seconds, 0.1) / count
  let impact = 0
  for (let step = 0; step < count; step++) {
    game.shot.elapsed += dt
    for (const b of game.balls) {
      if (b.pocketed) continue
      b.x += b.vx * dt
      b.y += b.vy * dt
      const atPocket = pockets.some((p) => Math.hypot(b.x - p.x, b.y - p.y) < POCKET_R)
      if (atPocket || b.x < 0 || b.x > TABLE_W || b.y < 0 || b.y > TABLE_H) {
        pocketBall(game, b)
        continue
      }
      const horizontalRail =
        b.x > POCKET_R * 1.5 &&
        b.x < TABLE_W - POCKET_R * 1.5 &&
        Math.abs(b.x - TABLE_W / 2) > POCKET_R * 1.4
      const verticalRail = b.y > POCKET_R * 1.5 && b.y < TABLE_H - POCKET_R * 1.5
      if (horizontalRail && ((b.y < BALL_R && b.vy < 0) || (b.y > TABLE_H - BALL_R && b.vy > 0))) {
        impact = Math.max(impact, Math.abs(b.vy))
        b.y = b.y < BALL_R ? BALL_R : TABLE_H - BALL_R
        b.vy *= -0.78
      }
      if (verticalRail && ((b.x < BALL_R && b.vx < 0) || (b.x > TABLE_W - BALL_R && b.vx > 0))) {
        impact = Math.max(impact, Math.abs(b.vx))
        b.x = b.x < BALL_R ? BALL_R : TABLE_W - BALL_R
        b.vx *= -0.78
      }
      const speed = Math.hypot(b.vx, b.vy)
      const drag = speed < 6 ? 0 : Math.max(0, speed - 75 * dt) / speed
      b.vx *= drag
      b.vy *= drag
    }
    for (let i = 0; i < game.balls.length; i++) {
      const a = game.balls[i]!
      if (a.pocketed) continue
      for (let j = i + 1; j < game.balls.length; j++) {
        const b = game.balls[j]!
        if (b.pocketed) continue
        const dx = b.x - a.x,
          dy = b.y - a.y,
          distance = Math.hypot(dx, dy)
        if (distance >= BALL_R * 2) continue
        const nx = distance > 0.0001 ? dx / distance : 1,
          ny = distance > 0.0001 ? dy / distance : 0
        const overlap = (BALL_R * 2 - distance) / 2 + 0.001
        a.x -= nx * overlap
        a.y -= ny * overlap
        b.x += nx * overlap
        b.y += ny * overlap
        const approach = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny
        if (approach <= 0) continue
        if (game.shot.firstContact === null && (a.number === 0 || b.number === 0))
          game.shot.firstContact = a.number === 0 ? b.number : a.number
        const impulse = approach * 0.95
        a.vx -= nx * impulse
        a.vy -= ny * impulse
        b.vx += nx * impulse
        b.vy += ny * impulse
        impact = Math.max(impact, approach)
      }
    }
  }
  if (game.balls.every((b) => b.pocketed || Math.hypot(b.vx, b.vy) < 6))
    finishBilliardShot(game, names)
  return impact
}
export function chooseBilliards(
  game: BilliardState,
  random = Math.random,
  seat: 0 | 1 = 1,
): BilliardMove | null {
  if (game.current !== seat || !['placing', 'aiming'].includes(game.phase)) return null
  let placement: BilliardMove['placement'] = null
  if (game.phase === 'placing') {
    for (let i = 0; i < 200 && !placement; i++) {
      const x = BALL_R * 4 + random() * (TABLE_W - BALL_R * 8),
        y = BALL_R * 4 + random() * (TABLE_H - BALL_R * 8)
      if (canPlaceCue(game, x, y)) placement = { x, y }
    }
    // Deterministic fallback also works with a fixed test RNG and crowded tables.
    for (let x = BALL_R * 3; x < TABLE_W && !placement; x += BALL_R * 3) {
      for (let y = BALL_R * 3; y < TABLE_H && !placement; y += BALL_R * 3)
        if (canPlaceCue(game, x, y)) placement = { x, y }
    }
    if (!placement) return null
  }
  const cue = placement ?? game.balls[0]!
  const group = game.groups[seat],
    onEight = group !== null && pocketedCount(game, seat) === 7
  const targets = game.balls.filter(
    (b) =>
      !b.pocketed &&
      (onEight
        ? b.number === 8
        : ballGroup(b.number) !== null && (!group || ballGroup(b.number) === group)),
  )
  const target =
    targets[Math.min(targets.length - 1, Math.floor(random() * targets.length))] ??
    game.balls.find((b) => b.number === 8 && !b.pocketed)
  if (!target) return null
  return {
    placement,
    angle: Math.atan2(target.y - cue.y, target.x - cue.x) + (random() - 0.5) * 0.14,
    power: 0.35 + random() * 0.55,
  }
}
