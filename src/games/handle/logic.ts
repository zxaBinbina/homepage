import { pinyin } from 'pinyin-pro'
import answersRaw from './answers.json'
import overridesRaw from './overrides.json'

export type Pinyin = { initial: string; final: string; tone: number }
export type MatchType = 'exact' | 'misplaced' | 'none'
export type CharFeedback = {
  char: MatchType
  initial: MatchType
  final: MatchType
  tone: MatchType
  pinyin: Pinyin
}
export type Answer = { idiom: string; hint: string | null; py: string[] }

export const answers = answersRaw as Answer[]

/** Initials include y/w so syllables like "yi" split the same way the
 * upstream Hanzi Wordle does, keeping the match feedback familiar. */
const initialTable = [
  'zh', 'ch', 'sh', 'b', 'p', 'm', 'f', 'd', 't', 'n', 'l', 'g', 'k', 'h', 'j', 'q', 'x', 'r',
  'z', 'c', 's', 'y', 'w',
]
export function splitPinyin(raw: string): Pinyin {
  const tone = Number(raw.at(-1)) || 0
  const body = raw.replace(/[0-9]$/, '').replace(/ü/g, 'v')
  let initial = ''
  for (const head of initialTable)
    if (body.startsWith(head)) {
      initial = head
      break
    }
  let final = body.slice(initial.length)
  if (initial && !final) {
    final = initial
    initial = ''
  }
  return { initial, final, tone }
}

export function isKnownIdiom(idiom: string): boolean {
  return idiom.length === 4 && /^[\u4e00-\u9fff]{4}$/.test(idiom)
}

/** Upstream pronunciation table entries restricted to the answer pool, so
 * guesses and answers always share one reading including tone sandhi fixes. */
const overrides = overridesRaw as Record<string, string>

export function guessPinyin(idiom: string): Pinyin[] {
  const raw = overrides[idiom] ?? pinyin(idiom, { toneType: 'num' })
  return raw
    .split(' ')
    .map(splitPinyin)
}

function matchDim(value: string | number, index: number, guessAll: unknown[], answerAll: unknown[]): MatchType {
  if (value === answerAll[index]) return 'exact'
  if (answerAll.includes(value)) return 'misplaced'
  return 'none'
}

/** Score a 4-character idiom guess against the answer, one dimension per
 * syllable part, exactly like the Chinese Wordle convention. */
export function matchGuess(guess: string, answer: Answer): CharFeedback[] | null {
  if (!isKnownIdiom(guess)) return null
  const chars = Array.from(guess)
  if (chars.length !== 4) return null
  const guessPys = guessPinyin(guess),
    answerChars = Array.from(answer.idiom),
    answerPys = answer.py.map(splitPinyin)
  return chars.map((char, index) => ({
    char: matchDim(char, index, chars, answerChars),
    initial: matchDim(guessPys[index]!.initial, index, guessPys.map((p) => p.initial), answerPys.map((p) => p.initial)),
    final: matchDim(guessPys[index]!.final, index, guessPys.map((p) => p.final), answerPys.map((p) => p.final)),
    tone: matchDim(guessPys[index]!.tone, index, guessPys.map((p) => p.tone), answerPys.map((p) => p.tone)),
    pinyin: guessPys[index]!,
  }))
}

/** Deterministic daily pick in UTC+8; the Worker serves the same index so
 * every visitor sees the same idiom. */
export function dayNumber(now = Date.now()): number {
  return Math.floor((now + 8 * 3600000) / 86400000)
}
export function dailyDate(now = Date.now()): string {
  return new Date(now + 8 * 3600000).toISOString().slice(0, 10)
}
export function localDailyIndex(now = Date.now()): number {
  return dayNumber(now) % answers.length
}
export const maxGuesses = 8
