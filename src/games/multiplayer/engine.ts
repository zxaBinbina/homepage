import {
  Chess,
  newChess,
  playChess,
  chessResult,
  chooseChess,
  squareAt,
  squareIndex,
  pieceNames,
  type ChessState,
  type ChessTurn,
} from '../chess'
import {
  newXiangqi,
  applyChessMove,
  legalChessMoves,
  chessOutcome,
  chessName,
  chooseXiangqi,
} from '../xiangqi'
import { winningLine, chooseGomoku } from '../gomoku'
import { newGo, playGo, passGo, goGroup, scoreGo, chooseGo, type GoState } from '../go'
import {
  newDoudizhu,
  bid,
  playDoudizhu,
  chooseComputer,
  computerBid,
  type DDState,
} from '../doudizhu'
import {
  newJunqi,
  moveJunqi,
  canPlaceJunqi,
  canMove,
  chooseJunqi,
  rankNames,
  type JState,
} from '../junqi'
import {
  createJunqiKnowledge,
  advanceJunqiKnowledge,
  observeJunqi,
  chooseJunqiChallenge,
  type JKnowledge,
} from '../junqiKnowledge'
import type { OnlineKind, RoomSettings, RoomCommand, GameView } from './types'
import {
  newBilliards,
  placeCue,
  shootBilliards,
  stepBilliards,
  chooseBilliards,
  type BilliardState,
  type BilliardPlayback,
} from '../billiards'
import { moveNumbers, newNumberGame, numbersOver, traceSlide } from '../twenty48'
import {
  applyUno,
  chooseUno,
  chooseUnoAfterDraw,
  newUno,
  unoPlayable,
  type UnoAction,
  type UnoState,
} from '../uno'

type GridState = { board: number[]; turn: number; quiet: number; positions: string[] }
export type RaceState = {
  boards: [number[], number[]]
  scores: [number, number]
  bests: [number, number]
  alive: [boolean, boolean]
  reached: [boolean, boolean]
  endsAt: number
}
/** Seconds each player gets in a 2048 race. The room moves this deadline
 * forward when waiting for reconnects so nobody loses play time. */
export const raceSeconds = 180
type Position =
  | GridState
  | ChessState
  | GoState
  | DDState
  | JState
  | BilliardState
  | RaceState
  | UnoState
type PositionSnapshot = {
  position: Position
  positionCount: number
  last: GameView['last']
  knowledge: JKnowledge | null
  ply: number
}
export type OnlineGame = {
  kind: OnlineKind
  position: Position
  last: GameView['last']
  ply: number
  result: GameView['result']
  history: { seat: number; before: PositionSnapshot }[]
  setupReady: number[]
  dead: number[]
  scoreReady: number[]
  knowledge: JKnowledge | null
  billiardPlayback: BilliardPlayback | null
}
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value))
const sideOf = (seat: number) => (seat === 0 ? 1 : -1)
export function newOnlineGame(kind: OnlineKind, seats = 2): OnlineGame {
  const position: Position =
    kind === 'chess'
      ? newChess()
      : kind === 'go'
        ? newGo()
        : kind === 'doudizhu'
          ? newDoudizhu()
          : kind === 'billiards'
            ? newBilliards()
            : kind === 'junqi'
              ? newJunqi()
              : kind === 'uno'
                ? newUno(Math.max(2, Math.min(4, seats)))
                : kind === 'twenty48'
                ? {
                    boards: [newNumberGame().board, newNumberGame().board],
                    scores: [0, 0],
                    bests: [0, 0],
                    alive: [true, true],
                    reached: [false, false],
                    endsAt: Date.now() + raceSeconds * 1000,
                  }
                : {
                    board: kind === 'xiangqi' ? newXiangqi() : Array<number>(225).fill(0),
                    turn: 1,
                    quiet: 0,
                    positions: [],
                  }
  if (kind === 'xiangqi')
    (position as GridState).positions = [(position as GridState).board.join(',') + ':1']
  return {
    kind,
    position,
    last: null,
    ply: 0,
    result: null,
    history: [],
    setupReady: [],
    dead: [],
    scoreReady: [],
    knowledge: kind === 'junqi' ? createJunqiKnowledge(position as JState) : null,
    billiardPlayback: null,
  }
}
export function raceDeadline(game: OnlineGame): number | null {
  return game.kind === 'twenty48' ? (game.position as RaceState).endsAt : null
}
/** Settle a finished race by comparing totals. Called when the clock runs out
 * or both boards are stuck; winners is empty on an exact tie. */
function finishRace(game: OnlineGame) {
  if (game.result) return
  const state = game.position as RaceState,
    [black, white] = state.scores,
    winners = black === white ? [] : black > white ? [0] : [1]
  game.result = {
    winners,
    message:
      '比分 ' +
      black +
      ' 比 ' +
      white +
      (winners.length ? '，比分领先者获胜。' : '，双方平分秋色。'),
  }
}
export function gameStatus(game: OnlineGame): GameView['status'] {
  if (game.result) return 'finished'
  if (game.kind === 'junqi' && game.setupReady.length < 2) return 'setup'
  if (game.kind === 'go' && (game.position as GoState).passes >= 2) return 'scoring'
  return 'playing'
}
/** Whether the race clock has run out on an unfinished game. */
export function raceExpired(game: OnlineGame, now = Date.now()): boolean {
  return game.kind === 'twenty48' && !game.result && (game.position as RaceState).endsAt <= now
}
/** Close a race whose clock ran out; remaining boards compare totals. */
export function expireRace(game: OnlineGame) {
  if (game.kind !== 'twenty48' || game.result) return
  finishRace(game)
}
export function gameTurn(game: OnlineGame) {
  if (game.kind === 'billiards') return (game.position as BilliardState).current
  if (game.kind === 'doudizhu') return (game.position as DDState).turn
  if (game.kind === 'uno') return (game.position as UnoState).turn
  if (game.kind === 'twenty48') return -1
  if (game.kind === 'chess')
    return new Chess((game.position as ChessState).fen).turn() === 'w' ? 0 : 1
  return (game.position as GridState | GoState | JState).turn === 1 ? 0 : 1
}
export function undoAllowed(game: OnlineGame, settings: RoomSettings, seat: number) {
  return (
    settings.undo !== 'disabled' &&
    game.kind !== 'doudizhu' &&
    game.kind !== 'twenty48' &&
    game.kind !== 'uno' &&
    !(game.kind === 'junqi' && settings.junqi === 'hidden') &&
    game.history.some((h) => h.seat === seat) &&
    gameStatus(game) !== 'setup' &&
    !billiardPlaybackActive(game)
  )
}
export function billiardPlaybackActive(game: OnlineGame, now = Date.now()) {
  return !!game.billiardPlayback && game.billiardPlayback.endsAt > now
}
function remember(game: OnlineGame, seat: number, settings: RoomSettings) {
  if (
    game.kind === 'doudizhu' ||
    game.kind === 'twenty48' ||
    game.kind === 'uno' ||
    (game.kind === 'junqi' && settings.junqi === 'hidden')
  )
    return
  const position = clone(game.position)
  const positionCount = 'positions' in position ? position.positions.length : 0
  if ('positions' in position) position.positions = []
  game.history.push({
    seat,
    before: { position, positionCount, last: clone(game.last), knowledge: null, ply: game.ply },
  })
  if (game.history.length > (game.kind === 'junqi' ? 20 : 100)) game.history.shift()
}
export function undoOnlineGame(game: OnlineGame, seat: number) {
  let index = game.history.length - 1
  while (index >= 0 && game.history[index]!.seat !== seat) index--
  if (index < 0) throw new Error('还没有可以撤回的走法。')
  const before = game.history[index]!.before
  const positions =
    'positions' in game.position ? game.position.positions.slice(0, before.positionCount) : []
  game.position = clone(before.position)
  if ('positions' in game.position) game.position.positions = positions
  game.last = clone(before.last)
  game.knowledge = game.kind === 'junqi' ? createJunqiKnowledge(game.position as JState) : null
  game.ply = before.ply
  game.history = game.history.slice(0, index)
  game.dead = []
  game.scoreReady = []
  game.result = null
  game.billiardPlayback = null
}
function finish(game: OnlineGame, winner: number, message: string) {
  game.result = { winners: winner ? [winner === 1 ? 0 : 1] : [], message }
}
export function resignOnlineGame(game: OnlineGame, seat: number) {
  if (game.result) return
  if (game.kind === 'doudizhu' || game.kind === 'uno') return
  game.billiardPlayback = null
  if (game.kind === 'billiards') {
    const position = game.position as BilliardState
    position.phase = 'over'
    position.winner = (1 - seat) as 0 | 1
    position.message = '对手离开或未能及时重连，本局结束。'
  }
  finish(game, -sideOf(seat), '对手离开或未能及时重连，本局结束。')
}
export function actOnlineGame(
  game: OnlineGame,
  settings: RoomSettings,
  seat: number,
  action: RoomCommand,
  now = Date.now(),
) {
  if (game.result) throw new Error('本局已经结束。')
  if (billiardPlaybackActive(game, now)) throw new Error('球还在滚动，请等这一杆结束。')
  const status = gameStatus(game)
  if (status === 'setup') {
    if (game.setupReady.includes(seat)) throw new Error('你已确认布阵，请等待对手。')
    if (action.type === 'setup-ready') {
      game.setupReady.push(seat)
      return
    }
    if (action.type !== 'move') throw new Error('请先完成布阵。')
    const state = game.position as JState
    const a = state.board[action.from ?? -1],
      b = state.board[action.to ?? -1]
    if (
      !a ||
      !b ||
      a.side !== sideOf(seat) ||
      b.side !== sideOf(seat) ||
      !canPlaceJunqi(a, action.to!) ||
      !canPlaceJunqi(b, action.from!)
    )
      throw new Error('这两枚棋子的位置不符合布阵要求。')
    const board = [...state.board]
    ;[board[action.from!]!, board[action.to!]!] = [b, a]
    game.position = { ...state, board }
    game.knowledge = createJunqiKnowledge(game.position)
    return
  }
  if (status === 'scoring') {
    const state = game.position as GoState
    if (action.type === 'dead') {
      const at = action.to ?? -1
      if (!Number.isInteger(at) || !state.board[at]) throw new Error('请点选需要标记的棋子。')
      const group = goGroup(state.board, at).stones
      game.dead = game.dead.includes(at)
        ? game.dead.filter((n) => !group.includes(n))
        : [...new Set([...game.dead, ...group])]
      game.scoreReady = []
    } else if (action.type === 'score') {
      if (!game.scoreReady.includes(seat)) game.scoreReady.push(seat)
      if (game.scoreReady.length === 2) {
        const score = scoreGo(state.board, game.dead)
        finish(game, score.winner, '黑棋 ' + score.black + ' 目，白棋 ' + score.white + ' 目。')
      }
    } else if (action.type === 'resume-play') {
      game.position = { ...state, passes: 0 }
      game.dead = []
      game.scoreReady = []
    } else throw new Error('请双方核对死子并确认数子，或继续对局。')
    return
  }
  if (game.kind === 'twenty48') {
    // Both seats play their own board concurrently; there is no shared turn.
    if (action.type !== 'move') throw new Error('请选择移动方向。')
    const direction = action.direction
    if (direction !== 'left' && direction !== 'right' && direction !== 'up' && direction !== 'down')
      throw new Error('请选择移动方向。')
    const state = game.position as RaceState
    if (!state.alive[seat]) throw new Error('你的棋盘已经结束，等对手走完或时间到。')
    const moved = moveNumbers({ board: state.boards[seat]!, score: state.scores[seat]! }, direction)
    // Sliding into a wall is a no-op, matching the offline game's silence.
    if (moved.board === state.boards[seat]) return
    state.boards[seat] = moved.board
    state.scores[seat] = moved.score
    state.bests[seat] = Math.max(...moved.board)
    if (state.bests[seat]! >= 2048 && !state.reached[seat]) {
      state.reached[seat] = true
      state.alive[seat] = false
      finish(game, sideOf(seat), '率先合成 2048，本局结束。')
    } else if (numbersOver(moved.board)) {
      state.alive[seat] = false
      if (!state.alive[(seat + 1) % 2]) finishRace(game)
    }
    game.ply++
    return
  }
  if (action.type !== 'move' || gameTurn(game) !== seat) throw new Error('还没有轮到你。')
  if (game.kind === 'billiards') {
    const move = action.billiards
    if (!move || (move.type !== 'place' && move.type !== 'shot'))
      throw new Error('请选择摆球或击球。')
    const next = clone(game.position as BilliardState)
    if (move.type === 'place') {
      if (!placeCue(next, move.x, move.y)) throw new Error('这个位置不能摆放白球。')
      next.message = '白球已就位，瞄准后击球。'
      game.position = next
      return
    }
    if (
      !Number.isFinite(move.angle) ||
      !Number.isFinite(move.power) ||
      move.power < 0.01 ||
      move.power > 1 ||
      Math.abs(move.angle) > Math.PI * 2
    )
      throw new Error('击球方向或力量不正确。')
    if (move.placement && !placeCue(next, move.placement.x, move.placement.y))
      throw new Error('这个位置不能摆放白球。')
    const initial = clone(next)
    if (!shootBilliards(next, move.angle, move.power)) throw new Error('请先摆好白球再击球。')
    let ticks = 0
    while (next.phase === 'rolling' && ticks < 3600) {
      stepBilliards(next, 1 / 120, ['先手方', '后手方'])
      ticks++
    }
    if (next.phase === 'rolling') throw new Error('这一杆暂时未能完成，请重新击球。')
    remember(game, seat, settings)
    game.position = next
    game.ply++
    game.last = null
    game.billiardPlayback = {
      id: game.ply,
      initial,
      angle: move.angle,
      power: move.power,
      ticks,
      startedAt: now,
      endsAt: now + Math.ceil((ticks / 120) * 1000),
    }
    if (next.phase === 'over') game.result = { winners: [next.winner!], message: next.message }
    return
  }
  if (game.kind === 'uno') {
    if (action.type !== 'move') throw new Error('请出牌或抽牌。')
    const state = game.position as UnoState
    let move: UnoAction
    if (action.action === 'draw') move = { type: 'draw' }
    else if (action.action === 'pass') move = { type: 'pass' }
    else {
      if (typeof action.card !== 'number') throw new Error('请选择要出的牌。')
      move = {
        type: 'play',
        card: action.card,
        ...(action.color !== undefined ? { color: action.color as 0 | 1 | 2 | 3 } : {}),
      }
    }
    applyUno(state, seat, move)
    game.ply++
    game.last = null
    if (state.finished !== null)
      game.result = { winners: [state.finished], message: '率先出完手牌，本局结束。' }
    return
  }
  const side = sideOf(seat),
    to = action.to ?? -1,
    from = action.from ?? -1
  let next: Position | null = null
  if (game.kind === 'xiangqi') {
    const state = game.position as GridState
    if (!legalChessMoves(state.board, side).some((m) => m.from === from && m.to === to))
      throw new Error('这个走法不合法。')
    const board = applyChessMove(state.board, { from, to })
    next = {
      board,
      turn: -side,
      quiet: state.board[to] ? 0 : state.quiet + 1,
      positions: [...state.positions, board.join(',') + ':' + -side],
    }
  } else if (game.kind === 'gomoku') {
    const state = game.position as GridState
    if (!Number.isInteger(to) || to < 0 || to >= 225 || state.board[to])
      throw new Error('请在空交点落子。')
    const board = [...state.board]
    board[to] = side
    next = { ...state, board, turn: -side }
  } else if (game.kind === 'chess') {
    if (
      !Number.isInteger(from) ||
      !Number.isInteger(to) ||
      from < 0 ||
      from > 63 ||
      to < 0 ||
      to > 63
    )
      throw new Error('请选择棋盘内的位置。')
    if (action.promotion && !['q', 'r', 'b', 'n'].includes(action.promotion))
      throw new Error('请选择正确的升变棋子。')
    next = playChess(
      game.position as ChessState,
      {
        from: squareAt(from),
        to: squareAt(to),
        ...(action.promotion ? { promotion: action.promotion } : {}),
      } as ChessTurn,
    )
  } else if (game.kind === 'go') {
    const state = game.position as GoState
    const move = to === -1 ? { state: passGo(state) } : playGo(state, to)
    if ('error' in move) throw new Error(move.error)
    next = move.state
  } else if (game.kind === 'doudizhu') {
    const state = game.position as DDState
    if (state.landlord === -1) next = bid(state, action.bid ?? -1)
    else {
      if (
        !Array.isArray(action.cards) ||
        action.cards.length > 20 ||
        new Set(action.cards).size !== action.cards.length
      )
        throw new Error('请选择正确的手牌。')
      const cards = action.cards.map((id) => state.hands[seat]!.find((c) => c.id === id))
      if (cards.some((c) => !c)) throw new Error('只能使用自己的手牌。')
      next = playDoudizhu(state, cards as DDState['last'])
    }
  } else {
    next = moveJunqi(game.position as JState, from, to)
  }
  if (!next) throw new Error('这个操作不符合当前游戏规则。')
  remember(game, seat, settings)
  if (game.kind === 'junqi')
    game.knowledge = advanceJunqiKnowledge(
      game.knowledge!,
      game.position as JState,
      next as JState,
      from,
      to,
    )
  game.position = next
  game.ply++
  game.last = ['doudizhu'].includes(game.kind) || to === -1 ? null : { from, to }
  if (game.kind === 'xiangqi') {
    const state = next as GridState,
      winner = chessOutcome(state.board, state.turn)
    if (winner) finish(game, winner, '本局已分出胜负。')
    else if (
      state.quiet >= 120 ||
      state.positions.filter((p) => p === state.positions.at(-1)).length >= 3
    )
      finish(game, 0, '本局和棋。')
  } else if (game.kind === 'gomoku') {
    const state = next as GridState
    if (winningLine(state.board, to).length) finish(game, side, '五子连成一线，本局结束。')
    else if (state.board.every(Boolean)) finish(game, 0, '棋盘已满，本局和棋。')
  } else if (game.kind === 'chess') {
    const result = chessResult(next as ChessState)
    if (result) finish(game, result.winner, result.reason + '。')
  } else if (game.kind === 'junqi' && (next as JState).finished)
    finish(game, (next as JState).finished, '本局已分出胜负。')
  else if (game.kind === 'doudizhu') {
    const state = next as DDState
    if (state.finished !== null)
      game.result = {
        winners:
          state.finished === state.landlord
            ? [state.landlord]
            : [0, 1, 2].filter((s) => s !== state.landlord),
        message:
          (state.finished === state.landlord ? '地主' : '农民') +
          '获胜 · 本局 ' +
          state.multiplier +
          ' 倍。',
      }
    else if (state.bidCount === 3 && state.landlord === -1) {
      game.position = newDoudizhu()
      game.last = null
    }
  }
}
export function automaticAction(
  game: OnlineGame,
  settings: RoomSettings,
  seatOverride?: number,
): RoomCommand {
  const base: RoomCommand = { type: 'move', revision: 0 }
  const seat = seatOverride ?? gameTurn(game),
    side = sideOf(seat)
  if (game.kind === 'twenty48') {
    // A modest greedy bot: prefer merges, then open space, then a neutral shift.
    const board = (game.position as RaceState).boards[seat]!
    let best: { direction: RoomCommand['direction']; value: number } | null = null
    for (const direction of ['left', 'up', 'right', 'down'] as const) {
      const trace = traceSlide(board, direction)
      if (!trace.changed) continue
      const open = trace.board.filter((value) => !value).length,
        value = trace.gained * 3 + open * 2
      if (!best || value > best.value) best = { direction, value }
    }
    if (!best) throw new Error('没有可用的移动。')
    return { ...base, direction: best.direction }
  }
  if (game.kind === 'uno') {
    const state = game.position as UnoState
    const move = state.drawn ? chooseUnoAfterDraw(state, seat) : chooseUno(state, seat)
    if (!move) return { ...base, action: 'pass' }
    if (move.type === 'play')
      return {
        ...base,
        card: move.card,
        ...(move.color !== undefined ? { color: move.color } : {}),
      }
    if (move.type === 'draw') return { ...base, action: 'draw' }
    return { ...base, action: 'pass' }
  }
  if (game.kind === 'billiards') {
    const move = chooseBilliards(game.position as BilliardState, Math.random, seat as 0 | 1)
    if (!move) throw new Error('没有可用的击球位置。')
    return {
      ...base,
      billiards: {
        type: 'shot',
        angle: move.angle,
        power: move.power,
        ...(move.placement ? { placement: move.placement } : {}),
      },
    }
  }
  if (game.kind === 'gomoku') {
    const to = chooseGomoku((game.position as GridState).board, side, 0, 50)
    if (to === null) throw new Error('没有合法走法。')
    return { ...base, to }
  }
  if (game.kind === 'xiangqi')
    return { ...base, ...chooseXiangqi((game.position as GridState).board, side, 0, 50) }
  if (game.kind === 'chess') {
    const move = chooseChess(game.position as ChessState, 0)
    if (!move) throw new Error('没有合法走法。')
    return {
      ...base,
      from: squareIndex(move.from),
      to: squareIndex(move.to),
      promotion: move.promotion,
    }
  }
  if (game.kind === 'go') return { ...base, to: chooseGo(game.position as GoState, 0) }
  if (game.kind === 'doudizhu') {
    const state = game.position as DDState
    return state.landlord === -1
      ? { ...base, bid: computerBid(state.hands[seat]!, Math.max(...state.bids)) }
      : { ...base, cards: chooseComputer(state).map((c) => c.id) }
  }
  const state = game.position as JState
  // Reorient the open-board AI; hidden-board AI receives only this seat's observations.
  const move =
    settings.junqi === 'hidden'
      ? chooseJunqiChallenge(observeJunqi(state, side, game.knowledge!), {})
      : chooseJunqi({ ...state, turn: side })
  if (!move) throw new Error('没有合法走法。')
  return { ...base, from: move[0], to: move[1] }
}
export function projectGame(
  game: OnlineGame,
  settings: RoomSettings,
  seat: number,
  privateView = true,
): GameView {
  const status = gameStatus(game),
    turn = gameTurn(game),
    side = sideOf(seat)
  const view: GameView = {
    board: [],
    columns: 0,
    turn,
    status,
    last: game.last,
    targets: {},
    promotions: {},
    ply: game.ply,
    result: game.result,
    setupReady: game.setupReady,
    dead: game.dead,
    scoreReady: game.scoreReady,
    score: null,
    hand: [],
    counts: [],
    bottom: [],
    lastCards: [],
    lastPlayer: -1,
    landlord: -1,
    bids: [],
    multiplier: 1,
    canPass: false,
    canUndo: privateView && undoAllowed(game, settings, seat),
    hint: [],
    billiards: null,
    billiardPlayback: null,
    race: null,
    uno: null,
  }
  if (game.kind === 'billiards') {
    view.billiards = clone(game.position as BilliardState)
    view.billiardPlayback = game.billiardPlayback ? clone(game.billiardPlayback) : null
    return view
  }
  if (game.kind === 'twenty48') {
    // Race boards are public: both players may watch each other's progress.
    const state = game.position as RaceState
    view.race = {
      boards: clone(state.boards),
      scores: [...state.scores],
      bests: [...state.bests],
      alive: [...state.alive],
      reached: [...state.reached],
      endsAt: state.endsAt,
    }
    return view
  }
  if (game.kind === 'uno') {
    const state = game.position as UnoState
    view.uno = {
      hand: privateView
        ? state.hands[seat]!.map((card) => ({ id: card.id, color: card.color, value: card.value }))
        : [],
      counts: state.hands.map((hand) => hand.length),
      top: state.top ? { id: state.top.id, color: state.top.color, value: state.top.value } : null,
      called: state.called,
      turn: state.turn,
      direction: state.direction,
      playable: privateView && state.turn === seat ? unoPlayable(state, seat) : [],
      drawn: state.drawn,
      finished: state.finished,
    }
    return view
  }
  if (game.kind === 'doudizhu') {
    const state = game.position as DDState
    view.hand = privateView ? state.hands[seat]! : []
    view.counts = state.hands.map((h) => h.length)
    view.bottom = state.landlord === -1 ? [] : state.bottom
    view.lastCards = state.last
    view.lastPlayer = state.lastPlayer
    view.landlord = state.landlord
    view.bids = state.bids
    view.multiplier = state.multiplier
    view.canPass = !!state.last.length && state.lastPlayer !== seat
    if (privateView && turn === seat && state.landlord !== -1 && !game.result)
      view.hint = chooseComputer(state).map((c) => c.id)
    return view
  }
  if (game.kind === 'chess') {
    const state = game.position as ChessState,
      chess = new Chess(state.fen)
    view.columns = 8
    view.board = chess
      .board()
      .flat()
      .map((piece) =>
        piece
          ? { side: piece.color === 'w' ? 1 : -1, label: pieceNames[piece.type], piece: piece.type }
          : null,
      )
    if (privateView && turn === seat && status === 'playing')
      for (const move of chess.moves({ verbose: true })) {
        const from = squareIndex(move.from),
          to = squareIndex(move.to)
        ;(view.targets[from] ??= []).push(to)
        if (move.promotion) (view.promotions[from + ':' + to] ??= []).push(move.promotion)
      }
  } else if (game.kind === 'junqi') {
    const state = game.position as JState
    const observation = observeJunqi(state, side, game.knowledge!)
    view.columns = 5
    view.board = state.board.map((piece, at) => {
      if (!piece) return null
      const rank =
        settings.junqi === 'open' ? piece.rank : privateView ? observation.board[at]?.rank : null
      return {
        side: piece.side,
        label: rank == null ? '暗棋' : rankNames[rank]!,
        hidden: rank == null,
      }
    })
    if (privateView && status === 'setup' && !game.setupReady.includes(seat))
      state.board.forEach((piece, from) => {
        if (piece?.side !== side) return
        view.targets[from] = state.board.flatMap((other, to) =>
          other?.side === side &&
          from !== to &&
          canPlaceJunqi(piece, to) &&
          canPlaceJunqi(other, from)
            ? [to]
            : [],
        )
      })
    if (privateView && status === 'playing' && turn === seat)
      state.board.forEach((piece, from) => {
        if (piece?.side !== side) return
        // Only public reachability is sent; combat ranks never leave the server.
        view.targets[from] = state.board.flatMap((_, to) => (canMove(state, from, to) ? [to] : []))
      })
  } else {
    const state = game.position as GridState | GoState
    view.columns = game.kind === 'gomoku' ? 15 : 9
    view.board = state.board.map((piece) =>
      piece
        ? {
            side: game.kind === 'xiangqi' ? Math.sign(piece) : piece,
            label: game.kind === 'xiangqi' ? chessName(piece) : piece === 1 ? '黑棋' : '白棋',
          }
        : null,
    )
    if (game.kind === 'xiangqi' && privateView && turn === seat && status === 'playing')
      for (const move of legalChessMoves(state.board, side))
        (view.targets[move.from] ??= []).push(move.to)
    if (game.kind === 'go') {
      if (status === 'scoring' || status === 'finished')
        view.score = scoreGo(state.board, game.dead)
      if (privateView && turn === seat && status === 'playing')
        view.targets[-1] = state.board.flatMap((stone, to) =>
          !stone && !('error' in playGo(state as GoState, to)) ? [to] : [],
        )
    } else if (game.kind === 'gomoku')
      view.targets[-1] = state.board.flatMap((stone, to) => (!stone ? [to] : []))
  }
  return view
}
