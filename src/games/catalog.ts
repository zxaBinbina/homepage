export const gameCategories = {
  puzzle: '益智解谜',
  board: '棋牌对弈',
  arcade: '休闲街机',
  action: '动作冒险',
  sports: '体育竞速',
  strategy: '策略塔防',
} as const

export type GameCategory = keyof typeof gameCategories

export const gameCatalog = {
  twenty48: {
    group: 'puzzle',
    name: '2048',
    label: 'MERGE THE NUMBERS',
    category: '数字益智',
    description: '让相同的数字相遇，一步步合成 2048。每一次移动，都是新的可能。',
  },
  minesweeper: {
    group: 'puzzle',
    name: '扫雷',
    label: 'ONE SAFE STEP',
    category: '逻辑推理',
    description: '从一个数字推理下一步，在方格之间找出所有安全的位置。',
  },
  solitaire: {
    group: 'board',
    name: '纸牌接龙',
    label: 'A LITTLE PATIENCE',
    category: '经典纸牌',
    description: '红黑交替，慢慢理顺。把一副打乱的牌，收成四叠完整的花色。',
  },
  tetris: {
    group: 'arcade',
    name: '俄罗斯方块',
    label: 'ROOM FOR ONE MORE',
    category: '方块挑战',
    description: '在极简黑白之间，旋转、堆叠、消除。用一局 30 行的小挑战，找回专注的节奏。',
  },
  sudoku: {
    group: 'puzzle',
    name: '数独经典版',
    label: 'EVERY NUMBER BELONGS',
    category: '数字推理',
    description: '从一格空白开始，让每个数字各归其位。三档难度，留给自己一点安静思考的时间。',
  },
  xiangqi: {
    group: 'board',
    name: '中国象棋',
    label: 'ACROSS THE RIVER',
    category: '棋艺策略',
    description: '楚河汉界，一步一思量。与朋友或电脑对弈，在车马炮之间练习谋划与取舍。',
  },
  gomoku: {
    group: 'board',
    name: '五子棋',
    label: 'FIVE IN A ROW',
    category: '休闲对弈',
    description: '黑白交错，把五颗棋子连成一线。和朋友或电脑开一局，简单的规则也有巧妙的变化。',
  },
  snake: {
    group: 'arcade',
    name: '贪吃蛇',
    label: 'ONE MORE BITE',
    category: '敏捷挑战',
    description: '吃一颗果子，长大一点点。在转弯之间找准节奏，留好下一步的空间。',
  },
  popstar: {
    group: 'arcade',
    name: '消灭星星经典版',
    label: 'A SKY FULL OF STARS',
    category: '经典消除',
    description: '让相邻的同色星星一起消失。多攒一颗，多一点分数，慢慢点亮下一关。',
  },
  huarongdao: {
    group: 'puzzle',
    name: '华容道',
    label: 'EVERY PIECE IN PLACE',
    category: '数字滑块',
    description: '借一格空白，让数字慢慢归位。点一下、挪一步，把打乱的顺序重新理好。',
  },
  jump: {
    group: 'arcade',
    name: '跳一跳',
    label: 'TAKE A LITTLE LEAP',
    category: '节奏挑战',
    description: '按住积攒一点力量，松开跨过方块间的空隙。找准距离，让每一跳稳稳落下。',
  },
  chess: {
    group: 'board',
    name: '国际象棋',
    label: 'THINK ONE MOVE AHEAD',
    category: '棋艺策略',
    description: '在黑白方格之间，调动每一枚棋子。与朋友或电脑开一局，从第一步布局到最后的将军。',
  },
  go: {
    group: 'board',
    name: '围棋',
    label: 'A LITTLE SPACE TO GROW',
    category: '棋艺策略',
    description: '一子落下，围出一片天地。在九路棋盘上与朋友或电脑对弈，慢慢体会连接、取舍与留白。',
  },
  doudizhu: {
    group: 'board',
    name: '欢乐斗地主',
    label: 'A FRIENDLY ROUND',
    category: '经典纸牌',
    description: '叫上朋友，或和电脑来一局斗地主。叫地主、理好手牌，在出牌与不出之间找准节奏。',
  },
  junqi: {
    group: 'board',
    name: '军旗',
    label: 'PLAN YOUR CAMPAIGN',
    category: '棋艺策略',
    description: '排兵布阵，在棋盘上寻找突破口。与朋友或电脑对弈，保护军旗并一步步赢下战局。',
  },
  billiards: {
    group: 'sports',
    name: '八球台球',
    label: 'LINE UP A LITTLE SHOT',
    category: '休闲竞技',
    description:
      '摆好白球，瞄准、蓄力，再轻轻一击。和朋友或电脑来一局，清完自己的球，最后打进黑八。',
  },
  saltline: {
    group: 'action',
    name: 'Saltline 盐线',
    label: 'THROUGH THE RAIN',
    category: '第一人称行动',
    description: '走进雨幕中的港区，切断三处中继，再登船撤离。也可以留在码头，挑战一波波机械敌人。',
  },
  'cube-composer': {
    group: 'puzzle',
    name: '方块编排',
    label: 'CUBE COMPOSER',
    category: '编程解谜',
    description: '给方块换色、叠高或分组。排好一串指令，让眼前的方块变成目标图案。',
  },
  'stolen-sword': {
    group: 'action',
    name: '飞剑追影',
    label: 'STOLEN SWORD',
    category: '动作闯关',
    description: '在竹林、水岸和山间追寻失剑。拖拽瞄准，松手朝反方向冲刺，借势跃过地形和敌人。',
  },
  'drift-dock': {
    group: 'puzzle',
    name: '冰面泊位',
    label: 'DRIFT DOCK',
    category: '滑行解谜',
    description: '冰面上的方块会一路滑到障碍前。借助染色格、石块和传送门，把方块送进同色泊位。',
  },
  elematter: {
    group: 'strategy',
    name: '四元素塔防',
    label: 'ELEMATTER',
    category: '塔防策略',
    description: '用碎片建造土、水、风、火四种塔。看准下一波的元素，摆好防线并升级关键炮塔。',
  },
  eworm: {
    group: 'arcade',
    name: '贪吃虫',
    label: 'EAT, GROW, SURVIVE',
    category: '3D 街机',
    description:
      '绕着圆形场地吃果实、攒连击，找机会冲刺和拾取道具。虫身越长，留给转弯的空间就越少。',
  },
  'monochrome-race': {
    group: 'sports',
    name: '单色赛车',
    label: 'F1 RACE MONOCHROME',
    category: '复古街机',
    description: '在单色像素赛道上左右闪避。从车流中找空隙，看看一局能超越多少辆车。',
  },
  handle: {
    group: 'puzzle',
    name: '汉兜猜成语',
    label: 'GUESS THE IDIOM',
    category: '中文猜词',
    description: '每天一个四字成语。按字、声母、韵母和声调的提示，把答案一点点凑出来。',
  },
  uno: {
    group: 'board',
    name: 'UNO 联机卡牌',
    label: 'A FRIENDLY SHOUT',
    category: '经典纸牌',
    description: '叫上朋友来一局 UNO。同色同数即可出牌，万能牌定颜色，率先出完手牌获胜。',
  },
  'fireboy-watergirl-4': {
    group: 'action',
    name: '森林冰火人4',
    label: 'THE CRYSTAL TEMPLE',
    category: '双人解谜',
    description: '和朋友共用一副键盘，穿过水晶传送门，替彼此打开机关，一起走出水晶庙。',
  },
} as const satisfies Record<
  string,
  { group: GameCategory; name: string; label: string; category: string; description: string }
>

export type GameId = keyof typeof gameCatalog
export const gameIds = Object.keys(gameCatalog) as GameId[]
export function isGameId(value: unknown): value is GameId {
  return typeof value === 'string' && Object.hasOwn(gameCatalog, value)
}
