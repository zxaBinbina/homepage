/** UNO rules engine shared by the multiplayer room. State is fully
 * serializable and every mutation returns a new state, mirroring the style of
 * doudizhu.ts. Family-standard rules: draws are immediate (no stacking),
 * wild four is always legal, and no UNO-call penalty. */

export type UnoColor = 0 | 1 | 2 | 3 | 4 // 0 red, 1 yellow, 2 green, 3 blue, 4 wild
export type UnoValue = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | 'skip' | 'reverse' | 'draw2' | 'wild' | 'wild4'
export type UnoCard = { id: number; color: UnoColor; value: UnoValue }
export type UnoState = {
  hands: UnoCard[][]
  deck: UnoCard[]
  discard: UnoCard[]
  top: UnoCard | null
  called: UnoColor | null // color chosen for a wild on top of the discard
  turn: number
  direction: 1 | -1
  drawn: boolean // current player already drew this turn
  finished: number | null
}

export const unoColors = ['红', '黄', '绿', '蓝'] as const
export const unoValueNames: { [K in Exclude<UnoValue, `${0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9}`>]: string } = {
  skip: '跳过',
  reverse: '反转',
  draw2: '+2',
  wild: '万能',
  wild4: '万能+4',
}
const colorValues: UnoValue[] = [
  '0',
  '1',
  '1',
  '2',
  '2',
  '3',
  '3',
  '4',
  '4',
  '5',
  '5',
  '6',
  '6',
  '7',
  '7',
  '8',
  '8',
  '9',
  '9',
  'skip',
  'skip',
  'reverse',
  'reverse',
  'draw2',
  'draw2',
]
const wildValues: UnoValue[] = ['wild', 'wild', 'wild', 'wild', 'wild4', 'wild4', 'wild4', 'wild4']
const isNumberCard = (value: UnoValue) =>
  value !== 'skip' && value !== 'reverse' && value !== 'draw2' && value !== 'wild' && value !== 'wild4'

function shuffle<T>(items: T[]): T[] {
  const next = [...items]
  for (let i = next.length - 1; i > 0; i--) {
    const swap = Math.floor(Math.random() * (i + 1))
    ;[next[i], next[swap]!] = [next[swap]!, next[i]!]
  }
  return next
}

export function buildUnoDeck(): UnoCard[] {
  const cards: UnoCard[] = []
  let id = 0
  for (const color of [0, 1, 2, 3] as const)
    for (const value of colorValues) cards.push({ id: id++, color, value })
  for (const value of wildValues) cards.push({ id: id++, color: 4, value })
  return cards
}

export function newUno(seats: number): UnoState {
  let deck = shuffle(buildUnoDeck())
  const hands: UnoCard[][] = Array.from({ length: seats }, () => [])
  for (let round = 0; round < 7; round++)
    for (const hand of hands) hand.push(deck.pop()!)
  let top = deck.pop()!
  // The starter must be a plain number card so the first turn has no side effects.
  while (!isNumberCard(top.value)) {
    deck.unshift(top)
    top = deck.pop()!
  }
  return {
    hands,
    deck,
    discard: [],
    top,
    called: null,
    turn: Math.floor(Math.random() * seats),
    direction: 1,
    drawn: false,
    finished: null,
  }
}

function matches(card: UnoCard, state: UnoState): boolean {
  if (card.color === 4) return true
  const active = state.called ?? state.top!.color
  return card.color === active || card.value === state.top!.value
}

/** Cards the seat may legally play right now. */
export function unoPlayable(state: UnoState, seat: number): number[] {
  if (state.finished !== null || state.turn !== seat) return []
  return state.hands[seat]!.filter((card) => matches(card, state)).map((card) => card.id)
}

function nextSeat(state: UnoState, from = state.turn, step = 1): number {
  const seats = state.hands.length
  return (from + state.direction * step + seats * step + seats * 4) % seats
}

function refillDeck(state: UnoState) {
  if (state.deck.length) return
  state.deck = shuffle(state.discard.splice(0, state.discard.length))
}

function draw(state: UnoState, seat: number, count: number): UnoCard[] {
  const taken: UnoCard[] = []
  for (let i = 0; i < count; i++) {
    refillDeck(state)
    const card = state.deck.pop()
    if (!card) break
    state.hands[seat]!.push(card)
    taken.push(card)
  }
  return taken
}

function advance(state: UnoState, step = 1) {
  state.turn = nextSeat(state, state.turn, step)
  state.drawn = false
  // `called` survives the turn switch: a wild top keeps its chosen color
  // active until the next card is played.
}

export type UnoAction =
  | { type: 'play'; card: number; color?: UnoColor }
  | { type: 'draw' }
  | { type: 'pass' }

/** Apply one seat action; returns the drawn cards when applicable so the
 * caller can report them. Throws with a friendly message on illegal moves. */
export function applyUno(state: UnoState, seat: number, action: UnoAction): { drawn?: UnoCard[] } {
  if (state.finished !== null) throw new Error('本局已经结束。')
  if (state.turn !== seat) throw new Error('还没有轮到你。')
  if (action.type === 'play') {
    const hand = state.hands[seat]!
    const index = hand.findIndex((card) => card.id === action.card)
    if (index < 0) throw new Error('只能出你手里的牌。')
    const card = hand[index]!
    if (!matches(card, state)) throw new Error('这张牌和当前牌面不匹配。')
    if (card.color === 4 && action.color === undefined) throw new Error('请为万能牌选择颜色。')
    if (card.color !== 4 && action.color !== undefined) throw new Error('只有万能牌需要选颜色。')
    if (action.color !== undefined && (action.color < 0 || action.color > 3))
      throw new Error('请选择正确的颜色。')
    hand.splice(index, 1)
    if (state.top) state.discard.push(state.top)
    state.top = card
    state.called = card.color === 4 ? (action.color as UnoColor) : null
    if (!hand.length) {
      state.finished = seat
      return {}
    }
    if (card.value === 'skip') advance(state, 2)
    else if (card.value === 'reverse') {
      if (state.hands.length === 2) advance(state, 2)
      else {
        state.direction = (state.direction * -1) as 1 | -1
        advance(state, 1)
      }
    } else if (card.value === 'draw2') {
      const victim = nextSeat(state)
      draw(state, victim, 2)
      advance(state, 2)
    } else if (card.value === 'wild4') {
      const victim = nextSeat(state)
      draw(state, victim, 4)
      advance(state, 2)
    } else advance(state, 1)
    return {}
  }
  if (action.type === 'draw') {
    if (state.drawn) throw new Error('这一回合已经抽过牌了。')
    const taken = draw(state, seat, 1)
    state.drawn = true
    return { drawn: taken }
  }
  // pass: only after drawing, and only when the drawn card (or hand) offers
  // no legal play — the caller decides; the engine re-checks anyway.
  if (!state.drawn) throw new Error('先抽一张牌，再决定要不要过。')
  if (unoPlayable(state, seat).length) throw new Error('抽到的牌可以出，请先出牌。')
  advance(state, 1)
  return {}
}

function colorCount(state: UnoState, seat: number): Record<0 | 1 | 2 | 3, number> {
  const counts = { 0: 0, 1: 0, 2: 0, 3: 0 } as Record<0 | 1 | 2 | 3, number>
  for (const card of state.hands[seat]!) if (card.color !== 4) counts[card.color]++
  return counts
}

function chooseColor(state: UnoState, seat: number): UnoColor {
  const counts = colorCount(state, seat)
  // Object.entries keys are strings; the engine compares colors strictly.
  return Number(
    (Object.entries(counts) as [string, number][]).sort((a, b) => b[1] - a[1])[0]![0],
  ) as UnoColor
}

/** Bot policy: pressure cards first, then numbers (favouring the dominant
 * colour), and wilds last so the round keeps draining hands. */
export function chooseUno(state: UnoState, seat: number): UnoAction {
  const playable = state.hands[seat]!.filter((card) => matches(card, state))
  if (playable.length) {
    const counts = colorCount(state, seat),
      preferred = Number(
        (Object.entries(counts) as [string, number][]).sort((a, b) => b[1] - a[1])[0]![0],
      ) as 0 | 1 | 2 | 3
    const tier = (card: UnoCard) =>
      card.color === 4
        ? card.value === 'wild4'
          ? 6
          : 5
        : card.value === 'draw2'
          ? 1
          : card.value === 'skip' || card.value === 'reverse'
            ? 2
            : 3
    playable.sort((a, b) => {
      const diff = tier(a) - tier(b)
      if (diff) return diff
      const colorDiff = (b.color === preferred ? 1 : 0) - (a.color === preferred ? 1 : 0)
      return colorDiff || a.id - b.id
    })
    const card = playable[0]!
    if (card.color === 4) return { type: 'play', card: card.id, color: chooseColor(state, seat) }
    return { type: 'play', card: card.id }
  }
  return { type: 'draw' }
}

/** After a bot drew, it immediately plays the drawn card when legal. */
export function chooseUnoAfterDraw(state: UnoState, seat: number): UnoAction | null {
  const playable = unoPlayable(state, seat)
  if (!playable.length) return { type: 'pass' }
  const card = state.hands[seat]!.find((candidate) => candidate.id === playable[0])!
  if (card.color === 4) return { type: 'play', card: card.id, color: chooseColor(state, seat) }
  return { type: 'play', card: card.id }
}
