'use strict';

const RULES = {
  WEB001: {
    id: 'WEB001',
    name: '非 H5 使用浏览器对象',
    source: 'https://uniapp.dcloud.io/matter.html',
    also: 'https://uniapp.dcloud.io/tutorial/syntax-js.html',
    summary: '非 H5 端没有 document、window、localStorage、navigator、XMLHttpRequest、indexedDB、WebSQL、WebGL 等浏览器对象。须写在仅 H5/WEB 生效的条件编译里，或放到 renderjs（仅 App 视图层）。',
  },
  WEB002: {
    id: 'WEB002',
    name: '依赖浏览器对象的库（jQuery / axios）',
    source: 'https://uniapp.dcloud.io/matter.html',
    summary: '官方明确非 H5 端不能使用 jQuery 等依赖浏览器对象的框架。axios 依赖 XMLHttpRequest，同样不能打进小程序/App 逻辑层；请改用 uni.request，或仅在 #ifdef H5 / #ifdef WEB 中引入。',
  },
  HTML001: {
    id: 'HTML001',
    name: '小程序不支持 v-html',
    source: 'https://uniapp.dcloud.io/matter.html',
    summary: 'v-html 在 H5 和 App-Vue 支持，小程序不支持。会编进任意 MP 平台的代码需要条件编译排除小程序，或改用 text/rich-text。',
  },
  APP001: {
    id: 'APP001',
    name: 'App 专用 API（plus / Native.js）出现在非 App 代码',
    source: 'https://uniapp.dcloud.io/matter.html',
    summary: 'plus、Native.js 等是 App 特有能力，编进 H5 或小程序会无法运行。须用 #ifdef APP-PLUS（或 APP）包裹。',
  },
  CSS001: {
    id: 'CSS001',
    name: '非 H5 不支持 * 选择器',
    source: 'https://uniapp.dcloud.io/matter.html',
    summary: '官方：非 H5 端不支持 * 选择器。须删掉该通用选择器，或写在仅 H5 生效的条件编译里（/* #ifdef H5 */）。属性选择器 [attr*="value"] 不是 * 选择器，不会报。',
  },
  CSS002: {
    id: 'CSS002',
    name: '非 H5 的 body 选择器应改为 page',
    source: 'https://uniapp.dcloud.io/matter.html',
    summary: '官方：body 的元素选择器请改为 page。仅在会编进非 H5 端的样式里报；#ifdef H5 / WEB 中的 body 不报。.body、#body、tbody 不是元素选择器，不会报。div/span/a/img 官方写的是建议习惯（编译器会转换），本工具不报。',
  },
  CSS003: {
    id: 'CSS003',
    name: 'App 端 url(//...) 是 file 协议',
    source: 'https://uniapp.dcloud.io/matter.html',
    summary: '官方：url(//...) 这类协议相对路径在 App 端会按 file 协议解析，应改为 url(https://...)。只在会编进 App 的样式里报；#ifdef H5 或 #ifndef APP-PLUS 中的写法不报。',
  },
  VUE001: {
    id: 'VUE001',
    name: 'data 必须是返回对象的函数',
    source: 'https://uniapp.dcloud.io/matter.html',
    summary: '官方：data 属性必须声明为返回一个初始数据对象的函数；否则页面关闭时，数据不会自动销毁，再次打开该页面时，会显示上次数据。错误写法是 data: { title: "Hello" }，应改为 data() { return { title: "Hello" } }。props / inject 里名为 data 的字段、data() / data: function () / data: () => ({}) 不报。',
  },
  VUE002: {
    id: 'VUE002',
    name: '不支持微信小程序式属性插值',
    source: 'https://uniapp.dcloud.io/matter.html',
    summary: '官方：在微信小程序端，uni-app 将数据绑定委托给 Vue，不支持 id="item-{{id}}" 这种小程序属性插值，须改为 v-bind:id="\'item-\' + id" 或 :id="\'item-\' + id"。文本插值 {{ title }}、注释、已经是 Vue 绑定的属性（:id / v-bind / @click / v-if），以及 v-pre 和仅 H5 的条件编译不报。',
  },
  VUE003: {
    id: 'VUE003',
    name: '小程序不支持 v-once / v-pre',
    source: 'https://uniapp.dcloud.io/tutorial/vue-api.html',
    also: 'https://uniapp.dcloud.io/tutorial/vue3-api.html',
    summary: '官方 Vue 2 / Vue 3 API 兼容表：v-once、v-pre 在 H5 和 App 可用，小程序不可用。会编进任意小程序平台的模板需要条件编译排除小程序（例如 <!-- #ifdef H5 --> 或 #ifdef APP-PLUS），或去掉该指令。仅 H5 / 仅 App 的条件编译不报。',
  },
  VUE004: {
    id: 'VUE004',
    name: '仅 H5 支持 v-cloak / v-is',
    source: 'https://uniapp.dcloud.io/tutorial/vue-api.html',
    also: 'https://uniapp.dcloud.io/tutorial/vue3-api.html',
    summary: '官方 Vue 2 / Vue 3 API 兼容表：v-cloak 仅 H5 可用（App 和小程序都不可用）。Vue 3 的 v-is 同样仅 H5 可用。会编进 App 或小程序的模板须用 <!-- #ifdef H5 --> 包起来，或去掉该指令。',
  },
  VUE005: {
    id: 'VUE005',
    name: '小程序不支持动态组件 component / is',
    source: 'https://uniapp.dcloud.io/tutorial/vue-api.html',
    also: 'https://uniapp.dcloud.io/tutorial/vue3-api.html',
    summary: '官方 Vue 2 / Vue 3 API 兼容表：内置组件 component 与特殊属性 is 在 H5 和 App 可用（App 端 is 须为字符串），小程序不可用。只报 <component> / <Component>，以及属性名恰好是 is / :is / v-bind:is 的写法。uni-transition 等自定义组件、is-xxx / :isActive 不报。仅 H5 或仅 App 的条件编译不报。',
  },
  VUE006: {
    id: 'VUE006',
    name: '仅 H5 支持 transition / keep-alive',
    source: 'https://uniapp.dcloud.io/tutorial/vue-api.html',
    also: 'https://uniapp.dcloud.io/tutorial/vue3-api.html',
    summary: '官方 Vue 2 / Vue 3 API 兼容表：transition、transition-group、keep-alive 仅 H5 可用，App 和小程序都不可用。会编进非 H5 端的模板须用 <!-- #ifdef H5 --> 包起来，或改用各端都支持的写法。只报这些内置标签（含 PascalCase）；<uni-transition> 等自定义组件、样式里的 transition 属性不报。Teleport 因微信/支付宝/京东小程序在文档列出的版本起可用，本工具不报。',
  },
  FILE001: {
    id: 'FILE001',
    name: 'Vue3 同名 js/ts 与 vue/nvue 冲突',
    source: 'https://uniapp.dcloud.io/matter.html',
    summary: '官方：Vue3 项目的页面或组件目录下，不能使用与 vue、nvue 同名的 js、ts 文件。小程序端 vue 会编译为同名 js/json/wxml/wxss，同名文件会冲突。只在能判定为 Vue3（manifest vueVersion、vue 依赖主版本或 @dcloudio/vite-plugin-uni）的项目上报；Vue2 或无法判定时不报。官方未点名 uvue。.d.ts（如 foo.d.ts）与 foo.vue 不同名，不报。',
  },
  LIFE001: {
    id: 'LIFE001',
    name: '从 vue 导入了 uni-app 生命周期',
    source: 'https://uniapp.dcloud.net.cn/tutorial/vue3-composition-api.html',
    also: 'https://uniapp.dcloud.net.cn/tutorial/vue-composition-api.html',
    alsoPage: 'https://uniapp.dcloud.net.cn/tutorial/page.html',
    alsoApp: 'https://uniapp.dcloud.net.cn/collocation/App.html',
    summary: '官方：基础组合式 API 从 vue（Vue2 为 @vue/composition-api）导入；应用/页面生命周期须从 @dcloudio/uni-app 导入。import { onLoad, onShow } from \'vue\' 在组合式写法里不会生效。选项式 export default { onLoad() {} } 不用改。组件里监听页面显示/隐藏应使用 onPageShow / onPageHide，同样从 @dcloudio/uni-app 导入。',
  },
  IFDEF001: {
    id: 'IFDEF001',
    name: '条件编译未闭合或写法无效',
    source: 'https://uniapp.dcloud.io/tutorial/platform',
    summary: '条件编译以 #ifdef / #ifndef 加平台名称开头，以 #endif 结尾。未闭合、多余的 #endif、缺少平台名或表达式无法解析都会导致编译结果与预期不符。',
  },
  IFDEF002: {
    id: 'IFDEF002',
    name: '未定义的平台名称',
    source: 'https://uniapp.dcloud.io/tutorial/platform',
    summary: '官方规定：未定义（写错或当前 HBuilderX 不认识）的平台名，#ifdef 中的代码不会生效，#ifndef 中的代码会生效。平台名大小写和连字符必须与官方 %PLATFORM% 表一致。',
  },
};

module.exports = { RULES };
