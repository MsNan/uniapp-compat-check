---
name: uniapp-compat-check
description: 检查 uni-app 项目里未用条件编译包裹的浏览器对象（window/document/localStorage 等）、axios/jQuery、小程序不支持的 v-html、App 专用 plus/Native.js，以及 #ifdef 未闭合或平台名写错。在把 H5 能跑的页面编到小程序/App 之前、出现白屏或“xx is not defined”时使用。
---

# uni-app 跨端兼容自查

在 uni-app 项目根目录（有 `manifest.json` 或 `src/manifest.json` 的目录）运行：

```bash
npx -y github:MsNan/uniapp-compat-check
```

常用选项：`--json`、`--strict`、`--disable WEB002,APP001`、`--rules`（列出规则和官方出处）、`--include-uni-modules`。

退出码：0 通过；1 有错误（`--strict` 时警告也算）；2 参数或目录错误。

## 修复原则（对照官方文档，不要发明写法）

- 非 H5 端没有 `document` / `window` / `localStorage` / `navigator` / `XMLHttpRequest` 等浏览器对象。把相关代码放进 `// #ifdef H5`（官方也可用 `WEB`）或 App 视图层的 renderjs（`<script module="..." lang="renderjs">`），逻辑层改用 `uni.*` API。
- 不要在会编进小程序或 App 逻辑层的代码里引入 jQuery、axios；网络请求用 `uni.request`。
- `v-html` 只在 H5 和 App-Vue 可用，小程序不支持。用 `<!-- #ifdef H5 -->` / `#ifdef APP-PLUS` 包起来，或改用 `text` / `rich-text`。
- `plus.*` / `Native.js` 是 App 特有 API，必须 `// #ifdef APP-PLUS`。
- 条件编译以 `#ifdef` / `#ifndef` 加官方平台名开头、以 `#endif` 结尾。平台名大小写和连字符必须一致（`MP-WEIXIN`，不是 `mp_weixin`）。官方规定：未定义的平台名会使 `#ifdef` 块不生效、`#ifndef` 块生效。
- 某行不想检查时，在该行或上一行加 `compat-check-ignore`。

不要把密钥、证书或真实业务项目源码贴进对话；本工具离线运行、不上传代码。
