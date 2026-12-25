/**
 * 节日窗口判定：纯函数，无 DOM 依赖，便于在脚本与测试中直接调用。
 * 所有范围来自 ./config，本文件只负责按北京时间自然日做比较。
 */
import {
  FESTIVAL_PRIORITY,
  FESTIVAL_QUERY_KEY,
  FESTIVAL_TIME_ZONE,
  NEW_YEAR_WINDOW,
  SPRING_FESTIVAL_DATES,
  SPRING_FESTIVAL_WINDOW,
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

/** 元旦：固定公历区间；结束月份更小时按跨年处理，需同时检查去年与今年的窗口。 */
export function isNewYear(day: FestivalDay): boolean {
  const { start, end } = NEW_YEAR_WINDOW
  const crossesYear = end.month < start.month
  const today = dayIndex(day)
  return [day.year - 1, day.year].some((year) => {
    const from = dayIndex({ year, ...start })
    const to = dayIndex({ year: crossesYear ? year + 1 : year, ...end })
    return today >= from && today <= to
  })
}

/** 春节：以正月初一为基准前后延伸；日期表缺失的年份不展示。 */
export function isSpringFestival(day: FestivalDay): boolean {
  const today = dayIndex(day)
  return [day.year - 1, day.year, day.year + 1].some((year) => {
    const value = SPRING_FESTIVAL_DATES[year]
    if (!value) return false
    const anchor = dayIndex({ year, ...parseMonthDay(value) })
    return (
      today >= anchor - SPRING_FESTIVAL_WINDOW.daysBefore &&
      today <= anchor + SPRING_FESTIVAL_WINDOW.daysAfter
    )
  })
}

const matchers: Record<FestivalId, (day: FestivalDay) => boolean> = {
  'new-year': isNewYear,
  'spring-festival': isSpringFestival,
}

/** 当前应展示的节日；不在任何窗口内时返回 null，页面保持常态。 */
export function resolveFestival(now: Date = new Date()): FestivalId | null {
  const day = toFestivalDay(now)
  return FESTIVAL_PRIORITY.find((id) => matchers[id](day)) ?? null
}

/** 解析调试覆盖参数；非法值视为未指定，保持自动判定。 */
export function parseFestivalOverride(search: string): FestivalId | 'off' | null {
  const value = new URLSearchParams(search).get(FESTIVAL_QUERY_KEY)
  if (value === 'off') return 'off'
  return value === 'new-year' || value === 'spring-festival' ? value : null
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
