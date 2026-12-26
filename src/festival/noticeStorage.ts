import type { FestivalPeriod } from './schedule'

const seen = new Set<string>()
export const festivalNoticeStorageKey = (id: FestivalPeriod['id']) =>
  `homepage-festival-notice:${id}`

export function hasSeenFestival(period: FestivalPeriod): boolean {
  if (seen.has(period.key)) return true
  for (const name of ['localStorage', 'sessionStorage'] as const) {
    try {
      if (window[name].getItem(festivalNoticeStorageKey(period.id)) === period.key) return true
    } catch {
      // Continue with session storage or memory when persistent storage is blocked.
    }
  }
  return false
}

/** One bounded slot per holiday; the next year's cycle replaces the previous value. */
export function rememberFestival(period: FestivalPeriod): boolean {
  seen.add(period.key)
  for (const name of ['localStorage', 'sessionStorage'] as const) {
    try {
      window[name].setItem(festivalNoticeStorageKey(period.id), period.key)
      return true
    } catch {
      // Memory still prevents repetition during this visit.
    }
  }
  return false
}
