/**
 * 节日窗口判定检查：直接执行 src/festival/schedule.ts 的真实实现，
 * 覆盖十个节日的窗口边界、跨年区间、北京时间换算、调试覆盖与缺失年份。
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
const {
  resolveFestival,
  resolveActiveFestival,
  toFestivalDay,
  isFestivalActive,
  festivalPeriod,
  festivalDayIso,
} = schedule

const configBundle = await build({
  entryPoints: ['src/festival/config.ts'],
  bundle: true,
  format: 'esm',
  write: false,
})
const config = await import(
  `data:text/javascript;base64,${Buffer.from(configBundle.outputFiles[0].text).toString('base64')}`
)
const { FESTIVAL_IDS, FESTIVAL_WINDOWS, FESTIVAL_LOOKS, FESTIVAL_TEXT } = config

const at = (iso) => new Date(iso)
const day = (iso) => toFestivalDay(at(iso))

// ── 结构：每个节日都有窗口、视觉构成与文案；日期表年份一致 ──
assert.equal(FESTIVAL_IDS.length, 10, '应包含十个节日')
for (const id of FESTIVAL_IDS) {
  assert.ok(FESTIVAL_WINDOWS[id], `${id} 缺少窗口配置`)
  assert.ok(FESTIVAL_LOOKS[id].ambient, `${id} 缺少氛围粒子类型`)
  assert.ok(FESTIVAL_LOOKS[id].egg, `${id} 缺少彩蛋类型`)
  assert.ok(FESTIVAL_TEXT[id].greeting && FESTIVAL_TEXT[id].eggLabel, `${id} 缺少文案`)
}
const yearSets = FESTIVAL_IDS.filter((id) => FESTIVAL_WINDOWS[id].kind === 'dated').map((id) =>
  Object.keys(FESTIVAL_WINDOWS[id].dates).join(','),
)
assert.ok(new Set(yearSets).size === 1, '各节日日期表的年份范围应保持一致')
assert.equal(yearSets[0], '2025,2026,2027,2028,2029,2030,2031,2032,2033,2034,2035,2036')

// ── 元旦：12 月 29 日至次年 1 月 3 日，首尾包含，跨年衔接 ──
assert.equal(resolveFestival(at('2026-12-28T12:00:00+08:00')), null, '元旦前一天不展示')
assert.equal(resolveFestival(at('2026-12-29T00:00:00+08:00')), 'new-year', '元旦窗口起点')
assert.equal(resolveFestival(at('2026-12-31T23:59:00+08:00')), 'new-year', '跨年前夕')
assert.equal(resolveFestival(at('2027-01-01T12:00:00+08:00')), 'new-year', '元旦当天')
assert.equal(resolveFestival(at('2027-01-03T23:59:00+08:00')), 'new-year', '元旦窗口终点')
assert.equal(resolveFestival(at('2027-01-04T00:00:00+08:00')), null, '元旦窗口结束后隐藏')

// ── 春节：正月初一前 7 天、后 14 天 ──
assert.equal(resolveFestival(at('2027-01-29T12:00:00+08:00')), null, '春节窗口前一天不展示')
assert.equal(resolveFestival(at('2027-01-30T00:00:00+08:00')), 'spring-festival', '春节窗口起点')
assert.equal(resolveFestival(at('2027-02-06T12:00:00+08:00')), 'spring-festival', '正月初一')
assert.equal(resolveFestival(at('2027-02-20T12:00:00+08:00')), 'spring-festival', '元宵节')
assert.equal(resolveFestival(at('2027-02-21T00:00:00+08:00')), null, '春节窗口结束后隐藏')

// ── 新增节日的窗口边界（按各自日期表与前后天数） ──
const windows = [
  // [节日, 当天, 窗口起点, 窗口终点, 起点前一天, 终点后一天]
  ['qingming', '2027-04-05', '2027-04-03', '2027-04-07', '2027-04-02', '2027-04-08'],
  ['duanwu', '2027-06-09', '2027-06-06', '2027-06-11', '2027-06-05', '2027-06-12'],
  ['qixi', '2027-08-08', '2027-08-06', '2027-08-10', '2027-08-05', '2027-08-11'],
  ['mid-autumn', '2027-09-15', '2027-09-12', '2027-09-17', '2027-09-11', '2027-09-18'],
  // 重阳取 2026 年：2027 年的窗口起点与国庆重叠，单独在下面的重叠用例里覆盖。
  ['chongyang', '2026-10-18', '2026-10-16', '2026-10-20', '2026-10-15', '2026-10-21'],
  ['dongzhi', '2026-12-22', '2026-12-20', '2026-12-24', '2026-12-19', '2026-12-25'],
]
for (const [id, anchor, from, to, beforeFrom, afterTo] of windows) {
  assert.equal(resolveFestival(at(`${anchor}T12:00:00+08:00`)), id, `${id} 当天`)
  assert.equal(resolveFestival(at(`${from}T00:00:00+08:00`)), id, `${id} 窗口起点`)
  assert.equal(resolveFestival(at(`${to}T23:59:00+08:00`)), id, `${id} 窗口终点`)
  assert.equal(resolveFestival(at(`${beforeFrom}T12:00:00+08:00`)), null, `${id} 起点前一天`)
  assert.equal(resolveFestival(at(`${afterTo}T00:00:00+08:00`)), null, `${id} 终点后一天`)
}

// ── 劳动节：4 月 29 日至 5 月 5 日，固定公历区间，与清明、端午不重叠 ──
assert.equal(FESTIVAL_WINDOWS['labor-day'].kind, 'solar', '劳动节用固定公历区间')
assert.equal(resolveFestival(at('2027-04-28T23:59:00+08:00')), null, '劳动节前一天不展示')
assert.equal(resolveFestival(at('2027-04-29T00:00:00+08:00')), 'labor-day', '劳动节窗口起点')
assert.equal(resolveFestival(at('2027-05-01T12:00:00+08:00')), 'labor-day', '劳动节当天')
assert.equal(resolveFestival(at('2027-05-05T23:59:00+08:00')), 'labor-day', '劳动节窗口终点')
assert.equal(resolveFestival(at('2027-05-06T00:00:00+08:00')), null, '劳动节窗口结束后隐藏')
assert.equal(
  resolveFestival(at('2027-04-07T12:00:00+08:00')),
  'qingming',
  '清明窗口终点不受劳动节影响',
)
assert.equal(
  resolveFestival(at('2033-05-29T12:00:00+08:00')),
  'duanwu',
  '端午窗口起点不受劳动节影响',
)

// ── 国庆节：9 月 29 日至 10 月 7 日，固定公历区间 ──
assert.equal(FESTIVAL_WINDOWS['national-day'].kind, 'solar', '国庆节用固定公历区间')
assert.equal(resolveFestival(at('2026-09-28T23:59:00+08:00')), null, '国庆节前一天不展示')
assert.equal(resolveFestival(at('2026-09-29T00:00:00+08:00')), 'national-day', '国庆节窗口起点')
assert.equal(resolveFestival(at('2026-10-01T12:00:00+08:00')), 'national-day', '国庆节当天')
assert.equal(resolveFestival(at('2026-10-07T23:59:00+08:00')), 'national-day', '国庆节窗口终点')
assert.equal(resolveFestival(at('2026-10-08T00:00:00+08:00')), null, '国庆节窗口结束后隐藏')

// ── 窗口重叠：国庆优先于中秋与重阳，被覆盖的节日窗口本身仍然有效 ──
assert.equal(resolveFestival(at('2025-10-04T12:00:00+08:00')), 'national-day', '中秋与国庆重叠')
assert.equal(resolveFestival(at('2028-10-01T12:00:00+08:00')), 'national-day', '中秋与国庆重叠')
assert.equal(resolveFestival(at('2031-10-01T12:00:00+08:00')), 'national-day', '中秋与国庆重叠')
assert.equal(resolveFestival(at('2036-10-02T12:00:00+08:00')), 'national-day', '中秋与国庆重叠')
assert.equal(
  resolveFestival(at('2027-10-06T12:00:00+08:00')),
  'national-day',
  '重阳窗口起点与国庆重叠',
)
assert.equal(resolveFestival(at('2030-10-04T12:00:00+08:00')), 'national-day', '重阳与国庆重叠')
assert.equal(resolveFestival(at('2027-10-08T12:00:00+08:00')), 'chongyang', '国庆结束后重阳接续')
assert.ok(isFestivalActive('mid-autumn', day('2025-10-04T12:00:00+08:00')), '重叠时中秋窗口仍有效')
assert.ok(isFestivalActive('chongyang', day('2027-10-06T12:00:00+08:00')), '重叠时重阳窗口仍有效')
assert.ok(
  !isFestivalActive('national-day', day('2027-10-08T12:00:00+08:00')),
  '国庆窗口结束后不再命中',
)

// ── 跨年与相邻窗口不互相干扰 ──
assert.ok(isFestivalActive('dongzhi', day('2026-12-22T12:00:00+08:00')))
assert.ok(!isFestivalActive('new-year', day('2026-12-22T12:00:00+08:00')), '冬至不触发元旦')
assert.equal(resolveFestival(at('2026-12-25T12:00:00+08:00')), null, '今天不在任何窗口内')

// ── 日期表缺失年份：宁可静默，也不展示错误的窗口 ──
assert.equal(resolveFestival(at('2040-02-10T12:00:00+08:00')), null, '超出日期表不展示')
assert.equal(resolveFestival(at('2040-09-20T12:00:00+08:00')), null, '超出日期表不展示')

// ── 时区：按北京时间自然日判定，UTC 时刻换算后可能跨日 ──
assert.deepEqual(toFestivalDay(at('2026-12-28T16:30:00Z')), { year: 2026, month: 12, day: 29 })
assert.equal(resolveFestival(at('2026-12-28T16:30:00Z')), 'new-year', 'UTC 已是北京时间次日凌晨')
assert.equal(resolveFestival(at('2026-12-28T15:30:00Z')), null, 'UTC 仍是北京时间 23:30')

// ── 调试覆盖：off 强制关闭，指定节日强制展示，非法值保持自动判定 ──
const off = at('2027-06-01T12:00:00+08:00')
assert.equal(resolveActiveFestival(off, '?festival=off'), null)
for (const id of FESTIVAL_IDS) {
  assert.equal(resolveActiveFestival(off, `?festival=${id}`), id, `${id} 调试覆盖`)
}
assert.equal(resolveActiveFestival(off, '?festival=unknown'), null, '非法值保持自动判定')
assert.equal(resolveActiveFestival(off, ''), null, '无参数时按日期判定')

// A reminder belongs to the entire holiday cycle, including both sides of midnight/year-end.
const newYearBefore = festivalPeriod('new-year', day('2026-12-29T12:00:00+08:00'))
const newYearAfter = festivalPeriod('new-year', day('2027-01-03T12:00:00+08:00'))
assert.equal(newYearBefore.key, newYearAfter.key)
assert.equal(festivalDayIso(newYearBefore.date), '2027-01-01')
assert.equal(festivalDayIso(newYearBefore.start), '2026-12-29')
assert.equal(festivalDayIso(newYearBefore.end), '2027-01-03')
assert.notEqual(newYearBefore.key, festivalPeriod('new-year', day('2027-12-29T12:00:00+08:00')).key)
assert.equal(festivalPeriod('new-year', day('2027-01-04T12:00:00+08:00')), null)
assert.equal(
  festivalPeriod('new-year', day('2026-12-26T12:00:00+08:00'), true).key,
  newYearBefore.key,
)
for (const [id, anchor, from, to] of windows) {
  const first = festivalPeriod(id, day(`${from}T00:00:00+08:00`))
  const last = festivalPeriod(id, day(`${to}T23:59:00+08:00`))
  assert.equal(first.key, last.key, `${id} must use one reminder cycle`)
  assert.equal(festivalDayIso(first.date), anchor)
  assert.equal(festivalDayIso(first.start), from)
  assert.equal(festivalDayIso(first.end), to)
}
assert.equal(
  festivalDayIso(festivalPeriod('labor-day', day('2027-04-29T12:00:00+08:00')).date),
  '2027-05-01',
)
assert.equal(
  festivalDayIso(festivalPeriod('national-day', day('2027-10-07T12:00:00+08:00')).date),
  '2027-10-01',
)
assert.equal(festivalPeriod('duanwu', day('2040-06-10T12:00:00+08:00')), null)

console.log(
  '节日窗口判定检查通过：十个节日的窗口边界、跨年衔接、重叠优先级、时区换算与调试覆盖均符合预期。',
)
