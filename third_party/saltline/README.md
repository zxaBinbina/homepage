# Saltline 中文版来源

`saltline-cn.html` 是用户提供文件的逐字节归档，未改写原始游戏代码。版本、体积、SHA-256 与署名见 [upstream.json](upstream.json)。这份文件包含任务 / 坚守模式、难度选择、键鼠 / 触屏 / 手柄控制和 Three.js r180。

原作案例为 [Saltline](https://claude.ai/artifact/BGY1SztrAYcJQHSsnHHGmp)，属于署名 Felix Rieseberg 的 [Three Games 合集](https://claude.ai/artifact/MXxb36zKgN261ckbGhmNin)。提供文件内署名原作 Felix Rieseberg（Claude Fable 5.2）、汉化「前端嘛」。本文件尚未与原始案例逐项比对，不声称是原作未经修改的版本。

## 许可核对

2026-12-05 检查了提供文件、原始案例入口及公开镜像的来源说明，未找到可确认适用于游戏本体和汉化的明确许可证。Claude 原始案例入口在本次命令行访问中返回平台校验页面，因此不能据此声称原作没有许可证。

[Megasu 中文镜像](https://github.com/Megasu/jimao-3a-game#许可证)明确说明其自行添加的 MIT 声明不能代表原作授权；[realcodebear 镜像](https://github.com/realcodebear/saltline-fable-5.2#where-it-comes-from)也仅作为镜像署名，不提供原作许可证。不能套用这些镜像的声明。

内嵌 Three.js 的 `REVISION` 为 `180`；[上游 r180 的 LICENSE](https://github.com/mrdoob/three.js/blob/r180/LICENSE)已核对为 MIT，完整版权与许可随 [public/licenses/saltline.txt](../../public/licenses/saltline.txt)发布。游戏与翻译仍标为许可待确认；本项目的 Apache-2.0 不覆盖该归档。此声明不构成重新授权，公开发布前需要确认原作和汉化授权。

## 接入与维护

游戏目录封面 `public/images/games/saltline-cover.webp`（1280 × 720）与 `saltline-cover-small.webp`（640 × 360）由该游戏本地 WebGL 实景截图生成，保留雨港、集装箱与第一人称武器，去除 HUD 和菜单。不是 AI 生成图，也不是其他游戏素材；图像沿用游戏本体的许可待确认状态。预览服务运行时执行 `HOMEPAGE_TEST_URL=http://127.0.0.1:4175 python3 scripts/capture-saltline-cover.py` 可重新捕获与压缩；原始截图输出到忽略的 `artifacts/saltline/cover-source.png`。目录使用响应式图片与延迟加载，字标和渐变遮罩由 CSS 绘制，保持窄屏清晰。

Vue 外壳为 `src/games/SaltlineGame.vue`，本地消息桥为 `src/games/saltline/bridge.js`。`build/saltline.ts` 验证归档校验值，在开发与构建时生成 `/game-assets/saltline/runtime.html`，它是游戏运行资源，不是额外站内页面模板。页面入口仍由 Vue Router 与统一 HTML 模板生成。

运行资源移除 Google Fonts 链接，沿用游戏的系统字体回退；CSP 禁止联网与嵌套页面。iframe 使用不含 `allow-same-origin` 的沙盒，不能读取主站存储，原作设置与坚守最高分仅在当前页面保留。只在访客点击「载入游戏」后加载资源；离开页面停止渲染、释放 WebGL 并移除 iframe。原作内部结算与玩法保持原样。

验证：`node scripts/check-saltline.mjs`、`npm run build`；预览服务器运行 `python3 scripts/check-saltline-browser.py`，并执行游戏、导航、分享与 SEO 公共检查。替换归档时必须同时重新核对来源、许可、校验与功能；不要只更新校验值以绕过检查。
