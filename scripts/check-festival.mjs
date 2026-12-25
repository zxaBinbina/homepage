/**
 * 节日窗口判定检查：直接执行 src/festival/schedule.ts 的真实实现，
 * 覆盖元旦跨年区间、春节前后延伸、北京时间换算、调试覆盖与缺失年份。
 *
 * 用法：node scripts/check-festival.mjs
 */
import assert from 'node:assert/strict'
import { build } from 'esbuild'

const bundle = await build({
  entryPoints: ['src/festival/schedule.ts'],
  bundle: true,
  format: 'esm',
  write: false,
})
const schedule = await import(
  `data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`
)
const { resolveFestival, resolveActiveFestival, toFestivalDay, isNewYear, isSpringFestival } =
  schedule

const at = (iso) => new Date(iso)

// ── 元旦：12 月 29 日至次年 1 月 3 日，首尾包含，跨年衔接 ──
assert.equal(resolveFestival(at('2026-12-28T12:00:00+08:00')), null, '元旦前一天不展示')
assert.equal(resolveFestival(at('2026-12-29T00:00:00+08:00')), 'new-year', '元旦窗口起点')
assert.equal(resolveFestival(at('2026-12-31T23:59:00+08:00')), 'new-year', '跨年前夕')
assert.equal(resolveFestival(at('2027-01-01T12:00:00+08:00')), 'new-year', '元旦当天')
assert.equal(resolveFestival(at('2027-01-03T23:59:00+08:00')), 'new-year', '元旦窗口终点')
assert.equal(resolveFestival(at('2027-01-04T00:00:00+08:00')), null, '元旦窗口结束后隐藏')

// ── 春节：以正月初一为基准，前 7 天、后 14 天 ──
assert.equal(resolveFestival(at('2027-01-29T12:00:00+08:00')), null, '春节窗口前一天不展示')
assert.equal(resolveFestival(at('2027-01-30T00:00:00+08:00')), 'spring-festival', '春节窗口起点')
assert.equal(resolveFestival(at('2027-02-06T12:00:00+08:00')), 'spring-festival', '正月初一')
assert.equal(resolveFestival(at('2027-02-20T12:00:00+08:00')), 'spring-festival', '元宵节')
assert.equal(resolveFestival(at('2027-02-21T00:00:00+08:00')), null, '春节窗口结束后隐藏')
assert.equal(resolveFestival(at('2026-02-17T12:00:00+08:00')), 'spring-festival', '2026 正月初一')
assert.equal(resolveFestival(at('2028-01-26T12:00:00+08:00')), 'spring-festival', '2028 正月初一')

// ── 日期表缺失年份：宁可静默，也不展示错误的春节窗口 ──
assert.equal(resolveFestival(at('2040-02-10T12:00:00+08:00')), null, '超出日期表不展示')

// ── 时区：按北京时间自然日判定，UTC 时刻换算后可能跨日 ──
assert.deepEqual(toFestivalDay(at('2026-12-28T16:30:00Z')), { year: 2026, month: 12, day: 29 })
assert.equal(resolveFestival(at('2026-12-28T16:30:00Z')), 'new-year', 'UTC 已是北京时间次日凌晨')
assert.equal(resolveFestival(at('2026-12-28T15:30:00Z')), null, 'UTC 仍是北京时间 23:30')

// ── 调试覆盖：off 强制关闭，指定节日强制展示 ──
const off = at('2027-06-01T12:00:00+08:00')
assert.equal(resolveActiveFestival(off, '?festival=off'), null)
assert.equal(resolveActiveFestival(off, '?festival=new-year'), 'new-year')
assert.equal(resolveActiveFestival(off, '?festival=spring-festival'), 'spring-festival')
assert.equal(resolveActiveFestival(off, '?festival=unknown'), null, '非法值保持自动判定')
assert.equal(resolveActiveFestival(off, ''), null, '无参数时按日期判定')

// ── 单窗口函数：两个节日互不重叠 ──
const day = { year: 2027, month: 1, day: 1 }
assert.ok(isNewYear(day) && !isSpringFestival(day))

console.log('节日窗口判定检查通过：元旦跨年区间、春节前后延伸、时区换算与调试覆盖均符合预期。')
