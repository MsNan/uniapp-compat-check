# uniapp-compat-check

[中文说明](./README.md)

[![test](https://github.com/MsNan/uniapp-compat-check/actions/workflows/test.yml/badge.svg)](https://github.com/MsNan/uniapp-compat-check/actions/workflows/test.yml)
[![license](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

A **cross-platform compatibility checker** for uni-app: find browser APIs and other H5-only code that will break when you compile to a mini program or a native App.

Offline, zero dependencies, deterministic rules only. Every rule cites official uni-app docs — this tool does not invent requirements. An [agent skill](./skills/uniapp-compat-check/SKILL.md) is included for Claude Code / Cursor / Codex / Trae.

Related: secrets, cleartext HTTP, manifest permissions and subpackage structure belong in [uniapp-sec-check](https://github.com/MsNan/uniapp-sec-check). This repository is only about **cross-platform APIs, styles, lifecycle imports, the data option, attribute interpolation, same-name files, Vue directive / built-in component / global API and option compatibility, and conditional compilation**.

## Why

Official uni-app docs state that JS on non-H5 targets runs in a dedicated engine. There is no `document`, `window`, `localStorage`, `navigator`, or `XMLHttpRequest`, and libraries such as jQuery that depend on those objects cannot be used. See [Notes](https://uniapp.dcloud.io/matter.html) and [JS syntax](https://uniapp.dcloud.io/tutorial/syntax-js.html). The same Notes page also says non-H5 targets do not support the `*` selector, the `body` type selector should be changed to `page`, and `url(//...)` is resolved as the file protocol on App. Official Composition API docs also require application and page lifecycle hooks such as `onLoad` / `onShow` to be imported from `@dcloudio/uni-app`, not from `vue` (Options API `onLoad()` is unchanged). The same Notes page also requires `data` to be a function that returns the initial object: the object literal form `data: { title: 'Hello' }` leaves stale data when the page is opened again. WeChat-style attribute interpolation such as `id="item-{{id}}"` is not supported and must be rewritten as Vue `v-bind`. Vue 3 projects also must not place a `js` / `ts` file next to a same-named `vue` / `nvue` file in a page or component directory (the mini-program compile would conflict). The official [Vue 2](https://uniapp.dcloud.io/tutorial/vue-api.html) / [Vue 3](https://uniapp.dcloud.io/tutorial/vue3-api.html) API compatibility tables also state that `v-once` / `v-pre` and dynamic `<component :is>` are unavailable on mini programs, and that `v-cloak`, `<transition>`, and `<keep-alive>` are H5-only. The same tables say `Vue.filter` / `Vue.directive` / the `directives` option are unavailable on mini programs (the `filters` option and `{{ x | filter }}` are supported on every target), and that functional components, string `template` / `render` / `Vue.compile`, and Vue 3 `defineAsyncComponent` are H5-only (uni-app ships a runtime-only Vue build). The same tables say the `model` and `inheritAttrs` options, `$attrs` / `$listeners`, and `activated` / `deactivated` are unavailable on mini programs (`v-model` and `this.$nextTick` work on every target), and that the global API `Vue.nextTick` is H5-only.

A generic `no-restricted-globals` rule does not understand `#ifdef H5`, renderjs, or the `platforms/h5` directory. That is what this checker is for.

## Usage

Run it at the uni-app project root (the directory that contains `manifest.json` or `src/manifest.json`):

```bash
npx -y github:MsNan/uniapp-compat-check
npx -y github:MsNan/uniapp-compat-check ./my-uni-app --json
npx -y github:MsNan/uniapp-compat-check --rules
```

| Option | Meaning |
| --- | --- |
| `--json` | JSON output |
| `--strict` | Exit `1` on warnings as well as errors |
| `--disable ID,ID` | Turn off specific rules |
| `--include-uni-modules` | Also scan `uni_modules` (skipped by default) |
| `--rules` | Print rules and official sources |
| `-h, --help` | Help |

Exit codes: `0` clean, `1` errors found, `2` invalid arguments or directory.

Add `compat-check-ignore` on a line (or the previous line) to skip it.

## Rules

| ID | Severity | What it checks | Source |
| --- | --- | --- | --- |
| WEB001 | error | Browser objects used in code that can compile to a non-H5 target. Safe: `#ifdef H5` / `#ifdef WEB`, nested H5-only blocks, `<script lang="renderjs">`, and files under `platforms/h5` or `platforms/web`. `typeof window` feature detection is ignored. | [Notes](https://uniapp.dcloud.io/matter.html), [JS syntax](https://uniapp.dcloud.io/tutorial/syntax-js.html), [renderjs](https://uniapp.dcloud.io/tutorial/renderjs) |
| WEB002 | error (warning for `dependencies` in `package.json`) | `axios` / `jQuery` imports or calls (jQuery is named by the official docs; axios depends on `XMLHttpRequest`, which is listed) | [Notes](https://uniapp.dcloud.io/matter.html) |
| HTML001 | error | `v-html` in code that can compile to any mini-program target (supported on H5 and App-Vue only) | [Notes](https://uniapp.dcloud.io/matter.html) |
| APP001 | error | `plus.*` / `Native.js` in code that can compile to H5, a mini program, or a quick app | [Notes](https://uniapp.dcloud.io/matter.html) |
| CSS001 | error | The `*` universal selector in styles that can compile to a non-H5 target (`[attr*="value"]`, `*` in property values, and `:nth-child` arguments are not flagged) | [Notes](https://uniapp.dcloud.io/matter.html) |
| CSS002 | error | The `body` type selector in styles that can compile to a non-H5 target (change it to `page`). `.body`, `#body`, and `tbody` are not flagged. Official docs only *suggest* replacing `div` / `span` / `a` / `img` (the compiler rewrites them), so those are not flagged | [Notes](https://uniapp.dcloud.io/matter.html) |
| CSS003 | error | Protocol-relative `url(//...)` in styles that can compile to App (official: `//` is the file protocol on App; use `url(https://...)` instead). H5-only or non-App ifdef blocks are not flagged | [Notes](https://uniapp.dcloud.io/matter.html) |
| VUE001 | error | The component `data` option is an object literal (the official incorrect example is `data: { title: 'Hello' }`). Change it to `data() { return { title: 'Hello' } }`. A field named `data` under `props` / `inject`, and function forms (`data()`, `data: function ()`, `data: () => ({})`) are not flagged. Outside `.vue` / `.nvue` / `.uvue` files, a bare `export default { data: { ... } }` with no other Vue options and not wrapped in defineComponent / Vue.extend is not flagged, to avoid config objects | [Notes](https://uniapp.dcloud.io/matter.html) |
| VUE002 | error | A template attribute uses WeChat mini-program interpolation (official incorrect example: `id="item-{{id}}"`). Change it to `v-bind:id="'item-' + id"` or `:id="'item-' + id"`. Text interpolation `{{ title }}`, comments, Vue bindings already (`:id` / `v-bind` / `@click` / `v-if`), `v-pre`, and H5-only conditional compilation are not flagged | [Notes](https://uniapp.dcloud.io/matter.html) |
| VUE003 | error | `v-once` / `v-pre` in templates that can compile to any mini-program target (official tables: supported on H5 and App, not on mini programs). H5-only or App-only ifdef blocks are not flagged | [Vue 2 API](https://uniapp.dcloud.io/tutorial/vue-api.html), [Vue 3 API](https://uniapp.dcloud.io/tutorial/vue3-api.html) |
| VUE004 | error | `v-cloak` / `v-is` in templates that can compile to App or a mini program (official tables: H5 only). H5-only ifdef blocks are not flagged | [Vue 2 API](https://uniapp.dcloud.io/tutorial/vue-api.html), [Vue 3 API](https://uniapp.dcloud.io/tutorial/vue3-api.html) |
| VUE005 | error | Dynamic `<component>` / `<Component>`, or an attribute named exactly `is` / `:is` / `v-bind:is`, in templates that can compile to a mini program (official tables: supported on H5 and App, with App requiring a string `is`; not on mini programs). Custom components such as `<uni-transition>` and props like `is-xxx` / `:isActive` are not flagged. H5-only or App-only ifdef blocks are not flagged | [Vue 2 API](https://uniapp.dcloud.io/tutorial/vue-api.html), [Vue 3 API](https://uniapp.dcloud.io/tutorial/vue3-api.html) |
| VUE006 | error | `<transition>` / `<transition-group>` / `<keep-alive>` (including PascalCase) in templates that can compile to a non-H5 target (official tables: H5 only). `<uni-transition>` and CSS `transition` properties are not flagged. Teleport is not flagged, because official Vue 3 docs say WeChat / Alipay / JD mini programs support it from a listed version | [Vue 2 API](https://uniapp.dcloud.io/tutorial/vue-api.html), [Vue 3 API](https://uniapp.dcloud.io/tutorial/vue3-api.html) |
| VUE007 | error | `Vue.filter(` / `Vue.directive(`, or the component `directives` option, in code that can compile to a mini program (official tables: supported on H5 and App, not on mini programs). The `filters` option and `{{ x \| filter }}` are supported on every target and are not flagged. H5-only or App-only ifdef blocks are not flagged | [Vue 2 API](https://uniapp.dcloud.io/tutorial/vue-api.html), [Vue 3 API](https://uniapp.dcloud.io/tutorial/vue3-api.html) |
| VUE008 | error | `functional: true` or `<template functional>` in code that can compile to App or a mini program (official tables: H5 only). `functional: false` and a method named `functional()` are not flagged. H5-only ifdef blocks are not flagged | [Vue 2 API](https://uniapp.dcloud.io/tutorial/vue-api.html), [Vue 3 API](https://uniapp.dcloud.io/tutorial/vue3-api.html) |
| VUE009 | error | A string `template` option, a `render` / `renderError` option, or `Vue.compile(` in code that can compile to a non-H5 target (official tables: H5 only; uni-app ships a runtime-only Vue build). SFC `<template>` and `template` assigned from a variable are not flagged. H5-only ifdef blocks are not flagged | [Vue 2 API](https://uniapp.dcloud.io/tutorial/vue-api.html), [Vue 3 API](https://uniapp.dcloud.io/tutorial/vue3-api.html) |
| VUE010 | error | `import { defineAsyncComponent } from 'vue'` or `defineAsyncComponent(` in code that can compile to a non-H5 target (official Vue 3 table: H5 only). `defineComponent` is also marked H5-only in that table, but official uni-app Vue 3 templates use it everywhere, so this tool does not flag it. H5-only ifdef blocks are not flagged | [Vue 3 API](https://uniapp.dcloud.io/tutorial/vue3-api.html), [Vue 2 API](https://uniapp.dcloud.io/tutorial/vue-api.html) |
| VUE011 | error | The `model: { prop, event }` option or `inheritAttrs` in code that can compile to a mini program (official tables: supported on H5 and App, not on mini programs). The `v-model` directive and a `model` field inside `data` are not flagged. H5-only or App-only ifdef blocks are not flagged | [Vue 2 API](https://uniapp.dcloud.io/tutorial/vue-api.html), [Vue 3 API](https://uniapp.dcloud.io/tutorial/vue3-api.html) |
| VUE012 | error | `this.$attrs` / `this.$listeners`, or `$attrs` / `$listeners` in a template (for example `v-bind="$attrs"`), in code that can compile to a mini program (official tables: supported on H5 and App, not on mini programs). `useAttrs()` is not named in the official tables and is not flagged. H5-only or App-only ifdef blocks are not flagged | [Vue 2 API](https://uniapp.dcloud.io/tutorial/vue-api.html), [Vue 3 API](https://uniapp.dcloud.io/tutorial/vue3-api.html) |
| VUE013 | error | The `activated` / `deactivated` options, or `onActivated` / `onDeactivated`, in code that can compile to a mini program (official tables: supported on H5 and App, not on mini programs). A method named `activated()` inside `methods`, or the attribute value `"activated"`, is not flagged. H5-only or App-only ifdef blocks are not flagged | [Vue 2 API](https://uniapp.dcloud.io/tutorial/vue-api.html), [Vue 3 API](https://uniapp.dcloud.io/tutorial/vue3-api.html) |
| VUE014 | error | `Vue.nextTick(` in code that can compile to a non-H5 target (official Vue 2 table: H5 only). `this.$nextTick` and Vue 3 `import { nextTick } from 'vue'` are supported on every target in the official tables and are not flagged. H5-only ifdef blocks are not flagged | [Vue 2 API](https://uniapp.dcloud.io/tutorial/vue-api.html), [Vue 3 API](https://uniapp.dcloud.io/tutorial/vue3-api.html) |
| VUE015 | error | `Vue.extend(` in code that can compile to a mini program (official Vue 2 table: supported on H5 and App, not on mini programs; the note column says it cannot be used as a component). The `extends` option is supported on every target and is not flagged. H5-only or App-only ifdef blocks are not flagged | [Vue 2 API](https://uniapp.dcloud.io/tutorial/vue-api.html) |
| VUE016 | error | The `delimiters` option in code that can compile to a non-H5 target (official Vue 2 / Vue 3 tables: H5 only). A method named `delimiters()` is not flagged. H5-only ifdef blocks are not flagged | [Vue 2 API](https://uniapp.dcloud.io/tutorial/vue-api.html), [Vue 3 API](https://uniapp.dcloud.io/tutorial/vue3-api.html) |
| VUE017 | error | The instance property `$el` in code that can compile to a non-H5 target (official Vue 2 / Vue 3 tables: `vm.$el` is H5 only). Only property access `.$el` (for example `this.$el`, `vm.$el`, `this?.$el`) and `$el` in a template are flagged. A bare `$el` variable and `$element` are not flagged. H5-only ifdef blocks are not flagged | [Vue 2 API](https://uniapp.dcloud.io/tutorial/vue-api.html), [Vue 3 API](https://uniapp.dcloud.io/tutorial/vue3-api.html) |
| VUE018 | error | `Vue.config.devtools` / `Vue.config.keyCodes` / `Vue.config.performance` in code that can compile to a non-H5 target (official Vue 2 table: these three are H5 only). `Vue.config.productionTip` / `silent` / `errorHandler` / `warnHandler` / `optionMergeStrategies` / `ignoredElements` are supported everywhere and are not flagged. H5-only ifdef blocks are not flagged | [Vue 2 API](https://uniapp.dcloud.io/tutorial/vue-api.html) |
| VUE019 | error | The component option `comments: true` / `comments: false` in code that can compile to a non-H5 target (official Vue 2 table: the comments option is H5 only). A `comments` array or object (for example a list of article comments) is not flagged. H5-only ifdef blocks are not flagged | [Vue 2 API](https://uniapp.dcloud.io/tutorial/vue-api.html) |
| VUE020 | error | The instance property `$isServer` in code that can compile to any mini-program target (official Vue 2 table: H5 and App supported, mini programs not; note: the App side always returns false). Only property access `.$isServer` (for example `this.$isServer`) and `$isServer` in a template are flagged. A bare `$isServer` variable is not flagged. H5-only or App-only ifdef blocks are not flagged | [Vue 2 API](https://uniapp.dcloud.io/tutorial/vue-api.html) |
| VUE021 | error | The Vue 3 render helpers `resolveComponent` / `resolveDynamicComponent` / `resolveDirective` / `withDirectives` / `createRenderer` in code that can compile to a non-H5 target (official Vue 3 table: H5 only; App and WeChat mini program not supported). Imports from `vue` and calls are flagged. `h` in the same table is also H5 only, but the name is too short to match reliably, so it is not flagged. H5-only ifdef blocks are not flagged | [Vue 3 API](https://uniapp.dcloud.io/tutorial/vue3-api.html) |
| VUE022 | error | The mount option `el` of `new Vue({ el })` in code that can compile to a non-H5 target (official Vue 2 table: the `el` option is H5 only; App and mini programs not supported). Only a top-level `el` of the options object passed to `new Vue({ ... })` (including `new window.Vue`) is flagged, including the shorthand `el` and the quoted `'el'`. `el` outside `new Vue` (a `data` field, a plain config object, a component option), a method named `el()`, and options passed through a variable are not flagged. `vm.$mount()` is also H5 only in the same table, but the official uni-app Vue 2 entry is `app.$mount()`, so it is not flagged. H5-only ifdef blocks and `platforms/h5` are not flagged | [Vue 2 API](https://uniapp.dcloud.io/tutorial/vue-api.html) |
| VUE023 | error | The Vue 3 application config `performance` in code that can compile to a non-H5 target (official Vue 3 table, "应用配置": `performance` is H5 only; App and WeChat mini program not supported; note: only supported on the Web). Flagged: `app.config.performance`; `.config.performance` on a variable assigned in the same file from `createApp(` / `createSSRApp(` (including `import { createApp as x }` aliases); `.config.performance` chained directly after `createApp(...)` / `createSSRApp(...)`; and a top-level `performance` in `app.config = { performance: ... }`. `?.` and `['config']` / `['performance']` are recognised. `.config.performance` on other objects and other `app.config` keys (`errorHandler` / `warnHandler` / `globalProperties` etc., supported on every target) are not flagged. `Vue.config.performance` is reported by VUE018. H5-only ifdef blocks and `platforms/h5` are not flagged | [Vue 3 API](https://uniapp.dcloud.io/tutorial/vue3-api.html) |
| FILE001 | error | In a Vue 3 project, a `js` / `ts` file that shares a directory and basename with a `vue` / `nvue` file (official: the mini-program build emits a same-name js file, which then conflicts). Only reported when the project can be identified as Vue 3 (`vueVersion` in `manifest.json`, the major version of the `vue` dependency, or `@dcloudio/vite-plugin-uni`); Vue 2 or unknown projects are skipped. Official docs do not mention `uvue`. `foo.d.ts` is not the same name as `foo.vue` and is not flagged | [Notes](https://uniapp.dcloud.io/matter.html) |
| LIFE001 | error | Official application / page lifecycle hooks imported from `vue` or `@vue/composition-api` (for example `onLoad`, `onShow`, `onReady`, `onLaunch`, `onPageShow`). Import them from `@dcloudio/uni-app` instead. Options API `export default { onLoad() {} }`, `import { onMounted } from 'vue'`, and imports from `@dcloudio/uni-app` are not flagged | [Vue 3 Composition API](https://uniapp.dcloud.net.cn/tutorial/vue3-composition-api.html), [Vue 2 Composition API](https://uniapp.dcloud.net.cn/tutorial/vue-composition-api.html), [Page lifecycle](https://uniapp.dcloud.net.cn/tutorial/page.html), [Application lifecycle](https://uniapp.dcloud.net.cn/collocation/App.html) |
| IFDEF001 | error | Unclosed `#ifdef` / `#ifndef`, extra `#endif`, missing platform name, or an expression that cannot be parsed | [Conditional compilation](https://uniapp.dcloud.io/tutorial/platform) |
| IFDEF002 | warning | A platform id that is not in the official `%PLATFORM%` table (case and hyphens must match, e.g. `MP-WEIXIN` not `mp_weixin`). Official behavior: the `#ifdef` body is dropped; the `#ifndef` body is kept. | [Conditional compilation](https://uniapp.dcloud.io/tutorial/platform) |

`#ifdef H5 || MP-WEIXIN` still compiles to a mini program, so `document` (and `*` / `body`) inside it is still an error. Nest a further `#ifdef H5`, or move the browser-only / H5-only code out.

```css
/* #ifdef H5 */
* { box-sizing: border-box; }
body { margin: 0; }
/* #endif */

page { background: url(https://cdn.example.com/bg.png); }
```

## Scope and limits

The scan starts at the directory that contains `manifest.json` (or `src/manifest.json`) so a sibling `server/` folder is not treated as mini-program code. `node_modules`, `unpackage`, `dist`, `uni_modules`, and bundler config files are skipped by default. In Vue SFCs, `WEB001` / `WEB002` / `APP001` look at `<script>` only, so official CSS variables such as `var(--window-top)` and `var(--window-bottom)` are not flagged as browser objects. `CSS001`–`CSS003` look at `<style>` blocks and standalone stylesheets (`.css` / `.scss` / `.less` / `.stylus`). A `<style src="...">` is skipped; the referenced file is scanned on its own.

Conditional compilation is parsed as one stream for the whole file. An unclosed `#ifdef H5` in the script is reported as IFDEF001, and may also cause later styles in that file to be treated as H5-only (so CSS rules would not fire there).

This is not a full JS parser: aliases such as `const d = document` and runtime checks like `uni.getSystemInfoSync()` are not followed. It has not been run against production commercial apps; false positives and false negatives are possible. Please strip secrets and private business code before filing an issue.

## License

[MIT](./LICENSE) © Theo（涛哥） / MsNan
