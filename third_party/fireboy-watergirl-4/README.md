# 森林冰火人4 · 水晶庙

`original.swf` 是站主提供的「森林冰火人4.swf」原样副本，SHA-256 为 `eac4297b4aba6816ef725abc5affa4decec5a571e44608d4d228511c014fdcf4`。游戏内标题为「火娃 & 冰娃 4 勇闯水晶庙」，保留原版中文画面和片头。目录封面取自操作指南关卡。

游戏、声音及画面版权归各自权利人所有。未核实本版本的修改及再分发许可，公开发布前需确认授权。本站代码的 Apache-2.0 和播放器的 MIT 均不覆盖游戏本体。

## 运行方式

- 原始文件的外层加载器依赖旧站远程资源，直接运行会黑屏。[构建插件](../../build/fireboy.ts) 校验归档后，从解压后的 SWF 数据区提取内嵌游戏，调整运行副本中的四个主机名及对应长度字段。主机名取自构建时的 `SITE_URL`（缺省为本站主域名）、本站备用域名、`127.0.0.1` 和 `localhost`。更换归档须重新核对结构和授权。
- [沙盒页面](../../src/games/fireboy/runtime.html) 使用 [Ruffle](https://ruffle.rs/) 0.8.0，播放器和 WASM 来自锁定的 npm 包，按 MIT 使用。许可证随站点发布在 `/game-assets/fireboy-watergirl-4/LICENSE_MIT.txt`。该目录需允许无凭据跨源读取，开发、预览和部署均已配置，供无同源权限的 iframe 使用。
- 片头会调用 Flash 加载接口，使用 Ruffle 的 internal 模式并以 CSP 限制请求来源。旧站统计、外链、成绩提交均不可用。切换网页全屏保留进度，离开后不保存。原游戏需要键盘，关卡绘制需要 WebGL 2。
- 构建后在预览服务运行 `python3 scripts/check-fireboy.py`，需要 Chrome、Playwright 和 Pillow。检查目录、按需加载、实际关卡、双角色移动、暂停、全屏、重开与离页清理。
