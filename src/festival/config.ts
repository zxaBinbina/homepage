/**
 * 节日效果集中配置。
 *
 * 所有日期范围、文案与效果参数只在本文件维护；装饰层、粒子与彩蛋不写死任何日期。
 * 调整展示窗口或视觉强度时只需修改本文件，无需改动组件。
 */

export type FestivalId =
  | 'new-year'
  | 'spring-festival'
  | 'qingming'
  | 'labor-day'
  | 'duanwu'
  | 'qixi'
  | 'mid-autumn'
  | 'national-day'
  | 'chongyang'
  | 'dongzhi'

/** 全部节日，按全年展示顺序排列；调试参数与文档共用。 */
export const FESTIVAL_IDS: readonly FestivalId[] = [
  'new-year',
  'spring-festival',
  'qingming',
  'labor-day',
  'duanwu',
  'qixi',
  'mid-autumn',
  'national-day',
  'chongyang',
  'dongzhi',
]

/**
 * 节日窗口按北京时间（Asia/Shanghai）的自然日计算，
 * 避免访客本地时区与站点时区不一致造成跨日错位。
 */
export const FESTIVAL_TIME_ZONE = 'Asia/Shanghai'

/* ── 逐年公历日期表（农历节日与节气） ── */

/** 春节（农历正月初一）。 */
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
  2036: '01-28',
}

/** 清明（太阳黄经 15°，公历 4 月 4 日或 5 日）。 */
export const QINGMING_DATES: Readonly<Record<number, string>> = {
  2025: '04-04',
  2026: '04-05',
  2027: '04-05',
  2028: '04-04',
  2029: '04-04',
  2030: '04-05',
  2031: '04-05',
  2032: '04-04',
  2033: '04-04',
  2034: '04-05',
  2035: '04-05',
  2036: '04-04',
}

/** 端午（农历五月初五）。 */
export const DUANWU_DATES: Readonly<Record<number, string>> = {
  2025: '05-31',
  2026: '06-19',
  2027: '06-09',
  2028: '05-28',
  2029: '06-16',
  2030: '06-05',
  2031: '06-24',
  2032: '06-12',
  2033: '06-01',
  2034: '06-20',
  2035: '06-10',
  2036: '05-30',
}

/** 七夕（农历七月初七）。 */
export const QIXI_DATES: Readonly<Record<number, string>> = {
  2025: '08-29',
  2026: '08-19',
  2027: '08-08',
  2028: '08-26',
  2029: '08-16',
  2030: '08-05',
  2031: '08-24',
  2032: '08-12',
  2033: '08-01',
  2034: '08-20',
  2035: '08-10',
  2036: '08-28',
}

/** 中秋（农历八月十五）。 */
export const MID_AUTUMN_DATES: Readonly<Record<number, string>> = {
  2025: '10-06',
  2026: '09-25',
  2027: '09-15',
  2028: '10-03',
  2029: '09-22',
  2030: '09-12',
  2031: '10-01',
  2032: '09-19',
  2033: '09-08',
  2034: '09-27',
  2035: '09-16',
  2036: '10-04',
}

/** 重阳（农历九月初九）。 */
export const CHONGYANG_DATES: Readonly<Record<number, string>> = {
  2025: '10-29',
  2026: '10-18',
  2027: '10-08',
  2028: '10-26',
  2029: '10-16',
  2030: '10-05',
  2031: '10-24',
  2032: '10-12',
  2033: '10-01',
  2034: '10-20',
  2035: '10-09',
  2036: '10-27',
}

/** 冬至（太阳黄经 270°，公历 12 月 21 日或 22 日）。 */
export const DONGZHI_DATES: Readonly<Record<number, string>> = {
  2025: '12-21',
  2026: '12-22',
  2027: '12-22',
  2028: '12-21',
  2029: '12-21',
  2030: '12-22',
  2031: '12-22',
  2032: '12-21',
  2033: '12-21',
  2034: '12-22',
  2035: '12-22',
  2036: '12-21',
}

/* ── 展示窗口 ── */

/** 固定公历区间；结束月份小于起始月份时视为跨年。 */
export interface SolarWindow {
  kind: 'solar'
  date: { month: number; day: number }
  start: { month: number; day: number }
  end: { month: number; day: number }
}

/** 逐年日期表加前后延伸天数；超出表内年份时不再展示。 */
export interface DatedWindow {
  kind: 'dated'
  dates: Readonly<Record<number, string>>
  daysBefore: number
  daysAfter: number
}

export type FestivalWindow = SolarWindow | DatedWindow

/**
 * 各节日的展示窗口，首尾均包含。
 * 元旦、劳动节与国庆节用固定公历区间，其余节日用逐年日期表，便于按年核对。
 */
export const FESTIVAL_WINDOWS: Readonly<Record<FestivalId, FestivalWindow>> = {
  'new-year': {
    kind: 'solar',
    date: { month: 1, day: 1 },
    start: { month: 12, day: 29 },
    end: { month: 1, day: 3 },
  },
  'spring-festival': {
    kind: 'dated',
    dates: SPRING_FESTIVAL_DATES,
    daysBefore: 7,
    daysAfter: 14,
  },
  qingming: { kind: 'dated', dates: QINGMING_DATES, daysBefore: 2, daysAfter: 2 },
  // 劳动节：4 月 29 日起预热两天，覆盖 5 月 1 日至 5 月 5 日的假期。
  'labor-day': {
    kind: 'solar',
    date: { month: 5, day: 1 },
    start: { month: 4, day: 29 },
    end: { month: 5, day: 5 },
  },
  duanwu: { kind: 'dated', dates: DUANWU_DATES, daysBefore: 3, daysAfter: 2 },
  qixi: { kind: 'dated', dates: QIXI_DATES, daysBefore: 2, daysAfter: 2 },
  'mid-autumn': { kind: 'dated', dates: MID_AUTUMN_DATES, daysBefore: 3, daysAfter: 2 },
  // 国庆节：9 月 29 日起预热两天，覆盖 10 月 1 日至 10 月 7 日的假期。
  'national-day': {
    kind: 'solar',
    date: { month: 10, day: 1 },
    start: { month: 9, day: 29 },
    end: { month: 10, day: 7 },
  },
  chongyang: { kind: 'dated', dates: CHONGYANG_DATES, daysBefore: 2, daysAfter: 2 },
  dongzhi: { kind: 'dated', dates: DONGZHI_DATES, daysBefore: 2, daysAfter: 2 },
}

/** 窗口同时命中时的优先级，靠前者胜出（重要节日优先）。 */
export const FESTIVAL_PRIORITY: readonly FestivalId[] = [
  'spring-festival',
  'new-year',
  'national-day',
  'labor-day',
  'mid-autumn',
  'duanwu',
  'qingming',
  'qixi',
  'chongyang',
  'dongzhi',
]

/* ── 视觉构成 ── */

/** 常驻氛围粒子类型。 */
export type AmbientKind =
  'snow' | 'petal' | 'rain' | 'leaf' | 'star' | 'osmanthus' | 'chrysanthemum' | 'gear' | 'confetti'

/** 彩蛋触发后的效果类型。 */
export type EggKind =
  | 'fireworks'
  | 'packets'
  | 'kite'
  | 'zongzi'
  | 'meteor'
  | 'lantern'
  | 'blossom'
  | 'gear'
  | 'celebration'

/** 无需操作即自动播放的效果类型；安静节日为 null。 */
export type AutoKind = 'fireworks' | 'meteor' | 'lantern' | null

/** 各节日的视觉构成：氛围粒子、自动效果与彩蛋。 */
export const FESTIVAL_LOOKS: Readonly<
  Record<FestivalId, { ambient: AmbientKind; auto: AutoKind; egg: EggKind }>
> = {
  'new-year': { ambient: 'snow', auto: 'fireworks', egg: 'fireworks' },
  'spring-festival': { ambient: 'petal', auto: 'fireworks', egg: 'packets' },
  qingming: { ambient: 'rain', auto: null, egg: 'kite' },
  'labor-day': { ambient: 'gear', auto: null, egg: 'gear' },
  duanwu: { ambient: 'leaf', auto: null, egg: 'zongzi' },
  qixi: { ambient: 'star', auto: 'meteor', egg: 'meteor' },
  'mid-autumn': { ambient: 'osmanthus', auto: 'lantern', egg: 'lantern' },
  'national-day': { ambient: 'confetti', auto: 'fireworks', egg: 'celebration' },
  chongyang: { ambient: 'chrysanthemum', auto: null, egg: 'blossom' },
  dongzhi: { ambient: 'snow', auto: 'fireworks', egg: 'fireworks' },
}

/* ── 文案 ── */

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
  qingming: {
    label: '清明',
    labelEn: 'Qingming Festival',
    greeting: '清明安康',
    greetingEn: 'Peace and remembrance at Qingming',
    eggLabel: '放飞纸鸢',
    eggLabelEn: 'Fly a kite',
  },
  'labor-day': {
    label: '劳动节',
    labelEn: 'Labor Day',
    greeting: '劳动最光荣',
    greetingEn: 'Happy Labor Day',
    eggLabel: '转动齿轮',
    eggLabelEn: 'Turn the gears',
  },
  duanwu: {
    label: '端午',
    labelEn: 'Dragon Boat Festival',
    greeting: '端午安康',
    greetingEn: 'Good health at the Dragon Boat Festival',
    eggLabel: '撒下粽子',
    eggLabelEn: 'Scatter zongzi',
  },
  qixi: {
    label: '七夕',
    labelEn: 'Qixi Festival',
    greeting: '七夕快乐',
    greetingEn: 'Happy Qixi Festival',
    eggLabel: '唤来流星',
    eggLabelEn: 'Summon a meteor shower',
  },
  'mid-autumn': {
    label: '中秋',
    labelEn: 'Mid-Autumn Festival',
    greeting: '中秋快乐',
    greetingEn: 'Happy Mid-Autumn Festival',
    eggLabel: '放飞孔明灯',
    eggLabelEn: 'Release a sky lantern',
  },
  'national-day': {
    label: '国庆节',
    labelEn: 'National Day',
    greeting: '国庆快乐',
    greetingEn: 'Happy National Day',
    eggLabel: '点亮国庆礼花',
    eggLabelEn: 'Light the National Day fireworks',
  },
  chongyang: {
    label: '重阳',
    labelEn: 'Double Ninth Festival',
    greeting: '重阳安康',
    greetingEn: 'Good health at the Double Ninth Festival',
    eggLabel: '绽放菊花',
    eggLabelEn: 'Bloom chrysanthemums',
  },
  dongzhi: {
    label: '冬至',
    labelEn: 'Dongzhi (Winter Solstice)',
    greeting: '冬至安康',
    greetingEn: 'Warm wishes at the Winter Solstice',
    eggLabel: '点亮冬日烟花',
    eggLabelEn: 'Light the winter fireworks',
  },
}

/** 调试覆盖：URL 参数 `?festival=<节日 id>|off` 可强制指定或关闭效果。 */
export const FESTIVAL_QUERY_KEY = 'festival'

/**
 * 氛围粒子与彩蛋的数量、节奏。
 * 集中配置便于按设备性能与视觉强度调整，组件不写死数值。
 */
export const FESTIVAL_EFFECTS = {
  /** 小于该宽度使用窄屏档位。 */
  narrowWidth: 760,
  /** 常驻氛围粒子数量：桌面与窄屏。 */
  ambient: { desktop: 60, narrow: 26 },
  /** 银河星尘数量（仅七夕）：桌面与窄屏。 */
  galaxy: { desktop: 220, narrow: 100 },
  /** 自动效果间隔（毫秒）的取值范围。 */
  autoInterval: [2600, 5200] as const,
  /** 烟花彩蛋连发数量。 */
  fireworkSalvo: 5,
  /** 春节红包雨数量。 */
  redPacketCount: 26,
  /** 端午粽子雨数量。 */
  zongziCount: 24,
  /** 七夕流星雨数量。 */
  meteorCount: 10,
  /** 中秋孔明灯数量（彩蛋）。 */
  lanternCount: 8,
  /** 清明纸鸢数量。 */
  kiteCount: 5,
  /** 重阳菊花绽放簇数。 */
  blossomCount: 3,
  /** 劳动节彩蛋升起的齿轮数量。 */
  gearCount: 9,
  /** 国庆礼花纸屑数量。 */
  confettiCount: 48,
  /** 彩蛋与自动效果粒子硬上限，超出时丢弃最早的粒子。 */
  particleLimit: 420,
} as const
