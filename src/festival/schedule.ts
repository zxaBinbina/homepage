/**
 * 节日窗口判定：纯函数，无 DOM 依赖，便于在脚本与测试中直接调用。
 * 所有范围来自 ./config，本文件只负责按北京时间自然日做比较。
 */
import {
  FESTIVAL_IDS,
  FESTIVAL_PRIORITY,
  FESTIVAL_QUERY_KEY,
  FESTIVAL_TIME_ZONE,
  FESTIVAL_WINDOWS,
  type FestivalId,
} from './config'

export interface FestivalDay {
  year: number
  month: number
  day: number
}

const DAY_MS = 86_400_000
const parts = new Intl.DateTimeFormat('en-CA', {
  timeZone: FESTIVAL_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** 把任意时刻换算为站点时区的自然日。 */
export function toFestivalDay(now: Date = new Date()): FestivalDay {
  const map: Record<string, string> = {}
  for (const part of parts.formatToParts(now)) {
    if (part.type !== 'literal') map[part.type] = part.value
  }
  return { year: Number(map.year), month: Number(map.month), day: Number(map.day) }
}

/** 自然日序号，用于与配置区间做无时区偏移的比较。 */
export function dayIndex({ year, month, day }: FestivalDay): number {
  return Math.round(Date.UTC(year, month - 1, day) / DAY_MS)
}

function parseMonthDay(value: string): { month: number; day: number } {
  const [month, day] = value.split('-').map(Number)
  return { month: month ?? 1, day: day ?? 1 }
}

/** 公历自然日的统一格式，供日期标签与周期键使用。 */
export function festivalDayIso(day: FestivalDay): string {
  return `${day.year}-${String(day.month).padStart(2, '0')}-${String(day.day).padStart(2, '0')}`
}

export interface FestivalPeriod {
  id: FestivalId
  key: string
  date: FestivalDay
  start: FestivalDay
  end: FestivalDay
}

function fromDayIndex(value: number): FestivalDay {
  const date = new Date(value * DAY_MS)
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() }
}

/** Resolve the actual holiday and its complete window; preview may use the nearest cycle. */
export function festivalPeriod(
  id: FestivalId,
  day: FestivalDay,
  preview = false,
): FestivalPeriod | null {
  const window = FESTIVAL_WINDOWS[id]
  const today = dayIndex(day)
  const periods: FestivalPeriod[] = []
  for (const year of [day.year - 1, day.year, day.year + 1]) {
    let date: FestivalDay
    let start: FestivalDay
    let end: FestivalDay
    if (window.kind === 'solar') {
      const crossesYear = window.end.month < window.start.month
      start = { year, ...window.start }
      end = { year: crossesYear ? year + 1 : year, ...window.end }
      date = {
        year: crossesYear && window.date.month < window.start.month ? year + 1 : year,
        ...window.date,
      }
    } else {
      const value = window.dates[year]
      if (!value) continue
      date = { year, ...parseMonthDay(value) }
      const anchor = dayIndex(date)
      start = fromDayIndex(anchor - window.daysBefore)
      end = fromDayIndex(anchor + window.daysAfter)
    }
    periods.push({ id, key: `${id}:${festivalDayIso(date)}`, date, start, end })
  }
  const active = periods.find(
    (period) => today >= dayIndex(period.start) && today <= dayIndex(period.end),
  )
  if (active) return active
  if (!preview) return null
  return (
    periods.sort(
      (a, b) => Math.abs(dayIndex(a.date) - today) - Math.abs(dayIndex(b.date) - today),
    )[0] ?? null
  )
}

/** 指定节日在给定自然日是否处于展示窗口内。 */
export function isFestivalActive(id: FestivalId, day: FestivalDay): boolean {
  return festivalPeriod(id, day) !== null
}

/** 当前应展示的节日；不在任何窗口内时返回 null，页面保持常态。 */
export function resolveFestival(now: Date = new Date()): FestivalId | null {
  const day = toFestivalDay(now)
  return FESTIVAL_PRIORITY.find((id) => isFestivalActive(id, day)) ?? null
}

/** 解析调试覆盖参数；非法值视为未指定，保持自动判定。 */
export function parseFestivalOverride(search: string): FestivalId | 'off' | null {
  const value = new URLSearchParams(search).get(FESTIVAL_QUERY_KEY)
  if (value === 'off') return 'off'
  return FESTIVAL_IDS.includes(value as FestivalId) ? (value as FestivalId) : null
}

/** 结合调试参数得出最终结果：`off` 强制关闭，指定节日时强制展示。 */
export function resolveActiveFestival(
  now: Date = new Date(),
  search = typeof location === 'undefined' ? '' : location.search,
): FestivalId | null {
  const override = parseFestivalOverride(search)
  if (override === 'off') return null
  return override ?? resolveFestival(now)
}
