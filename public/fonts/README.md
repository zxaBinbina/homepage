# 站点字体

本站采用 **霞鹜文楷屏幕阅读版 + Nunito + Fira Code**。中文文楷带来轻松的手写笔意，屏幕版照顾小字号清晰度；英文 Nunito 的圆润字形呼应角色贴纸、胶囊导航和亲切文案。代码块、行内代码、代码编辑区及技术信息使用 Fira Code，小说宋体设置继续使用访客设备上的宋体。

## 来源与许可

| 字体               | 固定资源                                                                      | 上游                                                                                                                              | 许可                                                                                                        |
| ------------------ | ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| LXGW WenKai Screen | `lxgw-wenkai-screen-webfont` **1.7.0**，字体版本 **v1.250.2**，常规字重 `400` | [霞鹜文楷屏幕阅读版](https://github.com/lxgw/LxgwWenKai-Screen)、[分块分发项目](https://github.com/chawyehsu/lxgw-wenkai-webfont) | [字体 SIL OFL 1.1](../licenses/lxgw-wenkai-screen.txt)、[分发项目 MIT](../licenses/lxgw-wenkai-webfont.txt) |
| Nunito             | `@fontsource-variable/nunito` **6.0.0**，可变字重 `200–1000`，正体与斜体      | [Nunito 官方项目](https://github.com/googlefonts/nunito)                                                                          | [SIL OFL 1.1](../licenses/nunito.txt)                                                                       |
| Fira Code          | `@fontsource-variable/fira-code` **6.0.0**，可变字重 `300–700`                | [Fira Code 官方项目](https://github.com/tonsky/FiraCode)                                                                          | [SIL OFL 1.1](../licenses/fira-code.txt)                                                                    |

字库保留上游字形，文件仅复制，没有修改字体内容。[manifest.json](manifest.json) 记录分发包版本与 SHA-256，以及每个本地文件的来源 URL、字节数和 SHA-256。字体采用各自的 OFL 许可，不适用本站源码的 Apache-2.0。文楷分发包的 MIT 仅适用于分发项目，字体自身仍采用 OFL。

## 加载与维护

字体声明位于 [src/fonts.css](../../src/fonts.css)，共享字体栈 `--site-font-sans / --site-font-mono` 位于 [src/style.css](../../src/style.css)。Nunito 排在文楷前，负责英文与数字；不含汉字的 Nunito 自动让中文使用文楷。文楷屏幕版仅提供常规字重，允许浏览器合成粗体以保留标题与强调层级。字体根据 `unicode-range` 仅请求实际文字涉及的分块；`index.html` 仅预加载 Nunito 拉丁基础分块，`font-display: swap` 保持文字可见，失败或缺字时回退到系统字体。所有运行时请求均为同源 `/fonts/*`。

代码编辑区关闭连字，以确保输入文字与查找高亮逐字符对齐；静态代码块保留 Fira Code 连字。代码图片导出会嵌入实际文字涉及的字体分块，离线打开 SVG 或生成 PNG / JPEG 时仍可保持字体。

更新时先核对上游许可、资源版本与字重范围，再同时替换字体文件、对应的 CSS 分块和 manifest 校验信息。不要仅替换字体文件而沿用不同版本的 `unicode-range`，也不要将分块改为整套字库预加载。更新后执行 `npm run build`，检查中英文、深浅主题、桌面与最小 `320px` 宽度、字体请求失败回退，以及代码编辑高亮与代码图片导出。
