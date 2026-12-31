# GitHub 游戏来源

## 方块编排

- 原作 **Cube Composer**，David Peter，MIT。固定提交 [83e5b66](https://github.com/sharkdp/cube-composer/tree/83e5b66b05bd66b6ece56fd1b484f8cc73e136b1)。随站点提供 [MIT 原文](../../public/licenses/cube-composer.txt)。
- `cube-composer/` 保留上游的关卡模块及规则、类型文件。本站在 `src/games/cubeComposer.ts` 移植变换规则，`cubeComposerLevels.json` 收录原作 6 章 25 关，并在每章追加 5 道本站谜题，共 55 关。每个数组代表从左到右的列，每列字符串由下至上排列，字母 R、Y、O、B、C 分别代表红、黄、橙、棕、青。
- 站内版本使用 Vue 实现中文界面、顺序调整和按关卡保留指令。单次游玩每关可编排 32 条指令，中间图案每列最多 64 块。进度随页面实例保留。

## 飞剑追影

- 原作 **Stolen Sword**，Ian Chiao，MIT。固定提交 [e5aa6e0](https://github.com/chiaogu/stolen-sword/tree/e5aa6e06ce50545df80e5bdfdde4122b5e267d09) 的 `src/`，Git 树对象为 `ccd6bdbf38609da0564a634b1ecbcb2a48e80c57`。随站点提供 [MIT 原文](../../public/licenses/stolen-sword.txt)。
- 原作内嵌 Frank Force 的 [ZzFX](https://github.com/KilledByAPixel/ZzFX) 音效合成器，随站点提供 [ZzFX 的 MIT 许可](../../public/licenses/zzfx.txt)。
- `stolen-sword/src/` 为上游原始文件。构建由 `build/stolenSword.ts` 生成本地 HTML，`src/games/stolen-sword/` 负责画布尺寸、鼠标与触屏、全屏消息和暂停。原作四章保留，在第三章水岸与第四章山间之间插入本站「竹影」「回澜」两章，各 6 轮，复用水岸场景与原战斗规则，敌阵定义在 `src/games/stolen-sword/extraStages.js`；构建通过 `stages/index.js` 适配注入，原始文件不改写。画布内标题及字幕由构建期适配为中文；存档改为 iframe 内存，离开页面或重开后清除。构建时将两份许可一起放入运行文档。
- 目录封面截取自站内运行画面。前端变更构建后执行 `python3 scripts/check-github-games.py`，验证开局、指令顺序、触屏、暂停、全屏与离页清理。

## 冰面泊位

- 原作 **Drift Dock**，John Yucel，MIT。固定提交 [fdb034e](https://github.com/jyucel/drift-dock/tree/fdb034e13a24c0a7d8a457fe18f87db7c71d013e)，保留原版界面布局、六章 124 关及操作规则，追加本站第七章「晨光新港」24 关，共 148 关；界面、关卡名与提示已汉化。随站点提供 [MIT 原文](../../public/licenses/drift-dock.txt)。
- `drift-dock/` 保存随站点使用的上游 HTML、CSS 和 JavaScript。构建时用 `build/driftDockChinese.ts` 注入中文文案，并把求解器打包为沙盒内的 Blob Worker，默认关闭原作背景音乐。新增地图保存在 `src/games/arcade/driftDockLevels.json`，构建时追加到原清单，不改写归档；每张地图均用原版规则及两套求解器验证最短步数。方向键可移动，棋盘聚焦时按空格选块，Tab 可移到按钮；星级随当前 iframe 保留。

## 四元素塔防

- 原作 **Elematter**，Jack Rugile，MIT。固定提交 [b7c4c0a](https://github.com/jackrugile/elematter-js13k/tree/b7c4c0a9e06446a9afacbd605ea1efb0ae3433ae)，保留原作地图、塔、前 20 波及元素克制，在其后追加 20 波本站敌阵，共 40 波。随站点提供 [MIT 原文](../../public/licenses/elematter.txt)。
- `elematter/src/` 保存原作源码。内附的 jsfxr 含 Thomas Vian 的 SfxrParams 与 SfxrSynth，保留原声明并提供 [Apache-2.0 许可](../../public/licenses/jsfxr-apache-2.0.txt)。
- 站内版在沙盒内运行，面板、炮塔属性和升级 / 回收提示使用中文，窄屏可滚动查看地图。原作的弹出提示改为页内结算，关闭或重开会清除对局。新增波次位于 `src/games/arcade/elematterWaves.json`，构建时接在原作数据后注入；后半程包含双元素夹击与组合首领，第 40 波由四元素首领领队。 无尽模式在第 40 波后继续生成敌阵，按需预备下一波，失守后显示到达波次。

## 单色赛车

- 原作 **F1 Race Monochrome**，John Swana，MIT。固定提交 [caf7b69](https://github.com/js13kGames/404-f1-race-monochrome/tree/caf7b69f7433f46dea4f122ee1deaf86342d4fc2)，`monochrome-race/game.js` 保存固定版本。随站点提供 [MIT 原文](../../public/licenses/monochrome-race.txt)。
- 站内移植保留原作的像素车形、12 × 20 赛道与避车计分，新增触屏方向按钮及碰撞结算。最佳成绩保留至离开页面。

## 汉兜猜成语

- 原作 **汉兜 Handle**，Anthony Fu，MIT。固定提交 [2003b77](https://github.com/antfu/handle/tree/2003b777f507ed18c1c80304fd6894280c56ad58)。随站点提供 [MIT 原文](../../public/licenses/handle.txt)。
- `handle/` 保留上游完整快照。站内版在 `src/games/handle/` 用项目既有的 `pinyin-pro` 重新实现拼音拆解与四维比对（字、声母、韵母、声调），`answers.json` 由上游答案列表与多音字表在构建期合并生成，词库副本位于 `public/game-assets/handle/idioms.txt`，不再引入上游的 seedrandom 与 @hankit/tools 依赖。
- 每日一题由 Worker 的 `/api/handle/daily` 按东八区日期发放，所有访客同一天看到同一个成语；接口失败时客户端按同一算法本地兜底。每日进度保存在本机浏览器，练习模式随机出题。

构建后运行 `python3 scripts/check-arcade-games.py`，检查三款游戏的目录、开局、主要操作、全屏和窄屏布局。

本站扩展关卡的规则验证已纳入 `node scripts/check-games.mjs`；构建后执行 `python3 scripts/check-game-levels.py`，检查全部新增谜题、三星步数、战斗章节衔接、40 波塔防通关、语言、主题与窄屏。
