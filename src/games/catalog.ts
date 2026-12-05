export const gameCatalog = {
  twenty48: {
    name: '2048',
    label: 'MERGE THE NUMBERS',
    category: '数字益智',
    description: '让相同的数字相遇，一步步合成 2048。每一次移动，都是新的可能。',
  },
  minesweeper: {
    name: '扫雷',
    label: 'ONE SAFE STEP',
    category: '逻辑推理',
    description: '从一个数字推理下一步，在方格之间找出所有安全的位置。',
  },
  solitaire: {
    name: '纸牌接龙',
    label: 'A LITTLE PATIENCE',
    category: '经典纸牌',
    description: '红黑交替，慢慢理顺。把一副打乱的牌，收成四叠完整的花色。',
  },
  tetris: {
    name: '俄罗斯方块',
    label: 'ROOM FOR ONE MORE',
    category: '方块挑战',
    description: '在极简黑白之间，旋转、堆叠、消除。用一局 30 行的小挑战，找回专注的节奏。',
  },
  sudoku: {
    name: '数独经典版',
    label: 'EVERY NUMBER BELONGS',
    category: '数字推理',
    description: '从一格空白开始，让每个数字各归其位。三档难度，留给自己一点安静思考的时间。',
  },
  xiangqi: {
    name: '中国象棋',
    label: 'ACROSS THE RIVER',
    category: '棋艺策略',
    description: '楚河汉界，一步一思量。与朋友或电脑对弈，在车马炮之间练习谋划与取舍。',
  },
  gomoku: {
    name: '五子棋',
    label: 'FIVE IN A ROW',
    category: '休闲对弈',
    description: '黑白交错，把五颗棋子连成一线。和朋友或电脑开一局，简单的规则也有巧妙的变化。',
  },
  snake: {
    name: '贪吃蛇',
    label: 'ONE MORE BITE',
    category: '敏捷挑战',
    description: '吃一颗果子，长大一点点。在转弯之间找准节奏，留好下一步的空间。',
  },
  popstar: {
    name: '消灭星星经典版',
    label: 'A SKY FULL OF STARS',
    category: '经典消除',
    description: '让相邻的同色星星一起消失。多攒一颗，多一点分数，慢慢点亮下一关。',
  },
  huarongdao: {
    name: '华容道',
    label: 'EVERY PIECE IN PLACE',
    category: '数字滑块',
    description: '借一格空白，让数字慢慢归位。点一下、挪一步，把打乱的顺序重新理好。',
  },
  jump: {
    name: '跳一跳',
    label: 'TAKE A LITTLE LEAP',
    category: '节奏挑战',
    description: '按住积攒一点力量，松开跨过方块间的空隙。找准距离，让每一跳稳稳落下。',
  },
  chess: {
    name: '国际象棋',
    label: 'THINK ONE MOVE AHEAD',
    category: '棋艺策略',
    description: '在黑白方格之间，调动每一枚棋子。与朋友或电脑开一局，从第一步布局到最后的将军。',
  },
  go: {
    name: '围棋',
    label: 'A LITTLE SPACE TO GROW',
    category: '棋艺策略',
    description: '一子落下，围出一片天地。在九路棋盘上与朋友或电脑对弈，慢慢体会连接、取舍与留白。',
  },
  doudizhu: {
    name: '欢乐斗地主',
    label: 'A FRIENDLY ROUND',
    category: '经典纸牌',
    description: '叫上朋友，或和电脑来一局斗地主。叫地主、理好手牌，在出牌与不出之间找准节奏。',
  },
  junqi: {
    name: '军旗',
    label: 'PLAN YOUR CAMPAIGN',
    category: '棋艺策略',
    description: '排兵布阵，在棋盘上寻找突破口。与朋友或电脑对弈，保护军旗并一步步赢下战局。',
  },
  billiards: {
    name: '八球台球',
    label: 'LINE UP A LITTLE SHOT',
    category: '休闲竞技',
    description:
      '摆好白球，瞄准、蓄力，再轻轻一击。和朋友或电脑来一局，清完自己的球，最后打进黑八。',
  },
  saltline: {
    name: 'Saltline 盐线',
    label: 'THROUGH THE RAIN',
    category: '第一人称行动',
    description: '走进雨幕中的港区，切断三处中继，再登船撤离。也可以留在码头，挑战一波波机械敌人。',
  },
} as const

export type GameId = keyof typeof gameCatalog
export const gameIds = Object.keys(gameCatalog) as GameId[]
export function isGameId(value: unknown): value is GameId {
  return typeof value === 'string' && Object.hasOwn(gameCatalog, value)
}
