'use strict';

const fs = require('fs');
const path = require('path');
const { RULES } = require('./rules');
const { analyzeIfdef, satisfiable, regionAt } = require('./ifdef');
const { stripJsCommentsAndStrings, findScriptRanges, precededByTypeof, findIdent } = require('./strip');
const { NONWEB_TARGETS, MP_TARGETS, APP_TARGETS } = require('./platforms');
const { stripCssComments, findStyleRanges, findUniversalSelectors, findBodySelectors, findProtocolRelativeUrls } = require('./css');
const { findWrongLifeImports } = require('./life');
const { findObjectLiteralDataOptions } = require('./vue');
const { findWxAttrMustaches } = require('./template');
const { findVueSyntaxHits } = require('./vue-syntax');
const { findVueApiHits } = require('./vue-api');
const { detectVue3, findSameNameJsTs } = require('./filename');

const DEFAULT_IGNORE_DIRS = ['node_modules', 'unpackage', 'dist', '.git', '.hbuilderx', '.idea', '.vscode', 'coverage', 'uni_modules'];
const CODE_EXT = new Set(['.js', '.mjs', '.cjs', '.ts', '.jsx', '.tsx', '.vue', '.nvue', '.uvue', '.uts']);
const CSS_EXT = new Set(['.css', '.scss', '.sass', '.less', '.styl', '.stylus']);
const IFDEF_EXT = new Set([...CODE_EXT, ...CSS_EXT, '.json']);
const MAX_SIZE = 1024 * 1024;
const IGNORE_MARK = 'compat-check-ignore';

const WEB_OBJECTS = [
  { name: 'document', hint: '改用 uni 组件与 API，或把这段放进 // #ifdef H5（官方也可用 WEB）' },
  { name: 'window', hint: '非 H5 端没有 window；需要浏览器对象时请用条件编译或 App 端 renderjs' },
  { name: 'localStorage', hint: '改用 uni.setStorage / uni.getStorage，或仅在 #ifdef H5 中使用' },
  { name: 'sessionStorage', hint: 'sessionStorage 属于浏览器 Web Storage，与 localStorage 一样在非 H5 端不可用；请改用 uni.storage 或仅在 #ifdef H5 中使用' },
  { name: 'XMLHttpRequest', hint: '官方列出的浏览器对象（xmlhttp）；请改用 uni.request，或仅在 #ifdef H5 中使用' },
  { name: 'indexedDB', hint: '改用 uni.storage 等，或仅在 #ifdef H5 中使用' },
  { name: 'openDatabase', hint: 'WebSQL 仅浏览器可用' },
  { name: 'navigator', hint: '改用 uni.getSystemInfo，或仅在 #ifdef H5 中使用' },
  { name: 'WebGLRenderingContext', hint: 'WebGL 是浏览器对象；App 端可考虑 renderjs' },
  { name: 'WebGL2RenderingContext', hint: 'WebGL 是浏览器对象；App 端可考虑 renderjs' },
  { name: 'WebGL', hint: 'WebGL 是浏览器对象；App 端可考虑 renderjs' },
];

function walk(root, opts = {}) {
  const ignore = new Set(DEFAULT_IGNORE_DIRS);
  if (opts.includeUniModules) ignore.delete('uni_modules');
  const files = [];
  (function rec(dir) {
    let ents;
    try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    ents.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const e of ents) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (!ignore.has(e.name)) rec(p);
      } else if (e.isFile()) {
        files.push(p);
      }
    }
  })(root);
  return files;
}

function lineOf(text, index) {
  let n = 1;
  for (let i = 0; i < index && i < text.length; i++) if (text.charCodeAt(i) === 10) n++;
  return n;
}

function ignoredLines(raw) {
  const set = new Set();
  raw.split('\n').forEach((l, i) => {
    if (l.includes(IGNORE_MARK)) {
      set.add(i + 1);
      set.add(i + 2);
    }
  });
  return set;
}

function findManifest(root) {
  const candidates = [
    path.join(root, 'manifest.json'),
    path.join(root, 'src', 'manifest.json'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p) && fs.statSync(p).isFile()) return p;
  }
  return null;
}

function findPages(root) {
  const candidates = [
    path.join(root, 'pages.json'),
    path.join(root, 'src', 'pages.json'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p) && fs.statSync(p).isFile()) return p;
  }
  return null;
}

/** platforms/<id>/... → treat the whole file as wrapped in #ifdef <PLATFORM> */
function platformDirFrame(rel) {
  const parts = rel.split('/');
  const i = parts.indexOf('platforms');
  if (i < 0 || i === parts.length - 1) return null;
  const dir = parts[i + 1];
  if (!dir) return null;
  const expr = String(dir).toUpperCase();
  const { compileCondition } = require('./ifdef');
  const cond = compileCondition('ifdef', expr);
  if (cond.error || !cond.eval) return { kind: 'ifdef', expr, eval: () => false, ids: cond.ids || [expr], virtual: true };
  return { ...cond, virtual: true, line: 0 };
}

function isConfigOrToolFile(rel) {
  return /(^|\/)(vite|vue|webpack|rollup|eslint|jest|babel)\.config\.[cm]?[jt]s$/.test(rel)
    || /(^|\/)(.*\.config\.[cm]?[jt]s)$/.test(rel) && /(vite|webpack|rollup|tailwind|postcss)/.test(rel);
}

function inRenderjs(ranges, index) {
  return ranges.some((r) => r.renderjs && index >= r.start && index < r.end);
}

function effectiveStack(region, dirFrame) {
  const stack = (region && region.stack) ? region.stack.slice() : [];
  if (dirFrame) stack.unshift(dirFrame);
  return stack;
}

function isWebSafe(stack) {
  // Safe for browser objects only when the region cannot compile to any non-web target.
  if (!stack.length) return false;
  return !satisfiable(stack, NONWEB_TARGETS);
}

function isMpPossible(stack) {
  if (!stack.length) return true;
  return satisfiable(stack, MP_TARGETS);
}

function isAppPossible(stack) {
  // Protocol-relative url(//...) only breaks on App (file protocol).
  if (!stack.length) return true;
  return satisfiable(stack, APP_TARGETS);
}

function isNonAppPossible(stack) {
  // True when the region can compile to H5/WEB, any MP, or quick app.
  if (!stack.length) return true;
  const keys = Object.keys(require('./platforms').TARGETS).filter((k) => !k.startsWith('app'));
  return satisfiable(stack, keys);
}

function scanImports(code, pkgRe, onHit) {
  const patterns = [
    new RegExp(`\\bfrom\\s+['"]${pkgRe}['"]`, 'g'),
    new RegExp(`\\b(?:require|import)\\s*\\(\\s*['"]${pkgRe}['"]`, 'g'),
  ];
  for (const re of patterns) {
    let m;
    while ((m = re.exec(code))) onHit(m.index, m[0]);
  }
}

function scanLocation(code, onHit) {
  const re = /(?<![A-Za-z0-9_$])location\s*\.\s*(href|reload|replace|assign|host|hostname|pathname|search|hash|origin|protocol)\b/g;
  let m;
  while ((m = re.exec(code))) {
    if (require('./strip').isPropertyAccess(code, m.index)) {
      // window.location.href is still a browser location object; do not skip window.location
      // isPropertyAccess is true for foo.location.href — skip those.
      const prev = m.index;
      // If it's window.location or document.location, the identifier location is a property.
      // We still want to flag window.location / document.location — those are covered by window/document.
      // Flag bare location.href only.
      continue;
    }
    onHit(m.index, m[0]);
  }
}

function scanFile(rel, raw, add, dirFrame) {
  const ext = path.extname(rel).toLowerCase();
  const { regions, findings } = analyzeIfdef(raw, rel);
  for (const f of findings) add(f.id, f.severity, f.file, f.line, f.message);

  const vueLike = ext === '.vue' || ext === '.nvue' || ext === '.uvue';
  const scriptRanges = vueLike ? findScriptRanges(raw) : [];
  const codeForApis = (CODE_EXT.has(ext) || ext === '.json')
    ? stripJsCommentsAndStrings(raw)
    : '';

  if (!codeForApis && !vueLike && !CSS_EXT.has(ext)) return;

  const inScriptOrPlain = (index) => {
    if (!vueLike) return true;
    if (!scriptRanges.length) return false;
    return scriptRanges.some((r) => index >= r.start && index < r.end);
  };

  const consider = (index) => {
    const region = regionAt(regions, index);
    const stack = effectiveStack(region, dirFrame);
    return {
      region,
      stack,
      renderjs: inRenderjs(scriptRanges, index),
      inScript: inScriptOrPlain(index),
    };
  };

  // WEB001
  if (codeForApis) {
    for (const item of WEB_OBJECTS) {
      for (const hit of findIdent(codeForApis, item.name)) {
        if (item.name === 'window' || item.name === 'document' || item.name === 'navigator' || item.name === 'localStorage') {
          if (precededByTypeof(codeForApis, hit.index)) continue;
        }
        const ctx = consider(hit.index);
        if (!ctx.inScript) continue;
        if (ctx.renderjs) continue;
        if (isWebSafe(ctx.stack)) continue;
        add('WEB001', 'error', rel, lineOf(raw, hit.index),
          `使用了浏览器对象 ${hit.name}。官方：非 H5 端的 JS 跑在独立引擎里，没有该对象。${item.hint}。`);
      }
    }
    scanLocation(codeForApis, (index, text) => {
      const ctx = consider(index);
      if (!ctx.inScript) return;
      if (ctx.renderjs) return;
      if (isWebSafe(ctx.stack)) return;
      add('WEB001', 'error', rel, lineOf(raw, index),
        `使用了浏览器对象 ${text}。官方列出的 location 是浏览器对象；请改用页面栈 API，或仅在 #ifdef H5 中使用。`);
    });
  }

  // WEB002 jquery / axios
  if (codeForApis) {
    const libs = [
      { re: 'axios(?:/[^' + "'" + '"]+)?', label: 'axios' },
      { re: '(?:jquery|zepto)(?:/[^' + "'" + '"]+)?', label: 'jQuery' },
    ];
    for (const lib of libs) {
      scanImports(codeForApis, lib.re, (index, text) => {
        const ctx = consider(index);
        if (!ctx.inScript) return;
        if (ctx.renderjs) return;
        if (isWebSafe(ctx.stack)) return;
        add('WEB002', 'error', rel, lineOf(raw, index),
          `引入了 ${text}。${lib.label === 'jQuery' ? '官方：非 H5 端不能使用 jQuery 等依赖浏览器对象的框架。' : 'axios 依赖 XMLHttpRequest（官方列出的浏览器对象），小程序/App 逻辑层不可用。'}请改用 uni.request，或把引入放进 // #ifdef H5。`);
      });
    }
    for (const name of ['axios', 'jQuery', 'jQuery']) {
      // jQuery twice is a typo - also check zepto identifier? skip. include jQuery only once + axios calls
    }
    for (const name of ['axios', 'jQuery']) {
      for (const hit of findIdent(codeForApis, name)) {
        const ctx = consider(hit.index);
        if (!ctx.inScript) continue;
        if (ctx.renderjs) continue;
        if (isWebSafe(ctx.stack)) continue;
        add('WEB002', 'error', rel, lineOf(raw, hit.index),
          `使用了 ${name}。${name === 'jQuery' ? '官方：非 H5 端不能使用 jQuery 等依赖浏览器对象的框架。' : 'axios 依赖 XMLHttpRequest，请改用 uni.request，或仅在 #ifdef H5 中使用。'}`);
      }
    }
  }

  // HTML001 v-html (template / raw, not in strings after a coarse scan on original)
  if (vueLike || CODE_EXT.has(ext)) {
    const re = /\bv-html\b/g;
    let m;
    while ((m = re.exec(raw))) {
      // skip if this occurrence is inside a stripped comment/string of the whole file
      if (codeForApis && codeForApis[m.index] === ' ') continue;
      const ctx = consider(m.index);
      if (!isMpPossible(ctx.stack)) continue;
      add('HTML001', 'error', rel, lineOf(raw, m.index),
        '使用了 v-html。官方：v-html 在 H5 和 App-Vue 支持，小程序不支持。请用 <!-- #ifdef H5 --> 或 #ifdef APP-PLUS 包起来，或改用 text / rich-text。');
    }
  }

  // APP001 plus. / Native.js
  if (codeForApis) {
    const plusRe = /(?<![A-Za-z0-9_$])plus\s*\./g;
    let m;
    while ((m = plusRe.exec(codeForApis))) {
      const ctx = consider(m.index);
      if (!ctx.inScript) continue;
      if (ctx.renderjs) continue;
      if (!isNonAppPossible(ctx.stack)) continue;
      add('APP001', 'error', rel, lineOf(raw, m.index),
        '使用了 plus.*。官方：plus 是 App 特有 API，编进 H5 或小程序无法运行。请用 // #ifdef APP-PLUS 包裹。');
    }
    const njs = /Native\.js/g;
    while ((m = njs.exec(codeForApis))) {
      const ctx = consider(m.index);
      if (!ctx.inScript) continue;
      if (ctx.renderjs) continue;
      if (!isNonAppPossible(ctx.stack)) continue;
      add('APP001', 'error', rel, lineOf(raw, m.index),
        '使用了 Native.js。官方：这是 App 特有能力，须用 // #ifdef APP-PLUS 包裹。');
    }
  }

  // LIFE001: uni-app lifecycles imported from vue / @vue/composition-api
  // Always an error (wrong package even on H5). Official: import them from @dcloudio/uni-app.
  {
    const hits = findWrongLifeImports(raw);
    for (const hit of hits) {
      const ctx = consider(hit.index);
      if (!ctx.inScript) continue;
      add('LIFE001', 'error', rel, lineOf(raw, hit.index),
        `从 ${hit.pkg} 导入了 uni-app 生命周期 ${hit.names.join('、')}。官方：基础组合式 API 从 vue（或 @vue/composition-api）导入，应用/页面生命周期须从 @dcloudio/uni-app 导入。`);
    }
  }

  // VUE001: data option must be a function (official matter.html Vue note).
  // Always an error (stale data after leaving a page is not platform-specific).
  if (CODE_EXT.has(ext)) {
    const hits = findObjectLiteralDataOptions(raw, { inVueSfc: vueLike });
    for (const hit of hits) {
      const ctx = consider(hit.index);
      if (!ctx.inScript) continue;
      add('VUE001', 'error', rel, lineOf(raw, hit.index),
        'data 写成了对象字面量。官方：data 必须声明为返回初始数据对象的函数，否则页面关闭时数据不会销毁，再次打开会显示上次数据。请改为 data() { return { ... } }。');
    }
  }

  // VUE002: WeChat-style mustache attributes (official matter.html Vue note).
  // Only when the region can compile to a mini program.
  if (vueLike) {
    const hits = findWxAttrMustaches(raw);
    for (const hit of hits) {
      const ctx = consider(hit.index);
      if (!isMpPossible(ctx.stack)) continue;
      add('VUE002', 'error', rel, lineOf(raw, hit.index),
        `属性里使用了微信小程序式插值 ${hit.text}。官方：uni-app 把数据绑定交给 Vue，不支持 id="item-{{id}}" 这种写法，请改为 v-bind:id="'item-' + id" 或 :id="'item-' + id"。`);
    }
  }

  // VUE003–VUE006: official Vue API compatibility tables (vue-api / vue3-api).
  if (vueLike) {
    const hits = findVueSyntaxHits(raw);
    for (const hit of hits) {
      const ctx = consider(hit.index);
      if (hit.kind === 'directive-mp') {
        if (!isMpPossible(ctx.stack)) continue;
        add('VUE003', 'error', rel, lineOf(raw, hit.index),
          `使用了 ${hit.name}。官方 Vue API 兼容表：v-once / v-pre 在 H5 和 App 可用，小程序不可用。请用 <!-- #ifdef H5 --> 或 #ifdef APP-PLUS 包起来，或去掉该指令。`);
      } else if (hit.kind === 'directive-h5') {
        if (isWebSafe(ctx.stack)) continue;
        add('VUE004', 'error', rel, lineOf(raw, hit.index),
          `使用了 ${hit.name}。官方 Vue API 兼容表：v-cloak / v-is 仅 H5 可用，App 和小程序不可用。请用 <!-- #ifdef H5 --> 包起来，或去掉该指令。`);
      } else if (hit.kind === 'builtin' && hit.name === 'component') {
        if (!isMpPossible(ctx.stack)) continue;
        add('VUE005', 'error', rel, lineOf(raw, hit.index),
          `使用了动态组件 ${hit.text}。官方 Vue API 兼容表：component 在 H5 和 App 可用（App 端 is 须为字符串），小程序不可用。请用条件编译排除小程序，或改为静态组件。`);
      } else if (hit.kind === 'is-attr') {
        if (!isMpPossible(ctx.stack)) continue;
        add('VUE005', 'error', rel, lineOf(raw, hit.index),
          `使用了动态组件属性 ${hit.text}。官方 Vue API 兼容表：特殊属性 is 在 H5 和 App 可用（App 端须传入字符串），小程序不可用。请用条件编译排除小程序，或改为静态组件。`);
      } else if (hit.kind === 'builtin') {
        if (isWebSafe(ctx.stack)) continue;
        add('VUE006', 'error', rel, lineOf(raw, hit.index),
          `使用了内置组件 ${hit.name}。官方 Vue API 兼容表：transition、transition-group、keep-alive 仅 H5 可用，App 和小程序不可用。请用 <!-- #ifdef H5 --> 包起来，或改用各端都支持的写法。`);
      }
    }
  }

  // VUE007–VUE024: official Vue API tables (global APIs / options / instance props).
  if (CODE_EXT.has(ext) || vueLike) {
    const hits = findVueApiHits(raw, { inVueSfc: vueLike });
    for (const hit of hits) {
      const ctx = consider(hit.index);
      if (hit.kind !== 'template-attr' && hit.kind !== 'template-prop' && !ctx.inScript) continue;
      if (hit.kind !== 'template-attr' && hit.kind !== 'template-prop' && ctx.renderjs) continue;
      if (hit.rule === 'VUE007') {
        if (!isMpPossible(ctx.stack)) continue;
        add('VUE007', 'error', rel, lineOf(raw, hit.index),
          hit.kind === 'option'
            ? "使用了组件选项 directives。官方 Vue API 兼容表：directives 在 H5 和 App 可用，小程序不可用。请用 // #ifdef H5 或 #ifdef APP-PLUS 包起来，或去掉自定义指令。组件选项 filters 和 {{ x | filter }} 不用改。"
            : '使用了 ' + hit.name + '(。官方 Vue API 兼容表：Vue.filter / Vue.directive 在 H5 和 App 可用，小程序不可用。请用 // #ifdef H5 或 #ifdef APP-PLUS 包起来。组件选项 filters 和 {{ x | filter }} 不用改。');
      } else if (hit.rule === 'VUE008') {
        if (isWebSafe(ctx.stack)) continue;
        add('VUE008', 'error', rel, lineOf(raw, hit.index),
          hit.kind === 'template-attr'
            ? "使用了 <template functional>。官方 Vue API 兼容表：functional 组件仅 H5 可用，App 和小程序不可用。请用 <!-- #ifdef H5 --> 包起来，或改成普通组件。"
            : "使用了 functional: true。官方 Vue API 兼容表：functional 组件仅 H5 可用，App 和小程序不可用。请用 // #ifdef H5 包起来，或改成普通组件。");
      } else if (hit.rule === 'VUE009') {
        if (isWebSafe(ctx.stack)) continue;
        if (hit.kind === 'vue-compile') {
          add('VUE009', 'error', rel, lineOf(raw, hit.index),
            "使用了 Vue.compile(。官方：uni-app 使用的 Vue 是只包含运行时的版本，Vue.compile 仅 H5 可用。请用 // #ifdef H5 包起来，或改用单文件组件 <template>。");
        } else if (hit.name === 'template') {
          add('VUE009', 'error', rel, lineOf(raw, hit.index),
            "使用了字符串 template 选项。官方：uni-app 使用的 Vue 是只包含运行时的版本，template / render 仅 H5 可用。请改用单文件组件的 <template>，或用 // #ifdef H5 包起来。");
        } else {
          add('VUE009', 'error', rel, lineOf(raw, hit.index),
            '使用了组件选项 ' + hit.name + '。官方：uni-app 使用的 Vue 是只包含运行时的版本，template / render 仅 H5 可用。请改用单文件组件的 <template>，或用 // #ifdef H5 包起来。');
        }
      } else if (hit.rule === 'VUE010') {
        if (isWebSafe(ctx.stack)) continue;
        add('VUE010', 'error', rel, lineOf(raw, hit.index),
          "使用了 defineAsyncComponent。官方 Vue 3 API 兼容表：defineAsyncComponent 仅 H5 可用，App 和小程序不可用。请用 // #ifdef H5 包起来，或改成同步引入组件。");
      } else if (hit.rule === 'VUE011') {
        if (!isMpPossible(ctx.stack)) continue;
        add('VUE011', 'error', rel, lineOf(raw, hit.index),
          hit.name === 'model'
            ? "使用了组件选项 model: { prop, event }。官方 Vue API 兼容表：自定义组件的 model 选项在 H5 和 App 可用，小程序不可用。请用 // #ifdef H5 或 #ifdef APP-PLUS 包起来。v-model 指令不用改。"
            : "使用了组件选项 inheritAttrs。官方 Vue API 兼容表：inheritAttrs 在 H5 和 App 可用，小程序不可用。请用 // #ifdef H5 或 #ifdef APP-PLUS 包起来，或按官方文档改成显式 props。");
      } else if (hit.rule === 'VUE012') {
        if (!isMpPossible(ctx.stack)) continue;
        add('VUE012', 'error', rel, lineOf(raw, hit.index),
          "使用了 " + hit.name + "。官方 Vue API 兼容表：$attrs / $listeners 在 H5 和 App 可用，小程序不可用。请用条件编译排除小程序，或改成显式 props / 事件。");
      } else if (hit.rule === 'VUE013') {
        if (!isMpPossible(ctx.stack)) continue;
        add('VUE013', 'error', rel, lineOf(raw, hit.index),
          "使用了 " + hit.name + "。官方 Vue API 兼容表：activated / deactivated（以及 onActivated / onDeactivated）在 H5 和 App 可用，小程序不可用。请用条件编译排除小程序。methods 里的方法名不用改。");
      } else if (hit.rule === 'VUE014') {
        if (isWebSafe(ctx.stack)) continue;
        add('VUE014', 'error', rel, lineOf(raw, hit.index),
          "使用了 Vue.nextTick(。官方 Vue 2 API 兼容表：全局 API Vue.nextTick 仅 H5 可用。请改用 this.$nextTick（各端都可用），或用 // #ifdef H5 包起来。Vue 3 的 import { nextTick } from 'vue' 不用改。");
      } else if (hit.rule === 'VUE015') {
        if (!isMpPossible(ctx.stack)) continue;
        add('VUE015', 'error', rel, lineOf(raw, hit.index),
          "使用了 Vue.extend(。官方 Vue 2 API 兼容表：Vue.extend 在 H5 和 App 可用，小程序不可用（说明：不可作为组件使用）。请用 // #ifdef H5 或 #ifdef APP-PLUS 包起来。组件选项 extends 不用改。");
      } else if (hit.rule === 'VUE016') {
        if (isWebSafe(ctx.stack)) continue;
        add('VUE016', 'error', rel, lineOf(raw, hit.index),
          "使用了组件选项 delimiters。官方 Vue API 兼容表：delimiters 仅 H5 可用，App 和小程序都不可用。请用 // #ifdef H5 包起来，或去掉该选项。");
      } else if (hit.rule === 'VUE017') {
        if (isWebSafe(ctx.stack)) continue;
        add('VUE017', 'error', rel, lineOf(raw, hit.index),
          "使用了 $el。官方 Vue API 兼容表：实例属性 vm.$el 仅 H5 可用，App 和小程序都不可用。请用 // #ifdef H5 包起来。");
      } else if (hit.rule === 'VUE018') {
        if (isWebSafe(ctx.stack)) continue;
        add('VUE018', 'error', rel, lineOf(raw, hit.index),
          "使用了 " + hit.name + "。官方 Vue 2 API 兼容表：Vue.config.devtools / keyCodes / performance 仅 H5 可用，App 和小程序都不可用。请用 // #ifdef H5 包起来。Vue.config.productionTip 等各端都可用，不用改。");
      } else if (hit.rule === 'VUE019') {
        if (isWebSafe(ctx.stack)) continue;
        add('VUE019', 'error', rel, lineOf(raw, hit.index),
          "使用了组件选项 comments。官方 Vue 2 API 兼容表：comments（保留并渲染模板中的 HTML 注释）仅 H5 可用，App 和小程序都不可用。请用 // #ifdef H5 包起来，或去掉该选项。");
      } else if (hit.rule === 'VUE020') {
        if (!isMpPossible(ctx.stack)) continue;
        add('VUE020', 'error', rel, lineOf(raw, hit.index),
          "使用了 $isServer。官方 Vue 2 API 兼容表：实例属性 vm.$isServer 在 H5 和 App 可用，小程序不可用（说明：App 端总是返回 false）。请用条件编译排除小程序。");
      } else if (hit.rule === 'VUE021') {
        if (isWebSafe(ctx.stack)) continue;
        add('VUE021', 'error', rel, lineOf(raw, hit.index),
          "使用了 " + hit.name + "。官方 Vue 3 API 兼容表：resolveComponent / resolveDynamicComponent / resolveDirective / withDirectives / createRenderer 仅 H5 可用，App 和小程序不可用。请用 // #ifdef H5 包起来。");
      } else if (hit.rule === 'VUE022') {
        if (isWebSafe(ctx.stack)) continue;
        add('VUE022', 'error', rel, lineOf(raw, hit.index),
          "new Vue({ el }) 使用了挂载选项 el。官方 Vue 2 API 兼容表：el 选项仅 H5 可用，App 和小程序都不可用。uni-app 由框架挂载页面，请去掉 el，或用 // #ifdef H5 包起来。");
      } else if (hit.rule === 'VUE023') {
        if (isWebSafe(ctx.stack)) continue;
        add('VUE023', 'error', rel, lineOf(raw, hit.index),
          "使用了 Vue 3 应用配置 " + hit.name + "。官方 Vue 3 API 兼容表「应用配置」：performance 仅 H5 可用，App 和小程序都不可用（说明：只在Web环境下支持）。请去掉该设置，或用 // #ifdef H5 包起来。app.config 的 errorHandler / warnHandler / globalProperties 等各端都可用，不用改。");
      } else if (hit.rule === 'VUE024') {
        if (!isMpPossible(ctx.stack)) continue;
        add('VUE024', 'error', rel, lineOf(raw, hit.index),
          "使用了 Vue 3 应用 API " + hit.name + "(。官方 Vue 3 API 兼容表「应用 API」：directive（注册或检索全局指令）在 H5 和 App 可用，微信小程序不可用。请用 // #ifdef H5 或 #ifdef APP-PLUS 包起来，或去掉全局自定义指令。Vue.directive( 和组件选项 directives 由 VUE007 报。");
      }
    }
  }

  // CSS001 / CSS002 / CSS003 — official matter.html CSS/path rules
  const cssSlices = [];
  if (vueLike) {
    for (const r of findStyleRanges(raw)) cssSlices.push(r);
  } else if (CSS_EXT.has(ext)) {
    cssSlices.push({ start: 0, end: raw.length });
  }
  for (const slice of cssSlices) {
    const css = stripCssComments(raw.slice(slice.start, slice.end));
    const abs = (local) => slice.start + local;
    for (const index of findUniversalSelectors(css)) {
      const at = abs(index);
      const ctx = consider(at);
      if (isWebSafe(ctx.stack)) continue;
      add('CSS001', 'error', rel, lineOf(raw, at),
        '使用了 * 选择器。官方：非 H5 端不支持 * 选择器。请去掉该通用选择器，或把这段样式放进 /* #ifdef H5 */。');
    }
    for (const index of findBodySelectors(css)) {
      const at = abs(index);
      const ctx = consider(at);
      if (isWebSafe(ctx.stack)) continue;
      add('CSS002', 'error', rel, lineOf(raw, at),
        '使用了 body 元素选择器。官方：非 H5 端请把 body 改为 page。或把这段样式放进 /* #ifdef H5 */。');
    }
    for (const hit of findProtocolRelativeUrls(css)) {
      const at = abs(hit.index);
      const ctx = consider(at);
      if (!isAppPossible(ctx.stack)) continue;
      add('CSS003', 'error', rel, lineOf(raw, at),
        `使用了协议相对路径 ${hit.text}。官方：App 端 // 是 file 协议，请改为 url(https://...)。或把这段样式放进 /* #ifdef H5 */ / /* #ifndef APP-PLUS */。`);
    }
  }
}

function scanPackageJson(rel, raw, add) {
  let pkg;
  try { pkg = JSON.parse(raw); } catch { return; }
  const deps = pkg.dependencies || {};
  for (const name of Object.keys(deps)) {
    const lower = name.toLowerCase();
    if (lower === 'axios' || lower === 'jquery' || lower === 'zepto') {
      add('WEB002', 'warn', rel, null,
        `dependencies 里有 ${name}，默认会被打进各端产物。非 H5 端不要用依赖浏览器对象的库；请改用 uni.request，或把它放到仅 H5 构建才会安装/打包的位置。`);
    }
  }
}

function scan(rootDir, opts = {}) {
  const root = path.resolve(rootDir);
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) {
    const err = new Error(`目录不存在：${rootDir}`);
    throw err;
  }
  const disabled = new Set(opts.disable || []);
  const findings = [];
  let currentIgnore = null;
  const add = (id, severity, file, line, message) => {
    if (disabled.has(id) || !RULES[id]) return;
    if (currentIgnore && file === currentIgnore.file && line && currentIgnore.lines.has(line)) return;
    findings.push({ id, rule: RULES[id].name, severity, file, line: line || null, message });
  };

  const mf = findManifest(root);
  const pg = findPages(root);
  const codeRoot = mf ? path.dirname(mf) : (pg ? path.dirname(pg) : root);
  const inCodeRoot = (f) => codeRoot === root || f.startsWith(codeRoot + path.sep);

  const files = walk(root, opts);
  let scanned = 0;

  for (const f of files) {
    const rel = path.relative(root, f).split(path.sep).join('/');
    const ext = path.extname(f).toLowerCase();
    const base = path.basename(f);
    if (!IFDEF_EXT.has(ext) && base !== 'package.json') continue;
    if (isConfigOrToolFile(rel)) continue;
    let st;
    try { st = fs.statSync(f); } catch { continue; }
    if (st.size > MAX_SIZE) continue;
    const raw = fs.readFileSync(f, 'utf8');
    scanned++;
    currentIgnore = { file: rel, lines: ignoredLines(raw) };

    if (base === 'package.json' && path.dirname(f) === codeRoot) {
      scanPackageJson(rel, raw, add);
    }

    if (!inCodeRoot(f) && path.dirname(f) !== root) continue;

    if (IFDEF_EXT.has(ext)) {
      const dirFrame = platformDirFrame(rel);
      scanFile(rel, raw, add, dirFrame);
    }
  }
  currentIgnore = null;

  // FILE001: Vue3 same-name js/ts beside vue/nvue (official matter.html 文件命名).
  if (detectVue3(codeRoot)) {
    const rels = files
      .filter((f) => inCodeRoot(f) || path.dirname(f) === root)
      .map((f) => path.relative(root, f).split(path.sep).join('/'));
    for (const hit of findSameNameJsTs(rels)) {
      const vueName = hit.vueFile.split('/').pop();
      add('FILE001', 'error', hit.file, null,
        `与同目录的 ${vueName} 同名。官方：Vue3 项目页面或组件目录下，不能使用与 vue、nvue 同名的 js、ts 文件；小程序端 vue 会编译为同名 js，会发生冲突。请改名或把该 js/ts 移出此目录。`);
    }
  }

  const order = { error: 0, warn: 1, info: 2 };
  findings.sort((a, b) => order[a.severity] - order[b.severity] || a.id.localeCompare(b.id) || String(a.file).localeCompare(String(b.file)) || (a.line || 0) - (b.line || 0));
  const summary = { error: 0, warn: 0, info: 0 };
  for (const x of findings) summary[x.severity]++;
  return {
    root,
    manifest: mf ? path.relative(root, mf).split(path.sep).join('/') : null,
    filesScanned: scanned,
    summary,
    findings,
  };
}

module.exports = { scan, walk, findManifest, isWebSafe, DEFAULT_IGNORE_DIRS };
