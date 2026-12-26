import type { FestivalId } from './config'

interface FestivalNoticeContent {
  dateRule: string
  dateRuleEn: string
  description: string
  descriptionEn: string
  poem: string
  poemSource: string
  poemNote?: string
  poemNoteEn?: string
  wiki: string
}

/** Original summaries and public-domain quotations; Wikipedia links verified 2026-12-26. */
export const FESTIVAL_NOTICE_CONTENT: Record<FestivalId, FestivalNoticeContent> = {
  'new-year': {
    dateRule: '公历一月一日',
    dateRuleEn: 'January 1 in the Gregorian calendar',
    description:
      '元旦是公历新一年的第一天。辞旧迎新之际，人们互道祝福、回顾过去，也为新的生活写下期待。愿这一年，平凡的日子里也有新的惊喜。',
    descriptionEn:
      'New Year’s Day marks the beginning of the Gregorian year: a time to exchange wishes, reflect, and welcome new possibilities.',
    poem: '千门万户曈曈日，总把新桃换旧符。',
    poemSource: '宋 · 王安石《元日》',
    poemNote: '原诗写农历岁首，这里借辞旧迎新的意象迎接公历新年。',
    poemNoteEn:
      'The poem describes the lunar new year; its imagery of renewal also welcomes the Gregorian year.',
    wiki: '元旦',
  },
  'spring-festival': {
    dateRule: '农历正月初一',
    dateRuleEn: 'First day of the first lunar month',
    description:
      '春节是中国传统的新年，象征一年的新起点。年夜饭、贴春联、拜年与家人团聚，承载着辞旧迎新和对平安幸福的祝愿。',
    descriptionEn:
      'The Spring Festival begins the traditional Chinese year. Family reunions, New Year’s Eve dinners, couplets, and greetings celebrate renewal and good fortune.',
    poem: '爆竹声中一岁除，春风送暖入屠苏。',
    poemSource: '宋 · 王安石《元日》',
    wiki: '春节',
  },
  qingming: {
    dateRule: '清明节气，通常在公历四月四日至六日之间',
    dateRuleEn: 'The Qingming solar term, usually April 4–6',
    description:
      '清明兼有节气与传统节日的意义。人们祭扫、追思先人，也在草木萌发的春日踏青。慎终追远，珍惜眼前的人与生活。',
    descriptionEn:
      'Qingming is both a solar term and a traditional festival. Visiting ancestral graves and spring outings bring remembrance together with the renewal of nature.',
    poem: '清明时节雨纷纷，路上行人欲断魂。',
    poemSource: '唐 · 杜牧《清明》',
    wiki: '清明节',
  },
  'labor-day': {
    dateRule: '公历五月一日',
    dateRuleEn: 'May 1 in the Gregorian calendar',
    description:
      '国际劳动节源于争取劳动者权益的运动，是向劳动与劳动者致敬的日子。从田间到城市，每一份认真付出，都让日常生活变得更好。',
    descriptionEn:
      'International Workers’ Day grew from movements for workers’ rights. It honors the people whose everyday work sustains our communities.',
    poem: '谁知盘中餐，粒粒皆辛苦。',
    poemSource: '唐 · 李绅《悯农》',
    poemNote: '借古诗致敬劳动，不将现代劳动节视为古代节日。',
    poemNoteEn:
      'This classical verse honors labor; the modern holiday did not exist in ancient China.',
    wiki: '国际劳动节',
  },
  duanwu: {
    dateRule: '农历五月初五',
    dateRuleEn: 'Fifth day of the fifth lunar month',
    description:
      '端午是中国传统节日，常见习俗有赛龙舟、吃粽子、挂艾草与佩香囊。各地传说和习俗有所不同，寄托着祈福、避疫与守望安康的心愿。',
    descriptionEn:
      'Dragon boat races, zongzi, mugwort, and fragrant sachets mark this traditional festival. Its varied customs express wishes for protection and good health.',
    poem: '轻汗微微透碧纨，明朝端午浴芳兰。',
    poemSource: '宋 · 苏轼《浣溪沙·端午》',
    wiki: '端午节',
  },
  qixi: {
    dateRule: '农历七月初七',
    dateRuleEn: 'Seventh day of the seventh lunar month',
    description:
      '七夕又称乞巧节，与牛郎织女的传说相连。古时人们向织女祈求巧艺，如今也常借这个日子表达思念、珍惜相遇。',
    descriptionEn:
      'Qixi is linked to the legend of the Cowherd and Weaver Girl. Traditionally a festival of skill and craftsmanship, it also celebrates affection and meaningful encounters.',
    poem: '金风玉露一相逢，便胜却人间无数。',
    poemSource: '宋 · 秦观《鹊桥仙》',
    wiki: '七夕',
  },
  'mid-autumn': {
    dateRule: '农历八月十五',
    dateRuleEn: 'Fifteenth day of the eighth lunar month',
    description:
      '中秋以圆月寄托团圆与思念。赏月、吃月饼、与亲友相聚，是许多家庭共同的记忆；即使相隔千里，也能共享同一轮月光。',
    descriptionEn:
      'The Mid-Autumn Festival celebrates reunion under the full moon. Mooncakes, moon-gazing, and gatherings connect loved ones, even across great distances.',
    poem: '但愿人长久，千里共婵娟。',
    poemSource: '宋 · 苏轼《水调歌头》',
    wiki: '中秋节',
  },
  'national-day': {
    dateRule: '公历十月一日',
    dateRuleEn: 'October 1 in the Gregorian calendar',
    description:
      '中华人民共和国国庆节纪念一九四九年十月一日中华人民共和国成立。这也是许多人休息、出行与家人团聚的时节，愿山河锦绣，日子安宁。',
    descriptionEn:
      'China’s National Day commemorates the founding of the People’s Republic of China on October 1, 1949. It is also a season for rest, travel, and family gatherings.',
    poem: '会当凌绝顶，一览众山小。',
    poemSource: '唐 · 杜甫《望岳》',
    poemNote: '借登高望远的诗意寄愿，原诗并非描写现代国庆节。',
    poemNoteEn:
      'The verse lends its imagery of a distant view; it does not describe the modern holiday.',
    wiki: '中华人民共和国国庆节',
  },
  chongyang: {
    dateRule: '农历九月初九',
    dateRuleEn: 'Ninth day of the ninth lunar month',
    description:
      '重阳有登高、赏菊、佩茱萸等传统，也是敬老、关爱长辈的日子。秋意渐深，不妨问候家人，或陪他们走一段路、聊一会儿天。',
    descriptionEn:
      'The Double Ninth Festival brings hill-climbing, chrysanthemums, and care for older people. It offers a gentle occasion to spend time with family and elders.',
    poem: '遥知兄弟登高处，遍插茱萸少一人。',
    poemSource: '唐 · 王维《九月九日忆山东兄弟》',
    wiki: '重阳节',
  },
  dongzhi: {
    dateRule: '冬至节气，通常在公历十二月二十一日至二十三日之间',
    dateRuleEn: 'The winter solstice, usually December 21–23',
    description:
      '冬至是二十四节气之一，北半球迎来一年中白昼最短的时节。饺子、汤圆等地方食俗寄托着团聚与添岁的心愿，此后白昼渐长，春意也在慢慢走近。',
    descriptionEn:
      'Dongzhi marks the winter solstice and the Northern Hemisphere’s shortest day. Regional foods such as dumplings and tangyuan celebrate togetherness as daylight begins to return.',
    poem: '天时人事日相催，冬至阳生春又来。',
    poemSource: '唐 · 杜甫《小至》',
    wiki: '冬至',
  },
}

export const festivalWikiUrl = (id: FestivalId) =>
  `https://zh.wikipedia.org/zh-cn/${encodeURIComponent(FESTIVAL_NOTICE_CONTENT[id].wiki)}`
