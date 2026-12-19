# 微信与 QQ 分享元信息

`site.config.ts` 是个人主页、项目目录、网页工具、小游戏、万象导航与 RDP 子站的标题、简介、域名和分享封面的统一配置来源。默认域名为 `https://zxabinbina.cc.cd/`，沿用原页面的 title 和 description。

`vite.config.ts` 注册 `build/pageTemplates.ts` 插件，使用 EJS 渲染唯一的 `index.html` 基础模板。开发时按请求地址注入元信息，构建时根据 `src/pages.ts` 自动生成所有已注册 URL 的 HTML；页面结构由 `.vue` 模板维护。标签在开发服务器返回 HTML、生产构建生成 HTML 时注入，直接出现在页面源码中，不依赖 Vue 挂载或浏览器执行 JavaScript。`<%= … %>` 会转义属性中的特殊字符。

已包含：

- `title`、唯一的 `description`、canonical。
- `og:title`、`og:description`、`og:type`、`og:site_name`、`og:locale`、`og:url`。
- `og:image`、HTTPS 地址、类型、尺寸和替代文字。
- QQ 的 `itemprop="name"`、`itemprop="image"`，以及复用同一个 description 标签的 `itemprop="description"`。
- `robots` 索引指令与 `max-image-preview:large`，允许搜索结果使用大图预览。
- JSON-LD `WebSite` 与 `WebPage`（项目 / 工具 / 游戏目录为 `CollectionPage`），标记页面名称、描述、规范地址及所属网站；工具页、游戏页与书籍页额外携带 `SoftwareApplication`、`VideoGame` 与 `Book` 实体。

分享图片按页面分组：

| 页面范围                                 | 分享图片                                         | 格式与尺寸      |
| ---------------------------------------- | ------------------------------------------------ | --------------- |
| 个人主页、项目目录、工具、游戏与万象导航 | `public/images/share-cover.png`（品牌分享封面）  | PNG，1200 × 630 |
| RDP 官网、Wiki 与下载页                  | `public/images/rdp-access-auth.png`（软件 Logo） | PNG，512 × 394  |
| SPTL 官网                                | `public/images/sptl-share.png`（项目分享封面）   | PNG，1200 × 630 |

分享封面主图 `share-cover.png` 由 `scripts/generate-brand-assets.py` 生成：深色底上排列头像卡片、站点标语与代码符号，符合社交平台推荐的 1200 × 630 比例；重新设计品牌时重跑该脚本即可。旧的 `share-avatar.jpg` 仍保留在仓库，但不再作为分享主图。OG 图片地址、格式、尺寸和替代文字统一由 `site.config.ts` 提供，QQ 图片与 JSON-LD 同步使用相同图片，站内切换时也同步更新。原 Minecraft `share-cover.jpg` 继续用于 README 展示。

修改文案可编辑 `site.config.ts`；修改部署地址可设置 `SITE_URL` 环境变量（完整 HTTPS 地址，也支持子目录）。运行 `npm run build` 后发布完整 `dist/`，确保页面和分享图片无需登录即可访问。正式域名上的内容只有部署后才会更新。

微信和 QQ 的实际卡片呈现还取决于平台的抓取、缓存与分享入口；这些标签提供抓取信息，不等同于微信 JS-SDK 的自定义分享接口。

运行 `python3 scripts/check-sharing.py` 检查所有页面的构建输出；也可传入保存的开发服务器 HTML 文件路径。

## 搜索引擎收录

构建时 `build/pageTemplates.ts` 从 `src/pages.ts` 自动生成 `sitemap.xml`，只包含内容页面的规范地址，不包含查询参数、锚点、旧地址或错误页。地址与 canonical 一样使用 `SITE_URL`；没有可靠的内容修改时间时不生成 `lastmod`，避免每次构建都错误地标记更新。`robots.txt` 允许抓取并声明站点地图地址。部署完整 `dist/` 后，可在 Google Search Console、Bing Webmaster Tools 等站长平台验证域名并提交 `https://zxabinbina.cc.cd/sitemap.xml`。

构建同时生成 `400.html`、`401.html`、`403.html`、`404.html`、`408.html`、`429.html`、`500.html`、`502.html`、`503.html` 与 `504.html`，使用统一 Vue 错误页、对应状态的标题和描述，均带 `noindex` 且不进入站点地图。Cloudflare Workers 配置 `not_found_handling = "404-page"` 使用 `404.html` 对未知路径返回真实 404；错误文档的脚本与样式使用根路径，避免嵌套网址无法加载。已注册页面与历史地址仍由现有 HTML 产物和 301 规则承接。其余状态页需由服务器或代理配置使用，静态 HTML 本身不会设置 HTTP 状态。此状态码行为由部署平台提供，Vite 预览服务不模拟 Workers 的 404 策略。

未知 Vue 路由也显示 404，并保留访问地址；站内进入或离开错误页时同步更新 `robots`、标题、canonical 与分享标签，返回正常页面后恢复 `index, follow, max-image-preview:large`。文案和路径定义见 `src/errors/catalog.ts`，浏览器检查见 `scripts/check-errors.py`。

正文在构建期由 `scripts/prerender.mjs` 通过 Vue SSR 与内存路由渲染成静态标记，注入产物 HTML 的 `#app` 容器，爬虫无需执行 JavaScript 即可读到页面正文。浏览器端 Vue 仍按原逻辑挂载并接管全部交互与动画，站内切换行为不变；JSON-LD 随站内切换更新。`npm run build` 会在 `vite build` 之后自动执行该步骤，也可以单独运行 `npm run prerender`。个别依赖浏览器环境的组件若渲染失败，脚本会保留该页的加载壳并逐条报告，不阻塞构建。这提高了正文被抓取的机会，但不保证收录或排名。无需填写关键词堆砌标签，也不虚构评价或评分。

构建后运行 `python3 scripts/check-seo.py`，验证 sitemap 与所有 HTML canonical 一一对应、JSON-LD、robots 指令和错误页。自定义域名构建时，检查脚本使用相同的 `SITE_URL`。如果部署到子目录，需在域名根路径另外提供 `robots.txt`，搜索引擎只从根路径读取该文件。

## 项目子页

RDP Access Auth 官网和 Wiki 的标题与简介由 `site.config.ts` 的 `projectPages` 配置提供，通过 `createSiteMeta` 与主页共用生成逻辑，canonical 和 `og:url` 根据 `site.config.ts` 的基础域名生成，分别指向 `/projects/rdp-access-auth` 和 `/projects/rdp-access-auth/wiki`。官网、Wiki 与下载页使用 RDP Access Auth 软件 Logo 作为分享图片。元信息在构建时写入 HTML，不依赖 JavaScript；Wiki 正文在构建时转换为模块数据，由 Vue 组件在浏览器中渲染，与主页的客户端渲染架构保持一致。项目页面的浏览器检查使用 `scripts/check-rdp-pages.py`，所有页面的原始 HTML 分享检查均使用 `scripts/check-sharing.py`。

个人主页浏览器图标沿用 `public/favicon.svg`；RDP 官网与 Wiki 使用透明的 `public/images/rdp-access-auth.png`。图标按页面由同一 EJS 模板选择，分享封面配置独立于浏览器图标。苹果触摸图标与 PWA 图标（`apple-touch-icon.png`、`icon-192.png`、`icon-512.png` 及 `site.webmanifest`）由 `scripts/generate-brand-assets.py` 从同一造型生成，并经 `index.html` 的 `<link rel="apple-touch-icon">` 与 `<link rel="manifest">` 声明。

项目目录 `/project` 的标题、简介同样由 `site.config.ts` 提供，复用主页头像分享图片与 favicon；`/project` 可直接访问，canonical 统一为 `/project`。

站内无刷新切换时，`src/router.ts` 复用 `createSiteMeta` 更新浏览器标题、description、canonical、Open Graph、QQ 标签及 favicon。`vite.config.ts` 将同一 `SITE_URL` 注入客户端，确保运行时与 EJS 构建结果一致。分享平台直接请求各页面时仍可从 HTML 源码获取完整标签。

中英文切换沿用同一 URL 和 canonical，不生成 `/en` 页面或语言查询参数。英文选择保存在访客浏览器的 `homepage-language` 中，运行时同步更新各页面标题、简介、Open Graph 语言与图片说明、QQ 名称及 JSON-LD 语言，英文品牌名为 `zxabinbina`；Gaze 保持中文，小说书名、简介与小说实体保持原文。构建预渲染与分享平台直接抓取使用默认中文，无法读取访客的本地语言选择。范围与维护方式见 [语言说明](language.md)。

页面路径统一不带末尾斜线，canonical 与 `og:url` 直接复用 `src/pages.ts` 的路径。构建输出为根 `index.html`、`project.html`、`projects/rdp-access-auth.html`、`projects/rdp-access-auth/wiki.html`；Workers 静态资源以无 `.html` 的地址提供页面，自动生成的 `_redirects` 将旧的带斜线与 `/index.html` 地址转到规范地址。部署时保留该文件。

SPTL 子页 `/projects/SPTL` 的标题、简介和分享封面由 `site.config.ts` 提供，浏览器图标为
`public/images/sptl.png`，与官网导航、项目目录及小组件安装包使用同一张透明图标。
规范地址、HTML 元信息、站内切换与站点地图沿用公共构建逻辑；
页面及下载资源维护见 [SPTL 说明](SPTL.md)。Office 独立查看器资源不作为站内内容页面参与 SEO 检查。

## 网页工具

工具目录 `/tool` 的元信息由 `site.config.ts` 提供；Freemium 全部 41 个 `/tools/*` 页面的标题、简介和路径来自 `src/tools/catalog.ts`，完整清单见 [网页工具说明](tools.md)。`src/pages.ts` 从目录生成工具路由，构建与运行时复用这些记录，避免逐项登记时遗漏。工具沿用主页 favicon 与头像分享图片，构建生成 `tool.html` 和 `tools/*.html`，支持无刷新切换、原始 HTML 分享标签、JSON-LD、站点地图与规范地址重定向。`scripts/check-sharing.py` 通过 `scripts/list-tools.mjs` 读取目录并覆盖所有工具页面。

## 小游戏

游戏目录 `/game` 的元信息由 `site.config.ts` 提供；二十三个 `/games/*` 页面的标题和简介来自 `src/games/catalog.ts`。这些页面沿用主页 favicon 与头像分享图片，构建生成 `game.html` 和 `games/*.html`。规范地址、原始 HTML 分享标签、JSON-LD、站点地图和旧地址重定向均沿用公共构建逻辑，`scripts/check-sharing.py` 与 `scripts/check-seo.py` 覆盖这些新页面。Saltline、飞剑追影、冰面泊位与四元素塔防的 `/game-assets/*/runtime.html` 是嵌入资源，标为 `noindex`，不进入站点地图。

## 小说书架

书架 `/book` 和七个 `/books/*` 阅读页从 `src/books/library.json` 派生路由，标题、简介由 `site.config.ts` 统一生成，沿用主页头像分享图片。书架为 `CollectionPage`，阅读页为 `WebPage`；章节查询参数不进入 canonical 或站点地图。构建生成 `book.html` 与对应的 `books/*.html`，分享与 SEO 检查覆盖这些地址。封面图和 TXT 来源见 [书架维护说明](books.md)。

## 万象导航

`/myriad` 的标题和简介由 `site.config.ts` 提供，沿用主页 favicon 与头像分享图片。构建生成 `myriad.html`，canonical、Open Graph、QQ 标签、JSON-LD 与 sitemap 由公共构建逻辑统一生成，站内导航同步更新相同元信息。`scripts/check-sharing.py` 检查该页面的原始 HTML，`scripts/check-seo.py` 明确检查其规范地址和站点地图记录。
