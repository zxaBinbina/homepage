// Original rules implementation inspired by the public eWorm game.
export const arenaRadius = 46
const segmentGap = 1.35
const limit = arenaRadius - 1.1
const maxSegments = 120
export const comboWindow = 3.5

export type Point = { x: number; y: number }
export type Power = 'magnet' | 'shield' | 'frenzy' | 'turbo' | 'sludge'
export type FoodKind = 'berry' | 'plum' | 'lime' | 'gold' | Power | 'thorn'
export type Food = Point & { id: number; kind: FoodKind; until?: number }
export type ArenaEvent = Point & {
  kind: FoodKind | 'level' | 'rush' | 'shield-used'
  points?: number
}
export const fruitColors: Record<FoodKind, string> = {
  berry: '#ef626c',
  plum: '#aa8aff',
  lime: '#c5e45e',
  gold: '#ffd66f',
  magnet: '#73dcf2',
  shield: '#80abff',
  frenzy: '#f59ced',
  turbo: '#ffab69',
  sludge: '#79c7b2',
  thorn: '#324b42',
}
export const powers: Power[] = ['magnet', 'shield', 'frenzy', 'turbo', 'sludge']
export const powerNames: Record<Power, string> = {
  magnet: '磁吸',
  shield: '护盾',
  frenzy: '双倍得分',
  turbo: '免费冲刺',
  sludge: '黏液减速',
}
const fruits = ['berry', 'plum', 'lime'] as const
type Fruit = (typeof fruits)[number] | 'gold'
const pointValue: Record<Fruit, number> = { berry: 10, plum: 15, lime: 20, gold: 45 }
export type WorldId = 'meadow' | 'candy' | 'neon'

export type Arena = {
  world: WorldId
  body: Point[]
  heading: number
  food: Food[]
  age: number
  score: number
  bites: number
  combo: number
  maxCombo: number
  lastBite: number
  energy: number
  speeding: boolean
  level: number
  xp: number
  shield: boolean
  ghostUntil: number
  timers: Record<Exclude<Power, 'shield'>, number>
  nextPower: number
  nextRush: number
  nextId: number
  result: '' | '撞到了场地边缘' | '撞到了自己的身体' | '碰到了尖刺'
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
const isPower = (kind: FoodKind): kind is Power => (powers as readonly string[]).includes(kind)
export const xpGoal = (level: number) => 150 + (level - 1) * 90

function position(random: () => number, center: Point, radius: number): Point {
  const angle = random() * Math.PI * 2
  const length = Math.sqrt(random()) * radius
  const x = center.x + Math.cos(angle) * length
  const y = center.y + Math.sin(angle) * length
  const scale = Math.min(1, (arenaRadius - 3) / (Math.hypot(x, y) || 1))
  return { x: x * scale, y: y * scale }
}
function spawn(
  arena: Arena,
  kind: FoodKind,
  random: () => number,
  center = { x: 0, y: 0 },
  radius = arenaRadius - 4,
  ttl?: number,
) {
  for (let i = 0; i < 24; i++) {
    const point = position(random, center, radius)
    if (arena.body.some((segment) => distance(segment, point) < 2.8)) continue
    if (arena.food.some((food) => distance(food, point) < 2.6)) continue
    arena.food.push({ ...point, id: arena.nextId++, kind, until: ttl && arena.age + ttl })
    return
  }
}
function refill(arena: Arena, random: () => number) {
  const count = arena.food.filter(
    ({ kind }) => kind === 'berry' || kind === 'plum' || kind === 'lime',
  ).length
  for (let i = count; i < 42; i++)
    spawn(arena, fruits[Math.floor(random() * fruits.length)]!, random)
}
export function newArena(world: WorldId, random = Math.random): Arena {
  const arena: Arena = {
    world,
    body: Array.from({ length: 7 }, (_, index) => ({ x: -index * segmentGap, y: 0 })),
    heading: 0,
    food: [
      { id: 0, x: 6, y: 0, kind: 'berry' },
      { id: 1, x: 14, y: 1.5, kind: 'lime' },
    ],
    age: 0,
    score: 0,
    bites: 0,
    combo: 0,
    maxCombo: 0,
    lastBite: -comboWindow,
    energy: 100,
    speeding: false,
    level: 1,
    xp: 0,
    shield: false,
    ghostUntil: 0,
    timers: { magnet: 0, frenzy: 0, turbo: 0, sludge: 0 },
    nextPower: 8,
    nextRush: 25,
    nextId: 2,
    result: '',
  }
  refill(arena, random)
  const hazardCount = world === 'neon' ? 6 : world === 'candy' ? 3 : 0
  for (let i = 0; i < hazardCount; i++) spawn(arena, 'thorn', random)
  return arena
}

function useShield(arena: Arena, events: ArenaEvent[]) {
  arena.shield = false
  arena.ghostUntil = arena.age + 1.35
  events.push({ ...arena.body[0]!, kind: 'shield-used' })
}

function collect(arena: Arena, food: Food, events: ArenaEvent[]) {
  if (food.kind === 'thorn') return
  if (isPower(food.kind)) {
    if (food.kind === 'shield') arena.shield = true
    else {
      arena.timers[food.kind] = arena.age + (food.kind === 'frenzy' ? 8 : 12)
      if (food.kind === 'turbo') arena.timers.sludge = 0
      if (food.kind === 'sludge') arena.timers.turbo = 0
    }
    events.push({ ...food })
    return
  }
  const scoreScale = arena.world === 'neon' ? 1.4 : arena.world === 'candy' ? 1.2 : 1
  arena.combo = arena.age - arena.lastBite < comboWindow ? Math.min(8, arena.combo + 1) : 1
  arena.lastBite = arena.age
  arena.maxCombo = Math.max(arena.maxCombo, arena.combo)
  const points =
    Math.round(pointValue[food.kind] * scoreScale) *
    arena.combo *
    (arena.timers.frenzy > arena.age ? 2 : 1)
  arena.score += points
  arena.xp += points
  arena.bites++
  arena.energy = Math.min(100, arena.energy + 16)
  for (let i = 0; i < (food.kind === 'gold' ? 2 : 1) && arena.body.length < maxSegments; i++)
    arena.body.push({ ...arena.body.at(-1)! })
  events.push({ ...food, points })
  while (arena.xp >= xpGoal(arena.level)) {
    arena.xp -= xpGoal(arena.level)
    arena.level++
    events.push({ ...arena.body[0]!, kind: 'level' })
  }
}

// Fixed-step simulation. Frame timing and rendering live in the Vue component.
export function stepArena(
  arena: Arena,
  direction: number | null,
  boost: boolean,
  dt: number,
  random = Math.random,
): ArenaEvent[] {
  if (arena.result) return []
  const events: ArenaEvent[] = []
  arena.age += dt
  const head = arena.body[0]!
  if (direction !== null) {
    const delta = Math.atan2(
      Math.sin(direction - arena.heading),
      Math.cos(direction - arena.heading),
    )
    arena.heading += clamp(delta, -3.6 * dt, 3.6 * dt)
  }

  const free = arena.age < arena.timers.turbo
  arena.speeding = free || (boost && arena.energy >= (arena.speeding ? 0.5 : 8))
  arena.energy = clamp(arena.energy + (arena.speeding && !free ? -30 : 5) * dt, 0, 100)
  const slow = arena.age < arena.timers.sludge ? 0.62 : 1
  const pace = (9.8 + Math.min(3, (arena.level - 1) * 0.25)) * (arena.speeding ? 1.66 : 1) * slow
  head.x += Math.cos(arena.heading) * pace * dt
  head.y += Math.sin(arena.heading) * pace * dt

  const radius = Math.hypot(head.x, head.y)
  if (radius > limit) {
    if (!arena.shield) {
      arena.result = '撞到了场地边缘'
      return events
    }
    useShield(arena, events)
    head.x *= (limit - 0.4) / radius
    head.y *= (limit - 0.4) / radius
    arena.heading = Math.atan2(-head.y, -head.x)
  }

  for (let i = 1; i < arena.body.length; i++) {
    const segment = arena.body[i]!
    const leader = arena.body[i - 1]!
    const gap = distance(leader, segment)
    if (gap > segmentGap) {
      segment.x = leader.x + ((segment.x - leader.x) * segmentGap) / gap
      segment.y = leader.y + ((segment.y - leader.y) * segmentGap) / gap
    }
  }

  if (
    arena.age >= arena.ghostUntil &&
    arena.body.slice(5).some((segment) => distance(segment, head) < 1.6)
  ) {
    if (!arena.shield) {
      arena.result = '撞到了自己的身体'
      return events
    }
    useShield(arena, events)
  }

  const levelBefore = arena.level
  let refillFruit = false
  arena.food = arena.food.filter((food) => {
    if (food.until !== undefined && food.until <= arena.age) return false
    if (arena.result) return true
    const gap = distance(food, head)
    if (food.kind === 'thorn') {
      if (gap >= 2.05 || arena.age < arena.ghostUntil) return true
      if (!arena.shield) {
        arena.result = '碰到了尖刺'
        return true
      }
      useShield(arena, events)
      return false
    }
    if (gap < 1.95) {
      collect(arena, food, events)
      refillFruit ||= food.kind !== 'gold' && !isPower(food.kind)
      return false
    }
    if (!isPower(food.kind) && arena.age < arena.timers.magnet && gap < 9) {
      food.x += (head.x - food.x) * dt * 4
      food.y += (head.y - food.y) * dt * 4
    }
    return true
  })
  if (refillFruit) refill(arena, random)
  if (
    arena.level > levelBefore &&
    arena.level >= 3 &&
    arena.food.filter(({ kind }) => kind === 'thorn').length < 10
  )
    spawn(arena, 'thorn', random)
  if (arena.age - arena.lastBite > comboWindow) arena.combo = 0
  if (arena.result) return events

  if (arena.age >= arena.nextPower) {
    arena.nextPower += 12
    const kind = powers[Math.floor(random() * powers.length)]!
    spawn(arena, kind, random, head, 15, 15)
  }
  if (arena.age >= arena.nextRush) {
    arena.nextRush += 32
    const center = position(random, head, 15)
    for (let i = 0; i < 7; i++) spawn(arena, 'gold', random, center, 9, 12)
    events.push({ ...center, kind: 'rush' })
  }
  return events
}
