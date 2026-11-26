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
