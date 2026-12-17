---
name: uniapp-compat-check
description: 检查 uni-app 项目里未用条件编译包裹的浏览器对象（window/document/localStorage 等）、axios/jQuery、小程序不支持的 v-html、App 专用 plus/Native.js、非 H5 的 * / body 选择器、App 端 url(//...)、从 vue 误导入的 onLoad 等 uni-app 生命周期、把 data 写成对象字面量、微信小程序式属性插值 {{}}、Vue3 与 vue/nvue 同名的 js/ts 文件、官方兼容表里小程序不支持的 v-once / v-pre / 动态组件 component / Vue.filter / Vue.directive、仅 H5 可用的 v-cloak / transition / keep-alive / functional / 字符串 template / render / defineAsyncComponent、官方兼容表里小程序不支持的 model / inheritAttrs / $attrs / $listeners / activated、仅 H5 可用的 Vue.nextTick（this.$nextTick 不报）、小程序不支持的 Vue.extend（组件选项 extends 不报）、仅 H5 可用的 delimiters / $el、Vue.config.devtools / keyCodes / performance 和 comments 选项、小程序不支持的 $isServer、仅 H5 可用的 Vue 3 resolveComponent / resolveDynamicComponent / resolveDirective / withDirectives / createRenderer、仅 H5 可用的 Vue 2 el 挂载选项（只报 new Vue({ el })）、仅 H5 可用的 Vue 3 应用配置 app.config.performance、小程序不支持的 Vue 3 应用 API app.directive，以及 #ifdef 未闭合或平台名写错。在把 H5 能跑的页面编到小程序/App 之前、出现白屏或“xx is not defined”、组合式写法里页面生命周期不执行、页面再次打开仍显示上次数据、属性绑不上、小程序编译提示同名 js 冲突，或 transition / keep-alive / 动态组件 / 过滤器 / 异步组件 / $attrs / inheritAttrs / activated / Vue.nextTick 在非 H5 或小程序端无效时使用。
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
- 非 H5 端不支持 `*` 选择器；`body` 元素选择器请改为 `page`。不要把 `[attr*="value"]`、`.body` 或 `tbody` 当成这两条规则。`div` / `span` / `a` / `img` 官方只是建议改掉（编译器会转换），不要当成错误去改一圈。
- App 端 `url(//...)` 会按 file 协议解析，应写成 `url(https://...)`。只在会编进 App 的样式里需要改；`/* #ifdef H5 */` 或排除 App 的条件编译可以保留。
- 组合式 API 里，`onLoad` / `onShow` / `onReady` / `onLaunch` / `onPageShow` 等应用和页面生命周期必须 `import { onLoad } from '@dcloudio/uni-app'`，不要从 `vue` 或 `@vue/composition-api` 导入。选项式 `export default { onLoad() {} }` 不用改。
- 组件选项 `data` 必须是返回初始数据对象的函数。不要写成 `data: { title: 'Hello' }`，否则页面关闭后数据不会销毁，再次打开会显示上次数据。请改为 `data() { return { title: 'Hello' } }`。`props` / `inject` 里名为 data 的字段不用改。
- 不要在属性里写微信小程序式插值，例如 `id="item-{{id}}"`。请改成 `v-bind:id="'item-' + id"` 或 `:id="'item-' + id"`。文本里的 `{{ title }}` 不用改。
- Vue3 项目的页面或组件目录下，不要放与 `vue` / `nvue` 同名的 `js` / `ts` 文件（小程序端会编译出同名 js，发生冲突）。改名或移出该目录。Vue2 项目这条不适用。
- 官方 Vue API 兼容表：`v-once` / `v-pre` 和小程序里的 `<component :is>` 不可用，请用条件编译排除小程序或改为静态组件；`v-cloak`、`<transition>`、`<transition-group>`、`<keep-alive>` 仅 H5 可用，会编进 App 或小程序时用 `<!-- #ifdef H5 -->` 包起来。不要把 `<uni-transition>` 或样式里的 `transition` 当成错误。
- `Vue.filter(` / `Vue.directive(` 和组件选项 `directives` 在小程序不可用，请用条件编译排除小程序。组件选项 `filters` 和 `{{ x | filter }}` 不用改。`functional: true`、字符串 `template` / `render` / `Vue.compile(`、以及 `defineAsyncComponent` 仅 H5 可用（uni-app 的 Vue 是运行时版本），请改用普通单文件组件或放进 `// #ifdef H5`。不要把 `defineComponent` 当成错误。官方兼容表还写明：组件选项 `model: { prop, event }`、`inheritAttrs`、`$attrs` / `$listeners`、以及 `activated` / `deactivated`（`onActivated` / `onDeactivated`）在小程序不可用，请用条件编译排除小程序；`v-model` 指令不用改。`Vue.nextTick(` 仅 H5 可用，请改用各端都支持的 `this.$nextTick`，或放进 `// #ifdef H5`。不要把 `this.$nextTick` 或 Vue 3 的 `import { nextTick } from 'vue'` 当成错误。官方兼容表还写明：`Vue.extend(` 在小程序不可用（说明：不可作为组件使用），请用条件编译排除小程序；组件选项 `extends` 各端都可用，不用改。`delimiters` 选项和实例属性 `$el`（`this.$el` / `vm.$el`）仅 H5 可用，请放进 `// #ifdef H5`。单独的 `$el` 变量不要当成错误。官方兼容表还写明：`Vue.config.devtools` / `Vue.config.keyCodes` / `Vue.config.performance` 和组件选项 `comments`（值为 true / false）仅 H5 可用，请放进 `// #ifdef H5`；`Vue.config.productionTip` 等其他全局配置各端都可用，不用改；`comments` 是数组或对象时不要当成错误。实例属性 `$isServer` 在小程序不可用（说明：App 端总是返回 false），请用条件编译排除小程序。Vue 3 的 `resolveComponent` / `resolveDynamicComponent` / `resolveDirective` / `withDirectives` / `createRenderer` 仅 H5 可用，请放进 `// #ifdef H5`。
- 官方 Vue 2 API 兼容表：`el` 挂载选项仅 H5 可用。`new Vue({ el: '#app' })` 会编进 App 或小程序时，去掉 `el` 或放进 `// #ifdef H5`。`new Vue` 以外的 `el` 不用改；官方 Vue 2 入口的 `app.$mount()` 不报。
- 官方 Vue 3 API 兼容表「应用配置」：`performance` 仅 H5 可用。`app.config.performance = true` 会编进 App 或小程序时，去掉该设置或放进 `// #ifdef H5`。其他对象上的 `.config.performance` 和其他 `app.config` 配置项不用改；`Vue.config.performance` 按 VUE018 处理。
- 官方 Vue 3 API 兼容表「应用 API」：`directive`（注册或检索全局指令）在 H5 和 App 可用，微信小程序不可用。`app.directive('focus', {...})` 会编进小程序时，去掉全局自定义指令或放进 `// #ifdef H5` / `#ifdef APP-PLUS`。其他对象上的 `.directive(` 不用改；`Vue.directive(` 和组件选项 `directives` 按 VUE007 处理。
- 条件编译以 `#ifdef` / `#ifndef` 加官方平台名开头、以 `#endif` 结尾。平台名大小写和连字符必须一致（`MP-WEIXIN`，不是 `mp_weixin`）。官方规定：未定义的平台名会使 `#ifdef` 块不生效、`#ifndef` 块生效。
- 某行不想检查时，在该行或上一行加 `compat-check-ignore`。

不要把密钥、证书或真实业务项目源码贴进对话；本工具离线运行、不上传代码。
