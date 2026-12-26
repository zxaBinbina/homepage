# 主站贴纸素材

素材由用户提供，芙宁娜与胡桃的原始文件位于 `/home/zxabinbina/桌面/emoji`，纳西妲的原始文件位于 `/home/zxabinbina/下载/emoji`。从透明底 PNG 等比缩小为 `384 × 384`，以质量参数 `92` 的 WebP 保存，保留角色、画面与透明底。

`src/components/SiteSticker.vue` 按使用场景与配色选择贴纸，芙芙蓝显示芙宁娜、胡桃红显示胡桃、草神绿显示纳西妲；深浅模式共用原图。仅用于主站首页、目录及错误页，不在项目子站、工具操作区、游戏棋盘或小说正文中添加。

| 本站文件                | 原始文件               |
| ----------------------- | ---------------------- |
| `furina-show.webp`      | `好戏！-462.png`       |
| `hutao-wave.webp`       | `打招呼-150.png`       |
| `furina-award.webp`     | `颁奖-822.png`         |
| `hutao-confident.webp`  | `交给我吧-70.png`      |
| `furina-smirk.webp`     | `乐-413.png`           |
| `hutao-cheer.webp`      | `六！六！六！-380.png` |
| `hutao-read.webp`       | `念诗-66.png`          |
| `furina-laugh.webp`     | `好好笑-435.png`       |
| `hutao-heart.webp`      | `爱心-151.png`         |
| `furina-surprised.webp` | `好震惊！-433.png`     |
| `hutao-surprised.webp`  | `吃惊-149.png`         |
| `furina-wait.webp`      | `好无聊-436.png`       |
| `hutao-yawn.webp`       | `打哈欠-71.png`        |
| `furina-trouble.webp`   | `好困难…-434.png`      |
| `hutao-oops.webp`       | `搞砸了-67.png`        |
| `nahida-happy.webp`     | `开心-290.png`         |
| `nahida-thumb.webp`     | `赞-292.png`           |
| `nahida-excited.webp`   | `兴奋-293.png`         |
| `nahida-thinking.webp`  | `沉思中-291.png`       |
| `nahida-wink.webp`      | `WINK-361.png`         |
| `nahida-curious.webp`   | `好奇-289.png`         |
| `nahida-break.webp`     | `午休时间-294.png`     |
| `nahida-sick.webp`      | `生病-811.png`         |
| `nahida-point.webp`     | `指指点点-362.png`     |
| `nahida-bliss.webp`     | `幸福-575.png`         |

草神绿默认按场景映射：问候 `nahida-happy`、创作 `nahida-thumb`、玩耍 `nahida-excited`、阅读 `nahida-thinking`、喜爱 `nahida-wink`、惊讶 `nahida-curious`、等待 `nahida-break`、遇到麻烦 `nahida-sick`。

主页使用 `SiteSticker` 的 `variant="home"`：首屏以 `nahida-wink` 眨眼问候，精选项目以 `nahida-point` 指向作品，联系区以 `nahida-bliss` 花冠笑脸回应邀请。仅草神绿采用这组替换；目录、错误页和另外两套配色继续使用默认映射。
