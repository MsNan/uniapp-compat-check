# uniapp-compat-check

[English README](./README.en.md)

[![test](https://github.com/MsNan/uniapp-compat-check/actions/workflows/test.yml/badge.svg)](https://github.com/MsNan/uniapp-compat-check/actions/workflows/test.yml)
[![license](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

**给 uni-app 做跨端兼容自查**：找出那些在 H5 能跑、编到小程序或 App 就会报 `xx is not defined` / 白屏的写法。

离线、零依赖、只用确定性规则。每条规则都标明 uni-app 官方文档出处，不发明规则。附带一份可交给 Claude Code / Cursor / Codex / Trae 的 [Agent Skill](./skills/uniapp-compat-check/SKILL.md)。

同类工具怎么选：

- 隐私与安全（密钥、明文 http、manifest 权限、分包结构）→ [uniapp-sec-check](https://github.com/MsNan/uniapp-sec-check)
- 本仓库只做**跨端 API / 样式 / 生命周期导入 / data 选项 / 属性插值 / 同名文件 / Vue 指令、内置组件、全局 API 与选项兼容 / 条件编译**，不扫描密钥，也不替代 ESLint。

## 为什么需要它

uni-app 官方写得很清楚：非 H5 端的 JS 跑在独立引擎里，没有 `document`、`window`、`localStorage`、`navigator`、`XMLHttpRequest` 这些浏览器对象；也不能用 jQuery 这类依赖浏览器对象的库。[《注意》](https://uniapp.dcloud.io/matter.html) 和 [《JS 语法》](https://uniapp.dcloud.io/tutorial/syntax-js.html) 都强调这一点。

实际项目里最常见的情况是：H5 调试通过，一编微信小程序就白屏。原因往往是浏览器 API 没有用条件编译包起来，或 `#ifdef` 写成了 `MP_WEIXIN` 这种官方不认识的名字（官方规定：未定义平台名时，`#ifdef` 里的代码**不会生效**）。样式上，官方同样写明非 H5 不支持 `*` 选择器，`body` 应改为 `page`，App 端的 `url(//...)` 会按 file 协议解析。组合式 API 里还有一个常见坑：`onLoad` / `onShow` 这类应用和页面生命周期必须从 `@dcloudio/uni-app` 导入，从 `vue` 导入不会生效（H5 能跑的选项式写法不受影响）。另外官方写明：`data` 必须是返回初始数据对象的函数，写成 `data: { title: 'Hello' }` 会在页面关闭后留下上次的数据。从微信小程序迁过来时，属性里的 `id="item-{{id}}"` 也不支持，要改成 Vue 的 `v-bind`。Vue3 项目里还不能在页面或组件目录下放与 `vue` / `nvue` 同名的 `js` / `ts` 文件（小程序编译会冲突）。官方 [Vue 2](https://uniapp.dcloud.io/tutorial/vue-api.html) / [Vue 3](https://uniapp.dcloud.io/tutorial/vue3-api.html) API 兼容表还写明：`v-once` / `v-pre` 和小程序里的动态组件 `<component :is>` 不可用；`v-cloak`、`<transition>`、`<keep-alive>` 仅 H5 可用。同一张表还写明：`Vue.filter` / `Vue.directive` / 组件选项 `directives` 在小程序不可用（组件选项 `filters` 和 `{{ x | filter }}` 各端都可用）；`functional` 组件、字符串 `template` / `render` / `Vue.compile`，以及 Vue 3 的 `defineAsyncComponent` 仅 H5 可用（uni-app 用的是只包含运行时的 Vue）。同一张表还写明：自定义组件的 `model` 选项、`inheritAttrs`、`$attrs` / `$listeners`、以及 `activated` / `deactivated` 在小程序不可用（`v-model` 指令和 `this.$nextTick` 各端都可用）；全局 API `Vue.nextTick` 仅 H5 可用。同一张表还写明：`Vue.extend(` 在小程序不可用（说明：不可作为组件使用；组件选项 `extends` 各端都可用）；`delimiters` 选项和实例属性 `$el` 仅 H5 可用。同一张表还写明：`Vue.config.devtools` / `keyCodes` / `performance` 和 `comments` 选项仅 H5 可用；实例属性 `$isServer` 在小程序不可用；Vue 3 的 `resolveComponent` / `resolveDynamicComponent` / `resolveDirective` / `withDirectives` / `createRenderer` 仅 H5 可用。官方 Vue 3 API 兼容表「应用配置」还写明：`app.config.performance` 仅 H5 可用。官方 Vue 3 API 兼容表「应用 API」还写明：`app.directive`（注册或检索全局指令）在 H5 和 App 可用，微信小程序不可用。

通用的 `no-restricted-globals` 不会理解 `#ifdef H5` / renderjs / `platforms/h5`。这正是本工具要做的。

## 用法

在 uni-app 项目根目录（含 `manifest.json` 或 `src/manifest.json`）执行：

```bash
npx -y github:MsNan/uniapp-compat-check
```

指定目录或给 CI 用 JSON：

```bash
npx -y github:MsNan/uniapp-compat-check ./my-uni-app --json
npx -y github:MsNan/uniapp-compat-check ./my-uni-app --strict
npx -y github:MsNan/uniapp-compat-check --rules
```

| 选项 | 含义 |
| --- | --- |
| `--json` | 输出 JSON |
| `--strict` | 有警告也返回退出码 1（默认只有错误才是 1） |
| `--disable ID,ID` | 关闭指定规则 |
| `--include-uni-modules` | 也扫描 `uni_modules`（默认跳过） |
| `--rules` | 列出全部规则和官方链接 |
| `-h, --help` | 帮助 |

退出码：`0` 通过；`1` 有错误；`2` 参数或目录错误。

某行不想检查时，在该行或上一行加上 `compat-check-ignore`。

## 规则

| ID | 级别 | 查什么 | 出处 |
| --- | --- | --- | --- |
| WEB001 | 错误 | 在会编进非 H5 端的代码里使用 `document` / `window` / `localStorage` / `sessionStorage` / `XMLHttpRequest` / `indexedDB` / `openDatabase` / `navigator` / `WebGL*` / `location.href` 等。`#ifdef H5`、`#ifdef WEB`、嵌套后仅 H5 生效的区块、`lang="renderjs"` 的 script、以及 `platforms/h5`（或 `web`）目录视为安全。`typeof window` 这类特征检测不报。 | [注意](https://uniapp.dcloud.io/matter.html)、[JS 语法](https://uniapp.dcloud.io/tutorial/syntax-js.html)、[renderjs](https://uniapp.dcloud.io/tutorial/renderjs) |
| WEB002 | 错误（`package.json` 的 dependencies 为警告） | 引入或调用 `axios` / `jQuery`（官方点名 jQuery；axios 依赖官方列出的 XMLHttpRequest） | [注意](https://uniapp.dcloud.io/matter.html) |
| HTML001 | 错误 | 会编进任意小程序平台的 `v-html`（H5 / App-Vue 可用，小程序不可用） | [注意](https://uniapp.dcloud.io/matter.html) |
| APP001 | 错误 | 会编进 H5、小程序或快应用的 `plus.*` / `Native.js` | [注意](https://uniapp.dcloud.io/matter.html) |
| CSS001 | 错误 | 会编进非 H5 端的 `*` 通用选择器（`[attr*="value"]`、属性值里的 `*`、`:nth-child` 参数不报） | [注意](https://uniapp.dcloud.io/matter.html) |
| CSS002 | 错误 | 会编进非 H5 端的 `body` 元素选择器（应改为 `page`）。`.body` / `#body` / `tbody` 不报。`div` / `span` / `a` / `img` 官方只是建议习惯（编译器会转换），不报 | [注意](https://uniapp.dcloud.io/matter.html) |
| CSS003 | 错误 | 会编进 App 的 `url(//...)` 协议相对路径（官方：App 端 `//` 是 file 协议，应改为 `url(https://...)`）。仅 H5 或排除 App 的条件编译不报 | [注意](https://uniapp.dcloud.io/matter.html) |
| VUE001 | 错误 | 组件选项把 `data` 写成对象字面量（官方错误示例：`data: { title: 'Hello' }`）。须改为 `data() { return { title: 'Hello' } }`。`props` / `inject` 里名为 data 的字段，以及 `data()` / `data: function ()` / `data: () => ({})` 不报。非 `.vue` / `.nvue` / `.uvue` 文件里单独的 `export default { data: { ... } }`（没有 methods、生命周期等其他 Vue 选项，也不是 defineComponent / Vue.extend）不报，以免误伤配置对象 | [注意](https://uniapp.dcloud.io/matter.html) |
| VUE002 | 错误 | 模板属性里写了微信小程序式插值（官方错误示例：`id="item-{{id}}"`）。须改为 `v-bind:id="'item-' + id"` 或 `:id="'item-' + id"`。文本插值 `{{ title }}`、注释、已是 Vue 绑定的属性（`:id` / `v-bind` / `@click` / `v-if`）、`v-pre`，以及仅 H5 的条件编译不报 | [注意](https://uniapp.dcloud.io/matter.html) |
| VUE003 | 错误 | 会编进任意小程序平台的 `v-once` / `v-pre`（官方兼容表：H5 和 App 可用，小程序不可用）。仅 H5 或仅 App 的条件编译不报 | [Vue 2 API](https://uniapp.dcloud.io/tutorial/vue-api.html)、[Vue 3 API](https://uniapp.dcloud.io/tutorial/vue3-api.html) |
| VUE004 | 错误 | 会编进 App 或小程序的 `v-cloak` / `v-is`（官方兼容表：仅 H5 可用）。仅 H5 的条件编译不报 | [Vue 2 API](https://uniapp.dcloud.io/tutorial/vue-api.html)、[Vue 3 API](https://uniapp.dcloud.io/tutorial/vue3-api.html) |
| VUE005 | 错误 | 会编进任意小程序平台的动态组件 `<component>` / `<Component>`，以及属性名恰好是 `is` / `:is` / `v-bind:is` 的写法（官方兼容表：H5 和 App 可用，App 端 is 须为字符串，小程序不可用）。`<uni-transition>` 等自定义组件、`is-xxx` / `:isActive` 不报。仅 H5 或仅 App 的条件编译不报 | [Vue 2 API](https://uniapp.dcloud.io/tutorial/vue-api.html)、[Vue 3 API](https://uniapp.dcloud.io/tutorial/vue3-api.html) |
| VUE006 | 错误 | 会编进非 H5 端的 `<transition>` / `<transition-group>` / `<keep-alive>`（含 PascalCase）。官方兼容表：仅 H5 可用，App 和小程序都不可用。`<uni-transition>`、样式里的 `transition` 属性不报。Teleport 因微信/支付宝/京东小程序在文档列出的版本起可用，本工具不报 | [Vue 2 API](https://uniapp.dcloud.io/tutorial/vue-api.html)、[Vue 3 API](https://uniapp.dcloud.io/tutorial/vue3-api.html) |
| VUE007 | 错误 | 会编进任意小程序平台的 `Vue.filter(` / `Vue.directive(`，以及组件选项 `directives`（官方兼容表：H5 和 App 可用，小程序不可用）。组件选项 `filters` 和模板过滤器 `{{ x \| filter }}` 在官方表里各端都可用，不报。仅 H5 或仅 App 的条件编译不报 | [Vue 2 API](https://uniapp.dcloud.io/tutorial/vue-api.html)、[Vue 3 API](https://uniapp.dcloud.io/tutorial/vue3-api.html) |
| VUE008 | 错误 | 会编进 App 或小程序的 `functional: true` 或 `<template functional>`（官方兼容表：仅 H5 可用）。`functional: false`、方法名 `functional()` 不报。仅 H5 的条件编译不报 | [Vue 2 API](https://uniapp.dcloud.io/tutorial/vue-api.html)、[Vue 3 API](https://uniapp.dcloud.io/tutorial/vue3-api.html) |
| VUE009 | 错误 | 会编进非 H5 端的字符串 `template` 选项、组件选项 `render` / `renderError`，或 `Vue.compile(`。官方兼容表：仅 H5 可用；官方说明 uni-app 使用的 Vue 是只包含运行时的版本。单文件组件的 `<template>`、`template` 变量赋值不报。仅 H5 的条件编译不报 | [Vue 2 API](https://uniapp.dcloud.io/tutorial/vue-api.html)、[Vue 3 API](https://uniapp.dcloud.io/tutorial/vue3-api.html) |
| VUE010 | 错误 | 会编进非 H5 端的 `import { defineAsyncComponent } from 'vue'` 或 `defineAsyncComponent(`（官方 Vue 3 兼容表：仅 H5 可用）。`defineComponent` 虽然同表也标了仅 H5，但官方 Vue 3 模板普遍使用，本工具不报。仅 H5 的条件编译不报 | [Vue 3 API](https://uniapp.dcloud.io/tutorial/vue3-api.html)、[Vue 2 API](https://uniapp.dcloud.io/tutorial/vue-api.html) |
| VUE011 | 错误 | 会编进任意小程序平台的组件选项 `model: { prop, event }` 或 `inheritAttrs`（官方兼容表：H5 和 App 可用，小程序不可用）。`v-model` 指令、`data` 里名为 model 的字段不报。仅 H5 或仅 App 的条件编译不报 | [Vue 2 API](https://uniapp.dcloud.io/tutorial/vue-api.html)、[Vue 3 API](https://uniapp.dcloud.io/tutorial/vue3-api.html) |
| VUE012 | 错误 | 会编进任意小程序平台的 `this.$attrs` / `this.$listeners`，或模板里的 `$attrs` / `$listeners`（例如 `v-bind="$attrs"`）。官方兼容表：H5 和 App 可用，小程序不可用。`useAttrs()` 官方表未点名，不报。仅 H5 或仅 App 的条件编译不报 | [Vue 2 API](https://uniapp.dcloud.io/tutorial/vue-api.html)、[Vue 3 API](https://uniapp.dcloud.io/tutorial/vue3-api.html) |
| VUE013 | 错误 | 会编进任意小程序平台的组件选项 `activated` / `deactivated`，或 `onActivated` / `onDeactivated`（官方兼容表：H5 和 App 可用，小程序不可用）。`methods` 里的方法名 `activated()`、属性值 `"activated"` 不报。仅 H5 或仅 App 的条件编译不报 | [Vue 2 API](https://uniapp.dcloud.io/tutorial/vue-api.html)、[Vue 3 API](https://uniapp.dcloud.io/tutorial/vue3-api.html) |
| VUE014 | 错误 | 会编进非 H5 端的 `Vue.nextTick(`（官方 Vue 2 兼容表：仅 H5 可用）。`this.$nextTick` 和 Vue 3 的 `import { nextTick } from 'vue'` 在官方表里各端都可用，不报。仅 H5 的条件编译不报 | [Vue 2 API](https://uniapp.dcloud.io/tutorial/vue-api.html)、[Vue 3 API](https://uniapp.dcloud.io/tutorial/vue3-api.html) |
| VUE015 | 错误 | 会编进任意小程序平台的 `Vue.extend(`（官方 Vue 2 兼容表：H5 和 App 可用，小程序不可用；说明列写「不可作为组件使用」）。组件选项 `extends` 在官方表里各端都可用，不报。仅 H5 或仅 App 的条件编译不报 | [Vue 2 API](https://uniapp.dcloud.io/tutorial/vue-api.html) |
| VUE016 | 错误 | 会编进非 H5 端的组件选项 `delimiters`（官方 Vue 2 / Vue 3 兼容表：仅 H5 可用，App 和小程序都不可用）。方法名 `delimiters()` 不报。仅 H5 的条件编译不报 | [Vue 2 API](https://uniapp.dcloud.io/tutorial/vue-api.html)、[Vue 3 API](https://uniapp.dcloud.io/tutorial/vue3-api.html) |
| VUE017 | 错误 | 会编进非 H5 端的实例属性 `$el`（官方 Vue 2 / Vue 3 兼容表：`vm.$el` 仅 H5 可用，App 和小程序都不可用）。只报 `.$el` 属性访问（如 `this.$el`、`vm.$el`、`this?.$el`）和模板里的 `$el`。单独的 `$el` 变量、`$element` 不报。仅 H5 的条件编译不报 | [Vue 2 API](https://uniapp.dcloud.io/tutorial/vue-api.html)、[Vue 3 API](https://uniapp.dcloud.io/tutorial/vue3-api.html) |
| VUE018 | 错误 | 会编进非 H5 端的 `Vue.config.devtools` / `Vue.config.keyCodes` / `Vue.config.performance`（官方 Vue 2 API 兼容表：这三项仅 H5 可用，App 和小程序都不可用）。`Vue.config.productionTip` / `silent` / `errorHandler` / `warnHandler` / `optionMergeStrategies` / `ignoredElements` 各端都可用，不报。仅 H5 的条件编译不报 | [Vue 2 API](https://uniapp.dcloud.io/tutorial/vue-api.html) |
| VUE019 | 错误 | 会编进非 H5 端的组件选项 `comments: true` / `comments: false`（官方 Vue 2 API 兼容表：comments 选项仅 H5 可用，App 和小程序都不可用）。`comments` 是数组或对象（例如文章评论列表）时不报。仅 H5 的条件编译不报 | [Vue 2 API](https://uniapp.dcloud.io/tutorial/vue-api.html) |
| VUE020 | 错误 | 会编进任意小程序平台的实例属性 `$isServer`（官方 Vue 2 API 兼容表：H5 和 App 可用，小程序不可用；说明：App 端总是返回 false）。只报 `.$isServer` 属性访问（如 `this.$isServer`）和模板里的 `$isServer`。单独的 `$isServer` 变量不报。仅 H5 或仅 App 的条件编译不报 | [Vue 2 API](https://uniapp.dcloud.io/tutorial/vue-api.html) |
| VUE021 | 错误 | 会编进非 H5 端的 Vue 3 渲染辅助 API `resolveComponent` / `resolveDynamicComponent` / `resolveDirective` / `withDirectives` / `createRenderer`（官方 Vue 3 API 兼容表：仅 H5 可用，App 和微信小程序不可用）。报从 `vue` 的导入或调用。同表里的 `h` 也仅 H5，但名字太短容易误报，不报。仅 H5 的条件编译不报 | [Vue 3 API](https://uniapp.dcloud.io/tutorial/vue3-api.html) |
| VUE022 | 错误 | 会编进非 H5 端的 `new Vue({ el })` 挂载选项 `el`（官方 Vue 2 API 兼容表：`el` 选项仅 H5 可用，App 和小程序都不可用）。只报 `new Vue({ ... })`（含 `new window.Vue`）选项对象第一层的 `el`，含简写 `el` 和带引号的 `'el'`。`new Vue` 以外的 `el`（`data` 字段、普通配置对象、组件选项）、方法名 `el()`、通过变量传入的选项对象不报。同一张表里 `vm.$mount()` 也仅 H5，但官方 uni-app Vue 2 入口就是 `app.$mount()`，不报。仅 H5 的条件编译和 `platforms/h5` 不报 | [Vue 2 API](https://uniapp.dcloud.io/tutorial/vue-api.html) |
| VUE023 | 错误 | 会编进非 H5 端的 Vue 3 应用配置 `performance`（官方 Vue 3 API 兼容表「应用配置」：`performance` 仅 H5 可用，App 和小程序都不可用；说明：只在Web环境下支持）。只报 `app.config.performance`，同一文件里由 `createApp(` / `createSSRApp(` 赋值的变量（含 `import { createApp as x }` 别名）上的 `.config.performance`，`createApp(...)` / `createSSRApp(...)` 链式调用后的 `.config.performance`，以及 `app.config = { performance: ... }` 第一层的 `performance`；支持 `?.` 和 `['config']` / `['performance']` 写法。其他对象上的 `.config.performance`、其他 `app.config` 配置项（`errorHandler` / `warnHandler` / `globalProperties` 等各端都可用）不报。`Vue.config.performance` 由 VUE018 报。仅 H5 的条件编译和 `platforms/h5` 不报 | [Vue 3 API](https://uniapp.dcloud.io/tutorial/vue3-api.html) |
| VUE024 | 错误 | 会编进小程序端的 Vue 3 应用 API `directive`（官方 Vue 3 API 兼容表「应用 API」：`directive`，注册或检索全局指令，H5 和 App 可用，微信小程序不可用）。只报 `app.directive(`，同一文件里由 `createApp(` / `createSSRApp(` 赋值的变量（含 `import { createApp as x }` 别名）上的 `.directive(`，`createApp(...)` / `createSSRApp(...)` 链式调用后的 `.directive(`，以及这些写法中间夹着 `.use(...)` / `.component(...)` / `.mixin(...)` / `.provide(...)` 的链式写法；支持 `?.` 和 `['directive']` 写法。其他对象上的 `.directive(`、不带调用的 `app.directive` 不报；`Vue.directive(` 和组件选项 `directives` 由 VUE007 报，不重复。仅 H5 或仅 App 的条件编译和 `platforms/h5` 不报 | [Vue 3 API](https://uniapp.dcloud.io/tutorial/vue3-api.html) |
| FILE001 | 错误 | Vue3 项目里，与同目录 `vue` / `nvue` 同名的 `js` / `ts` 文件（官方：小程序端 vue 会编译为同名 js，会发生冲突）。只在能判定为 Vue3 的项目上报（`manifest.json` 的 `vueVersion`、`vue` 依赖主版本，或 `@dcloudio/vite-plugin-uni`）；Vue2 或无法判定时不报。官方未点名 `uvue`。`foo.d.ts` 与 `foo.vue` 不同名，不报 | [注意](https://uniapp.dcloud.io/matter.html) |
| LIFE001 | 错误 | 从 `vue` 或 `@vue/composition-api` 导入了官方应用/页面生命周期（如 `onLoad`、`onShow`、`onReady`、`onLaunch`、`onPageShow`）。须改为 `import { onLoad } from '@dcloudio/uni-app'`。选项式 `export default { onLoad() {} }`、`import { onMounted } from 'vue'`、以及从 `@dcloudio/uni-app` 的导入不报 | [Vue3 组合式 API](https://uniapp.dcloud.net.cn/tutorial/vue3-composition-api.html)、[Vue2 组合式 API](https://uniapp.dcloud.net.cn/tutorial/vue-composition-api.html)、[页面生命周期](https://uniapp.dcloud.net.cn/tutorial/page.html)、[应用生命周期](https://uniapp.dcloud.net.cn/collocation/App.html) |
| IFDEF001 | 错误 | `#ifdef` / `#ifndef` 未闭合、多余 `#endif`、缺少平台名或表达式无法解析 | [条件编译](https://uniapp.dcloud.io/tutorial/platform) |
| IFDEF002 | 警告 | 平台名不在官方 %PLATFORM% 表中（大小写、连字符必须一致，例如 `MP-WEIXIN` 不是 `mp_weixin`）。官方：此时 `#ifdef` 块不生效，`#ifndef` 块会生效。 | [条件编译](https://uniapp.dcloud.io/tutorial/platform) |

正确的修复示例：

```js
// #ifdef H5
document.title = '标题';
// #endif

// #ifdef APP-PLUS
plus.runtime.getProperty(plus.runtime.appid, () => {});
// #endif
```

```css
/* #ifdef H5 */
* { box-sizing: border-box; }
body { margin: 0; }
/* #endif */

page { background: url(https://cdn.example.com/bg.png); }
```

`#ifdef H5 || MP-WEIXIN` 仍然会编进小程序，里面的 `document` 会继续报错；需要再包一层 `#ifdef H5`，或把浏览器代码拆出去。

## 扫描范围

- 默认从 `manifest.json`（或 `src/manifest.json`）所在目录往下扫，避免把仓库里的 `server/` 一并当成小程序代码。
- 代码扩展名：`vue` / `nvue` / `uvue` / `js` / `ts` / `uts` 等；条件编译和 CSS 规则也会检查 `css` / `scss` / `less` / `stylus` / `pages.json`。Vue 单文件里的 CSS001–CSS003 只看 `<style>`（带 `src` 的外部样式走对应文件）。
- 默认跳过 `node_modules`、`unpackage`、`dist`、`uni_modules`、`.git` 以及 vite/webpack 等配置文件。
- `WEB001` / `WEB002` / `APP001` 在 Vue 单文件里只扫描 `<script>`，所以样式里的官方 CSS 变量 `var(--window-top)` / `var(--window-bottom)` 不会误报为浏览器对象。
- 条件编译按整文件连续解析。脚本里未闭合的 `#ifdef H5` 会被报 IFDEF001，同时可能让文件后部的样式被当成仅 H5 而不再报 CSS 规则。
- 单文件超过 1MB 的跳过。

## 局限（请先读）

- 不做完整 JS 解析：变量别名（`const d = document` 再使用 `d`）、拼接出来的平台名，检查不到。
- 不分析运行期的 `if (uni.getSystemInfoSync().uniPlatform === 'web')`，只认条件编译、renderjs 和 `platforms/` 目录。
- 第三方库内部的浏览器 API 只有在你的源码（或未忽略的目录）里才会被看到；`node_modules` 默认不扫。
- 未在真实上线的商业项目上跑过，规则可能有漏报或误报。欢迎开 Issue，但请先去掉密钥和业务代码。

## 开发

```bash
npm test
node bin/cli.js test/fixtures/clean-app
```

要求 Node.js >= 18。测试覆盖 Node 18 / 20 / 22。

## License

[MIT](./LICENSE) © Theo（涛哥） / MsNan
