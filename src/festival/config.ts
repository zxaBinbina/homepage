/**
 * 节日效果集中配置。
 *
 * 所有日期范围只在本文件维护；装饰层、粒子与彩蛋不写死任何日期。
 * 调整展示窗口时只需修改本文件，无需改动组件。
 */

export type FestivalId = 'new-year' | 'spring-festival'

/**
 * 节日窗口按北京时间（Asia/Shanghai）的自然日计算，
 * 避免访客本地时区与站点时区不一致造成跨日错位。
 */
export const FESTIVAL_TIME_ZONE = 'Asia/Shanghai'

/**
 * 元旦窗口：每年固定的公历区间，首尾均包含。
 * 结束月份小于起始月份时视为跨年（结束日落在次年）。
 */
export const NEW_YEAR_WINDOW = {
  start: { month: 12, day: 29 },
  end: { month: 1, day: 3 },
} as const

/**
 * 春节（农历正月初一）的公历日期表。
 * 超出表内年份时不再展示春节效果，需在此补充新年份。
 */
export const SPRING_FESTIVAL_DATES: Readonly<Record<number, string>> = {
  2025: '01-29',
  2026: '02-17',
  2027: '02-06',
  2028: '01-26',
  2029: '02-13',
  2030: '02-03',
  2031: '01-23',
  2032: '02-11',
  2033: '01-31',
  2034: '02-19',
  2035: '02-08',
}

/** 春节窗口：以正月初一为基准，前后各延伸若干天，首尾均包含。 */
export const SPRING_FESTIVAL_WINDOW = {
  /** 正月初一之前开始展示的天数。 */
  daysBefore: 7,
  /** 正月初一之后继续展示的天数，14 天即到元宵（正月十五）。 */
  daysAfter: 14,
} as const

/** 窗口同时命中时的优先级，靠前者胜出。 */
export const FESTIVAL_PRIORITY: readonly FestivalId[] = ['spring-festival', 'new-year']

/** 节日期间中文与英文文案，装饰与彩蛋共用。 */
export const FESTIVAL_TEXT: Readonly<
  Record<
    FestivalId,
    {
      label: string
      labelEn: string
      greeting: string
      greetingEn: string
      eggLabel: string
      eggLabelEn: string
    }
  >
> = {
  'new-year': {
    label: '元旦',
    labelEn: 'New Year',
    greeting: '新年快乐',
    greetingEn: 'Happy New Year',
    eggLabel: '点亮新年烟花',
    eggLabelEn: 'Light the New Year fireworks',
  },
  'spring-festival': {
    label: '春节',
    labelEn: 'Spring Festival',
    greeting: '新春快乐',
    greetingEn: 'Happy Spring Festival',
    eggLabel: '点亮灯笼',
    eggLabelEn: 'Light the lantern',
  },
}

/** 调试覆盖：URL 参数 `?festival=new-year|spring-festival|off` 可强制指定或关闭效果。 */
export const FESTIVAL_QUERY_KEY = 'festival'

/**
 * 氛围粒子与烟花的数量、节奏。
 * 集中配置便于按设备性能与视觉强度调整，组件不写死数值。
 */
export const FESTIVAL_EFFECTS = {
  /** 小于该宽度使用窄屏档位。 */
  narrowWidth: 760,
  /** 常驻氛围粒子数量：桌面与窄屏。 */
  ambient: { desktop: 60, narrow: 26 },
  /** 烟花自动燃放间隔（毫秒）的取值范围。 */
  fireworkInterval: [2600, 5200] as const,
  /** 彩蛋触发时连发的烟花数量。 */
  fireworkSalvo: 5,
  /** 彩蛋红包雨数量。 */
  redPacketCount: 26,
  /** 烟花与彩蛋粒子硬上限，超出时丢弃最早的粒子。 */
  particleLimit: 420,
} as const
