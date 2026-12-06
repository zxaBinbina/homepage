import assert from 'node:assert/strict'
import { build } from 'esbuild'

const bundle = await build({
  entryPoints: ['src/games/handle/logic.ts'],
  bundle: true,
  format: 'esm',
  write: false,
})
const engine = await import(
  'data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64')
)

// Pinyin splitting: y/w count as initials, zero-initial syllables keep the
// whole body, light tone stays 0 and ü normalizes to v.
assert.deepEqual(engine.splitPinyin('han4'), { initial: 'h', final: 'an', tone: 4 })
assert.deepEqual(engine.splitPinyin('yi1'), { initial: 'y', final: 'i', tone: 1 })
assert.deepEqual(engine.splitPinyin('wu2'), { initial: 'w', final: 'u', tone: 2 })
assert.deepEqual(engine.splitPinyin('zhi1'), { initial: 'zh', final: 'i', tone: 1 })
assert.deepEqual(engine.splitPinyin('an1'), { initial: '', final: 'an', tone: 1 })
assert.deepEqual(engine.splitPinyin('er4'), { initial: '', final: 'er', tone: 4 })
assert.deepEqual(engine.splitPinyin('li0'), { initial: 'l', final: 'i', tone: 0 })
assert.deepEqual(engine.splitPinyin('lv3'), { initial: 'l', final: 'v', tone: 3 })

const answer = engine.answers.find((entry) => entry.idiom === '一心一意') ?? engine.answers[0]
const self = engine.matchGuess(answer.idiom, answer)
assert.ok(self.every((tile) => tile.char === 'exact'))
assert.ok(
  self.every((tile) => tile.initial === 'exact' && tile.final === 'exact' && tile.tone === 'exact'),
  'a pool answer guessed exactly must light up every dimension',
)
// answers[0] is 路不拾遗: shared prefix stays exact, an absent char is none.
const probe = engine.matchGuess('路不拾遮', engine.answers[0])
assert.equal(probe[0].char, 'exact')
assert.equal(probe[3].char, 'none')
assert.equal(engine.matchGuess('x心一意', answer), null)
assert.equal(engine.isKnownIdiom('一心一意'), true)
assert.equal(engine.isKnownIdiom('一心一'), false)
assert.equal(engine.isKnownIdiom('hello world'), false)

// Every answer must light up fully when guessed exactly, proving the answer
// pronunciation and the guess pipeline agree for the whole pool.
for (const entry of engine.answers) {
  const feedback = engine.matchGuess(entry.idiom, entry)
  assert.ok(
    feedback.every(
      (tile) =>
        tile.char === 'exact' && tile.initial === 'exact' && tile.final === 'exact' && tile.tone === 'exact',
    ),
    'answer self-match must be all exact: ' + entry.idiom,
  )
}

assert.equal(engine.maxGuesses, 8)
assert.ok(engine.answers.length >= 400, 'answer pool size')
assert.equal(engine.localDailyIndex(), engine.localDailyIndex(), 'daily index is deterministic')
const index = engine.localDailyIndex()
assert.ok(index >= 0 && index < engine.answers.length)
assert.match(engine.dailyDate(), /^\d{4}-\d{2}-\d{2}$/)
console.log(
  `Handle logic passed: pinyin splitting, four-dimension matching, ${engine.answers.length} self-consistent answers and daily determinism.`,
)
