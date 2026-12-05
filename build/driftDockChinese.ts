// Apply the translation to the generated runtime. The pinned upstream files stay intact.
const levelNames: Record<string, string> = {
  'first-glide': '初次滑行',
  corner: '转过弯角',
  stopper: '走错门了',
  'fresh-paint': '新漆未干',
  'two-step': '双步舞',
  crossing: '交汇',
  sunrise: '琥珀日出',
  chicane: '急转弯',
  'dye-works': '染坊',
  'violet-hour': '紫色时分',
  'mixed-signals': '交错信号',
  'palette-swap': '互换色彩',
  'heavy-stone': '沉甸甸的石块',
  quarry: '采石场',
  'standing-stones': '立石',
  millrace: '水磨渠',
  portal: '穿过传送门',
  'loop-the-loop': '环环相扣',
  'tunnel-vision': '隧道视野',
  'double-back': '原路折返',
  'night-shift': '码头夜班',
  'lantern-row': '灯笼长街',
  breakwater: '防波堤',
  'harbour-master': '最后一缕光',
  'morning-tide': '晨潮',
  'rope-walk': '制绳道',
  'gull-point': '海鸥岬',
  'low-water': '低潮',
  'lantern-post': '灯柱',
  slipway: '下水坡道',
  'net-loft': '渔网阁楼',
  'ferry-line': '渡船航线',
  'pier-pressure': '码头压力',
  'buoy-bell': '浮标铃',
  'fog-bank': '雾墙',
  mooring: '系泊',
  'quay-shuffle': '码头换位',
  'tug-of-war': '拔河',
  'cargo-swap': '货物调换',
  'crab-pots': '捕蟹笼',
  'sea-wall': '海堤',
  'high-tide': '涨潮',
  dockhand: '码头工',
  'harbour-lights': '港口灯火',
  cobblestones: '鹅卵石路',
  ballast: '压舱石',
  millstone: '磨盘',
  cairn: '石堆',
  'gravel-run': '碎石道',
  keystone: '拱顶石',
  bedrock: '基岩',
  flint: '燧石',
  'granite-steps': '花岗岩台阶',
  'pebble-path': '石子小径',
  'rock-pool': '岩间潮池',
  'slate-roof': '石板屋顶',
  monolith: '独石',
  'stepping-stones': '踏脚石',
  cornerstone: '基石',
  basalt: '玄武岩',
  whetstone: '磨刀石',
  'dry-stone-wall': '干砌石墙',
  rubble: '瓦砾',
  'stone-circle': '石阵',
  wormhole: '虫洞',
  'looking-glass': '镜中世界',
  'far-shore': '彼岸',
  'echo-chamber': '回声室',
  'round-trip': '往返一程',
  'rabbit-hole': '兔子洞',
  'side-door': '侧门',
  'mirror-lake': '镜湖',
  overpass: '高架道',
  shortcut: '抄近路',
  undertow: '回流',
  'revolving-door': '旋转门',
  'warp-lane': '跃迁航道',
  riptide: '离岸流',
  boomerang: '回旋镖',
  'back-channel': '背面航道',
  'ring-road': '环线',
  crosswind: '侧风',
  leapfrog: '跳蛙',
  'vanishing-point': '消失点',
  spectrum: '光谱',
  prism: '棱镜',
  kaleidoscope: '万花筒',
  watercolour: '水彩',
  'stained-glass': '彩绘玻璃',
  pigment: '颜料',
  'colour-wheel': '色环',
  'rainbow-pier': '彩虹码头',
  tint: '淡彩',
  'hue-shift': '色相偏移',
  swatch: '色卡',
  'dye-lot': '同批染料',
  gradient: '渐变',
  chroma: '色度',
  'palette-knife': '调色刀',
  brushstroke: '笔触',
  pastel: '粉彩',
  primary: '原色',
  mosaic: '马赛克',
  'neon-harbour': '霓虹港',
  permafrost: '多年冻土',
  glacier: '冰川',
  'black-ice': '黑冰',
  snowblind: '雪盲',
  frostbite: '冻伤',
  icebreaker: '破冰船',
  'polar-night': '极夜',
  whiteout: '白茫',
  hailstorm: '冰雹',
  avalanche: '雪崩',
  'cold-snap': '寒潮',
  rime: '雾凇',
  floe: '浮冰',
  tundra: '冻原',
  blizzard: '暴风雪',
  aurora: '极光',
  crevasse: '冰裂隙',
  'frozen-sound': '冰封海峡',
  iceberg: '冰山',
  'absolute-zero': '绝对零度',
}

const levelText = {
  '"First Light"': '"初光"',
  '"Harbour Lanes"': '"港湾航道"',
  '"Stone Quay"': '"石岸码头"',
  '"Portal Bay"': '"传送门海湾"',
  '"Prism Docks"': '"棱镜码头"',
  '"Deep Freeze"': '"极寒冰原"',
  'Learn to glide, paint, push stones and ride portals.': '学习滑行、染色、推动石块和穿越传送门。',
  'Busier docks and longer routes.': '泊位更密，路线更长。',
  'Heavy stones everywhere — make them work for you.': '石块到处都是，试着借它们挡路。',
  'Think around the edges.': '多看看棋盘的边缘。',
  'Four colours, more paint, fewer stoppers.': '四种颜色，更多染色格，更少挡板。',
  'Everything at once. The hardest docks on the ice.': '所有机关齐上阵，挑战最难的泊位。',
  'Get the red block into the red gate.': '将红色方块送入红色泊位。',
  '<b>Swipe</b> the red block to the right — or tap it, then tap an arrow.':
    '将红色方块向右<b>滑动</b>，也可以先选中它，再点方向箭头。',
  'Blocks glide until something stops them. Slide it <b>down</b> first…':
    '方块会一直滑到遇到障碍。先向<b>下</b>滑……',
  'Blocks glide until something stops them.': '方块会一路滑到障碍前。',
  '…then <b>right</b>, into the red gate.': '……再向<b>右</b>滑进红色泊位。',
  'A gate of another colour is a <b>wall</b>. Use one block to stop another — order matters!':
    '不同颜色的泊位就像一面<b>墙</b>。用一个方块挡住另一个，注意操作顺序。',
  "Gliding over a <b>paint pad</b> changes a block's colour. Slide right!":
    '经过<b>染色格</b>就会变色。试着向右滑。',
  "Gliding over a <b>paint pad</b> changes a block's colour.": '方块经过<b>染色格</b>时会变色。',
  "Now it's red. Head <b>down</b>…": '方块已经变红。先向<b>下</b>滑……',
  '…and <b>right</b> into the red gate.': '……再向<b>右</b>滑进红色泊位。',
  '<b>Stones</b> never dock — but you can push them into place as stoppers.':
    '<b>石块</b>不会进入泊位，可以把它推到合适的位置挡住方块。',
  '<b>Portals</b> carry a block to the matching portal on the far edge.':
    '<b>传送门</b>会把方块送到棋盘另一侧与之配对的出口。',
  'First, send the green block home.': '先把绿色方块送回泊位。',
  'The blue block can only go <b>left</b> — straight into the portal!':
    '蓝色方块只能向<b>左</b>滑，正好进入传送门。',
  'Now <b>down</b> into the blue gate.': '现在向<b>下</b>滑进蓝色泊位。',
}

const markupText = {
  'aria-label="Title"': 'aria-label="游戏首页"',
  'aria-label="Level select"': 'aria-label="选择关卡"',
  'aria-label="Game"': 'aria-label="游戏"',
  'aria-label="Back to title"': 'aria-label="返回首页"',
  'aria-label="Back to levels"': 'aria-label="返回关卡列表"',
  'aria-label="Puzzle board"': 'aria-label="解谜棋盘"',
  'aria-label="Toggle music"': 'aria-label="切换音乐"',
  'aria-label="Toggle sound"': 'aria-label="切换音效"',
  'aria-label="Undo (Z)"': 'aria-label="撤销（Z）"',
  'aria-label="Restart (R)"': 'aria-label="重开（R）"',
  'aria-label="Hint (H)"': 'aria-label="提示（H）"',
  'aria-label="Rules"': 'aria-label="规则"',
  'c-R">D</span>': 'c-R">●</span>',
  'c-Y">R</span>': 'c-Y">●</span>',
  'c-G">I</span>': 'c-G">●</span>',
  'c-B">F</span>': 'c-B">●</span>',
  'c-P">T</span>': 'c-P">●</span>',
  'Drift&nbsp;Dock': '冰面泊位',
  'Glide. Repaint. Dock.': '滑过冰面，驶入同色泊位。',
  '>Play<': '>开始游戏<',
  '>Levels<': '>选择关卡<',
  '>How to play<': '>玩法说明<',
  '>Reset progress<': '>重置进度<',
  '>Moves<': '>步数<',
  '>First Glide<': '>初次滑行<',
  '>Undo<': '>撤销<',
  '>Restart<': '>重开<',
  '>Hint<': '>提示<',
  '>Rules<': '>规则<',
  '>Level 1<': '>第 1 关<',
  '>Docked!<': '>全部入泊！<',
  '>Next level<': '>下一关<',
  '>Replay<': '>再玩一次<',
  '>Got it<': '>知道了<',
  '>Reset all progress?<': '>重置所有进度？<',
  '>Stars and best scores will be erased.<': '>星级和最佳成绩会被清除。<',
  '>Cancel<': '>取消<',
  '>Reset<': '>重置<',
  'Drift Dock needs JavaScript to run.': '请启用 JavaScript 后再玩冰面泊位。',
  '<b>Swipe a block</b> (or tap it, then an arrow). It glides across the ice until something stops it.':
    '<b>滑动方块</b>，也可以先点选方块，再点方向箭头。方块会一直滑到遇到障碍。',
  '<b>Dock every coloured block.</b> A block that slides into a gate of its own colour leaves the board. Other gates act like walls.':
    '<b>把所有彩色方块送入同色泊位。</b>进站的方块会从棋盘移走，异色泊位会挡住去路。',
  '<b>Paint pads</b> recolour any block that glides over them.':
    '滑过<b>染色格</b>时，方块会自动变色。',
  '<b>Stones</b> never dock — but they make great stoppers.':
    '<b>石块</b>不能入泊，可以借它们挡住方块。',
  '<b>Portals</b> carry a block to the matching portal on the opposite edge.':
    '<b>传送门</b>会把方块送到棋盘另一侧与之配对的出口。',
  'Keyboard: <kbd>Tab</kbd> select · <kbd>←↑→↓</kbd> slide · <kbd>Z</kbd> undo · <kbd>R</kbd> restart · <kbd>H</kbd> hint · <kbd>M</kbd> music':
    '键盘操作 <kbd>空格</kbd> 选块 · <kbd>←↑→↓</kbd> 滑行 · <kbd>Z</kbd> 撤销 · <kbd>R</kbd> 重开 · <kbd>H</kbd> 提示 · <kbd>M</kbd> 音乐',
}

const mainText = {
  "'Play'": "'开始游戏'",
  "'Play again'": "'再玩一次'",
  '`Continue · ${firstUnsolved() + 1}`': '`继续第 ${firstUnsolved() + 1} 关`',
  '`Level ${i + 1} locked`': '`第 ${i + 1} 关，尚未解锁`',
  "`Level ${i + 1}: ${lvl.name}${stars ? `, ${stars} stars` : ''}`":
    "`第 ${i + 1} 关，${lvl.name}${stars ? `，${stars} 星` : ''}`",
  '>NEW<': '>新机关<',
  '`Dock every coloured block in <b>${levels[state.index].par}</b> moves for ★★★`':
    '`在 <b>${levels[state.index].par}</b> 步内将全部彩色方块送入泊位，获得三星。`',
  'That block would circle the portal forever — it needs something to stop it.':
    '方块会在传送门之间无限循环，需要有东西挡住它。',
  'No way out from here — <b>undo</b> or <b>restart</b>.':
    '当前局面无解，试试<b>撤销</b>或<b>重开</b>。',
  'Oops — that block is stuck. Tap <b>Undo</b> to take the move back.':
    '方块被卡住了。点击<b>撤销</b>退回上一步。',
  'Hmm, too tangled to tell — try a restart.': '暂时算不出解法，可以试试重开。',
  "`Hint: slide the highlighted block <b>${m.dir}</b>. (${r.moves.length} move${r.moves.length > 1 ? 's' : ''} to go)`":
    '`提示：将高亮的方块向<b>${{ up: "上", right: "右", down: "下", left: "左" }[m.dir]}</b>滑动。还需 ${r.moves.length} 步。`',
  '`Level ${state.index + 1} · ${level.name}`': '`第 ${state.index + 1} 关 · ${level.name}`',
  'Harbour Master!': '港湾大师！',
  '`${CHAPTERS[level.chapter - 1].name} cleared!`':
    '`「${CHAPTERS[level.chapter - 1].name}」已通关！`',
  'Docked!': '全部入泊！',
  'Nicely done!': '顺利入泊！',
  'Smooth sailing!': '一路顺风！',
  'Perfect drift!': '满星入泊！',
  '`${s.moves} moves · par ${level.par}`': '`用了 ${s.moves} 步 · 三星步数 ${level.par}`',
  'New personal best!': '刷新本关最佳成绩！',
  'Reach par for ★★★': '达到三星步数即可获得三星。',
  'All ${levels.length} docks cleared': '${levels.length} 关全部通关',
  "'All levels'": "'关卡列表'",
  "'Next level'": "'下一关'",
  '>Muted<': '>音效关<',
  '>Sound<': '>音效<',
  "'Unmute sound'": "'开启音效'",
  "'Mute sound'": "'关闭音效'",
  '>Music off<': '>音乐关<',
  '>Music<': '>音乐<',
  "'Turn music off'": "'关闭音乐'",
  "'Turn music on'": "'开启音乐'",
}

const boardText = {
  "'Paint pad'": "'染色格'",
  "'Dock'": "'泊位'",
  "'Portal'": "'传送门'",
  "color === STONE ? 'stone' : `${colorName(color)} block`":
    "color === STONE ? '石块' : `${colorName(color)}方块`",
  '`Slide ${dir}`': '`向${{ up: "上", right: "右", down: "下", left: "左" }[dir]}滑动`',
  "R: 'red', G: 'green', B: 'blue', Y: 'yellow', P: 'purple', S: 'stone'":
    "R: '红色', G: '绿色', B: '蓝色', Y: '黄色', P: '紫色', S: '石块'",
}

function translate(source: string, messages: Record<string, string>) {
  for (const [original, chinese] of Object.entries(messages)) {
    if (!source.includes(original))
      throw new Error(`Missing Drift Dock translation target: ${original}`)
    source = source.replaceAll(original, () => chinese)
  }
  return source
}

export function localizeDriftMarkup(source: string) {
  return translate(source, markupText)
}

export function localizeDriftScript(file: string, source: string) {
  if (file === 'main.js') return translate(source, mainText)
  if (file === 'board.js') return translate(source, boardText)
  const translated = new Set<string>()
  source = source.replace(/(id: "([^"]+)",\s*name: )"[^"]+"/g, (_match, prefix, id: string) => {
    const name = levelNames[id]
    if (!name) throw new Error(`Missing Drift Dock level name: ${id}`)
    translated.add(id)
    return prefix + JSON.stringify(name)
  })
  if (translated.size !== Object.keys(levelNames).length)
    throw new Error('Drift Dock level list changed')
  return translate(source, levelText)
}
