'use strict';

/**
 * Official Vue API compatibility for script-level global APIs and options
 * (read 2026-12-06, extended 2026-12-07):
 * - Vue 2: https://uniapp.dcloud.io/tutorial/vue-api.html
 * - Vue 3: https://uniapp.dcloud.io/tutorial/vue3-api.html
 *
 * VUE007 (H5 √, App √, 小程序 x):
 *   Vue.filter / Vue.directive, and the component `directives` option.
 *   The component `filters` option and `{{ x | filter }}` are supported on
 *   all platforms in the official table, so they are not flagged.
 * VUE008 (H5 √, App x, 小程序 x):
 *   `functional: true` and `<template functional>`.
 * VUE009 (H5 √, App x, 小程序 x):
 *   String `template` option, `render` / `renderError` options, Vue.compile.
 *   Official note: uni-app ships a runtime-only Vue build.
 * VUE010 (H5 √, App x, 小程序 x):
 *   defineAsyncComponent from vue.
 * VUE011 (H5 √, App √, 小程序 x):
 *   The Vue 2 `model: { prop, event }` option, and `inheritAttrs`.
 *   The `v-model` directive is supported on every target and is not flagged.
 * VUE012 (H5 √, App √, 小程序 x):
 *   `this.$attrs` / `this.$listeners`, and `$attrs` / `$listeners` in templates.
 *   useAttrs() is not named in the official tables, so it is not flagged.
 * VUE013 (H5 √, App √, 小程序 x):
 *   Options API `activated` / `deactivated`, and `onActivated` / `onDeactivated`.
 *   A method named activated() inside `methods` is not the hook and is not flagged.
 * VUE014 (H5 √, App x, 小程序 x):
 *   Vue.nextTick( only. Official Vue 2 table: the global API is H5-only.
 *   this.$nextTick and Vue 3 `import { nextTick } from 'vue'` are supported
 *   on every target in the official tables, so they are not flagged.
 * VUE015 (H5 √, App √, 小程序 x), read 2026-12-08:
 *   Vue.extend( . Official Vue 2 table note: 不可作为组件使用.
 *   The `extends` option is supported on every target and is not flagged.
 * VUE016 (H5 √, App x, 小程序 x), read 2026-12-08:
 *   The component option `delimiters` (both Vue 2 and Vue 3 tables).
 * VUE017 (H5 √, App x, 小程序 x), read 2026-12-08:
 *   Instance property `.$el` (vm.$el / this.$el), and `$el` in templates.
 *   `$element` is a different name and is not flagged.
 * VUE018 (H5 √, App x, 小程序 x), read 2026-12-09:
 *   Vue 2 global config Vue.config.devtools / Vue.config.keyCodes /
 *   Vue.config.performance. Vue.config.silent / errorHandler / warnHandler /
 *   productionTip / optionMergeStrategies / ignoredElements are supported on
 *   every target and are not flagged.
 * VUE019 (H5 √, App x, 小程序 x), read 2026-12-09:
 *   The Vue 2 comments option, only when its value is the literal true or
 *   false. A comments array or object (for example article comments) is not
 *   the Vue option and is not flagged.
 * VUE020 (H5 √, App √, 小程序 x), read 2026-12-09:
 *   Instance property .$isServer (this.$isServer). Official note: the App
 *   side always returns false. A bare $isServer variable is not flagged.
 * VUE021 (H5 √, App x, 微信小程序 x), read 2026-12-09:
 *   Vue 3 render helpers resolveComponent / resolveDynamicComponent /
 *   resolveDirective / withDirectives / createRenderer, imported from vue or
 *   called. h is also H5-only in that table but the name is too short to
 *   match reliably, so it is not flagged.
 *
 * defineComponent is listed as H5-only in the Vue 3 table, but official
 * uni-app Vue 3 templates use it everywhere; this tool does not flag it.
 * Vue 3 v-text (table typo risk vs Vue 2) is also left unencoded.
 * VUE022 (H5 √, App x, 小程序 x), read 2026-12-15:
 *   Vue 2 option `el`, only as a top-level key of `new Vue({ ... })`.
 *   vm.$mount() is H5-only in the same table but the official uni-app Vue 2
 *   entry uses app.$mount(), so it is not flagged.
 */

const { stripJsCommentsAndStrings } = require('./strip');
const { findTemplateRanges } = require('./template');
const {
  VUE_OPTION_KEYS,
  findOptionObjectStarts,
  parseTopLevelProps,
  skipWsAndComments,
  startsWithWord,
} = require('./vue');
const { isVueLikePackage, parseImportedNames } = require('./life');

function isVueOptionsContext(start, props, inVueSfc, currentName) {
  if (inVueSfc) return true;
  if (start.via === 'defineComponent' || start.via === 'vue-extend' || start.via === 'vue-component') {
    return true;
  }
  if (props.some((p) => p.name && p.name !== currentName && VUE_OPTION_KEYS.has(p.name))) {
    return true;
  }
  // These option names are strong Vue signals even when they appear alone.
  return currentName === 'functional' || currentName === 'template' || currentName === 'render'
    || currentName === 'renderError' || currentName === 'inheritAttrs';
}

function isStringLiteralValue(s, valueStart) {
  const i = skipWsAndComments(s, valueStart);
  return s[i] === "'" || s[i] === '"' || s[i] === '`';
}

function isBooleanTrue(s, valueStart) {
  const i = skipWsAndComments(s, valueStart);
  return startsWithWord(s, i, 'true');
}

function isVueModelOption(s, valueStart) {
  const i = skipWsAndComments(s, valueStart);
  if (s[i] !== '{') return false;
  const inner = parseTopLevelProps(s, i);
  if (!inner) return false;
  return inner.some((p) => p.name === 'prop' || p.name === 'event');
}

function findVueOptionHits(src, opts, onProp) {
  const s = String(src);
  const inVueSfc = !!opts.inVueSfc;
  const starts = findOptionObjectStarts(s);
  for (const start of starts) {
    const props = parseTopLevelProps(s, start.index);
    if (!props) continue;
    for (const prop of props) {
      if (!prop.name) continue;
      if (!isVueOptionsContext(start, props, inVueSfc, prop.name)) continue;
      onProp(prop, s);
    }
  }
}

function findVueGlobalApiCalls(src) {
  const s = String(src);
  const masked = stripJsCommentsAndStrings(s);
  const hits = [];
  const re = /\bVue\s*\.\s*(filter|directive|compile|nextTick|extend)\s*\(/g;
  let m;
  while ((m = re.exec(masked))) {
    hits.push({ index: m.index, name: 'Vue.' + m[1], kind: m[1] });
  }
  return hits;
}

function hasFunctionalAttr(tag) {
  return /(?:^|\s)functional(?:\s|=|\/|>|$)/i.test(String(tag).replace(/^<template\b/i, ' '));
}

function findFunctionalTemplateTags(src) {
  const s = String(src);
  const hits = [];
  for (const range of findTemplateRanges(s)) {
    const tag = s.slice(range.tagStart, range.start);
    if (hasFunctionalAttr(tag)) {
      const local = tag.search(/\bfunctional\b/i);
      hits.push({
        index: local >= 0 ? range.tagStart + local : range.tagStart,
        name: 'template functional',
        kind: 'template-attr',
      });
    }
  }
  return hits;
}

function findVueImportAndCallHits(src, names) {
  const s = String(src);
  const masked = stripJsCommentsAndStrings(s);
  const want = new Set(names);
  const hits = [];
  const seen = new Set();
  const add = (index, name, kind) => {
    const key = index + ':' + name + ':' + kind;
    if (seen.has(key)) return;
    seen.add(key);
    hits.push({ index, name, kind });
  };

  const kw = /\b(?:import|export|const|let|var)\b/g;
  let m;
  while ((m = kw.exec(masked))) {
    const start = m.index;
    const kind = m[0];
    let i = skipWsAndComments(s, start + kind.length);
    if (kind === 'import' || kind === 'export') {
      if (kind === 'import' && startsWithWord(s, i, 'type')) {
        const afterType = skipWsAndComments(s, i + 4);
        if (s[afterType] === '{') continue;
      }
      if (s[i] !== '{') continue;
      const close = s.indexOf('}', i);
      if (close < 0) continue;
      const imported = parseImportedNames(s.slice(i + 1, close));
      const after = skipWsAndComments(s, close + 1);
      if (!startsWithWord(s, after, 'from')) continue;
      const fromPos = skipWsAndComments(s, after + 4);
      const q = s[fromPos];
      if (q !== "'" && q !== '"' && q !== '`') continue;
      let j = fromPos + 1;
      let spec = '';
      while (j < s.length && s[j] !== q) {
        if (s[j] === '\\') {
          j += 2;
          continue;
        }
        spec += s[j++];
      }
      if (!isVueLikePackage(spec)) continue;
      for (const name of imported) {
        if (want.has(name)) add(start, name, 'import');
      }
      continue;
    }
    if (s[i] !== '{') continue;
    const close = s.indexOf('}', i);
    if (close < 0) continue;
    const imported = parseImportedNames(s.slice(i + 1, close));
    let k = skipWsAndComments(s, close + 1);
    if (s[k] !== '=') continue;
    k = skipWsAndComments(s, k + 1);
    if (!startsWithWord(s, k, 'require')) continue;
    k = skipWsAndComments(s, k + 7);
    if (s[k] !== '(') continue;
    k = skipWsAndComments(s, k + 1);
    const q = s[k];
    if (q !== "'" && q !== '"' && q !== '`') continue;
    let j = k + 1;
    let spec = '';
    while (j < s.length && s[j] !== q) {
      if (s[j] === '\\') {
        j += 2;
        continue;
      }
      spec += s[j++];
    }
    if (!isVueLikePackage(spec)) continue;
    for (const name of imported) {
      if (want.has(name)) add(start, name, 'import');
    }
  }

  const callNames = names.join('|');
  const call = new RegExp('\\b(?:' + callNames + ')\\s*\\(', 'g');
  while ((m = call.exec(masked))) add(m.index, m[0].replace(/\s*\($/, ''), 'call');
  return hits;
}

function findDefineAsyncComponentHits(src) {
  return findVueImportAndCallHits(src, ['defineAsyncComponent']);
}

function findKeepAliveHookHits(src) {
  return findVueImportAndCallHits(src, ['onActivated', 'onDeactivated']);
}

function findInstancePropHits(src) {
  const s = String(src);
  const masked = stripJsCommentsAndStrings(s);
  const hits = [];
  const re = /\.\s*\$(attrs|listeners)\b/g;
  let m;
  while ((m = re.exec(masked))) {
    hits.push({ index: m.index, name: '$' + m[1], kind: 'script-prop' });
  }
  for (const range of findTemplateRanges(s)) {
    let i = range.start;
    const end = range.end;
    while (i < end) {
      const commentAt = s.indexOf('<!--', i);
      const sliceEnd = commentAt >= 0 && commentAt < end ? commentAt : end;
      const next = s.slice(i, sliceEnd).search(/\$(?:attrs|listeners)\b/);
      if (next >= 0) {
        const at = i + next;
        const name = s.startsWith('$listeners', at) ? '$listeners' : '$attrs';
        hits.push({ index: at, name, kind: 'template-prop' });
        i = at + name.length;
        continue;
      }
      if (commentAt >= 0 && commentAt < end) {
        const c = s.indexOf('-->', commentAt + 4);
        i = c < 0 || c >= end ? end : Math.min(end, c + 3);
        continue;
      }
      break;
    }
  }
  return hits;
}

function findElHits(src) {
  const s = String(src);
  const masked = stripJsCommentsAndStrings(s);
  const hits = [];
  const templateRanges = findTemplateRanges(s);
  const inTemplate = (index) => templateRanges.some((r) => index >= r.tagStart && index < r.endClose);
  // Property access only: this.$el / vm.$el / this?.$el. A bare $el variable is not the instance property.
  // Template text is scanned separately so a template `.$el` is not reported twice.
  const re = /\.\s*\$el(?![A-Za-z0-9_$])/g;
  let m;
  while ((m = re.exec(masked))) {
    if (inTemplate(m.index)) continue;
    hits.push({ index: m.index, name: '$el', kind: 'script-prop' });
  }
  for (const range of templateRanges) {
    let i = range.start;
    const end = range.end;
    while (i < end) {
      const commentAt = s.indexOf('<!--', i);
      const sliceEnd = commentAt >= 0 && commentAt < end ? commentAt : end;
      const slice = s.slice(i, sliceEnd);
      const next = slice.search(/\$el(?![A-Za-z0-9_$])/);
      if (next >= 0) {
        const at = i + next;
        hits.push({ index: at, name: '$el', kind: 'template-prop' });
        i = at + 3;
        continue;
      }
      if (commentAt >= 0 && commentAt < end) {
        const c = s.indexOf('-->', commentAt + 4);
        i = c < 0 || c >= end ? end : Math.min(end, c + 3);
        continue;
      }
      break;
    }
  }
  return hits;
}

function findVueConfigHits(src) {
  const s = String(src);
  const masked = stripJsCommentsAndStrings(s);
  const hits = [];
  const re = /\bVue\s*\.\s*config\s*\.\s*(devtools|keyCodes|performance)\b/g;
  let m;
  while ((m = re.exec(masked))) {
    hits.push({ index: m.index, name: 'Vue.config.' + m[1], kind: 'vue-config' });
  }
  return hits;
}

function isBooleanLiteral(s, valueStart) {
  const i = skipWsAndComments(s, valueStart);
  return startsWithWord(s, i, 'true') || startsWithWord(s, i, 'false');
}

function findIsServerHits(src) {
  const s = String(src);
  const masked = stripJsCommentsAndStrings(s);
  const hits = [];
  const templateRanges = findTemplateRanges(s);
  const inTemplate = (index) => templateRanges.some((r) => index >= r.tagStart && index < r.endClose);
  const re = /\.\s*\$isServer(?![A-Za-z0-9_$])/g;
  let m;
  while ((m = re.exec(masked))) {
    if (inTemplate(m.index)) continue;
    hits.push({ index: m.index, name: '$isServer', kind: 'script-prop' });
  }
  for (const range of templateRanges) {
    let i = range.start;
    const end = range.end;
    while (i < end) {
      const commentAt = s.indexOf('<!--', i);
      const sliceEnd = commentAt >= 0 && commentAt < end ? commentAt : end;
      const next = s.slice(i, sliceEnd).search(/\$isServer(?![A-Za-z0-9_$])/);
      if (next >= 0) {
        const at = i + next;
        hits.push({ index: at, name: '$isServer', kind: 'template-prop' });
        i = at + '$isServer'.length;
        continue;
      }
      if (commentAt >= 0 && commentAt < end) {
        const c = s.indexOf('-->', commentAt + 4);
        i = c < 0 || c >= end ? end : Math.min(end, c + 3);
        continue;
      }
      break;
    }
  }
  return hits;
}

const RENDER_HELPERS = ['resolveComponent', 'resolveDynamicComponent', 'resolveDirective', 'withDirectives', 'createRenderer'];

function findRenderHelperHits(src) {
  return findVueImportAndCallHits(src, RENDER_HELPERS);
}

/**
 * VUE022 (H5 √, App x, 小程序 x), read 2026-12-15:
 *   Vue 2 option `el` ("提供一个在页面上已存在的 DOM 元素作为 Vue 实例的挂载目标").
 *   Only top-level `el` keys of the options object passed to `new Vue({ ... })`
 *   (including `new window.Vue(`). `el` elsewhere (data fields, props, plain
 *   config objects, component options) is not flagged, and neither is a
 *   method named el(). An options object passed by variable cannot be
 *   inspected statically and is not flagged.
 */
function findNewVueElHits(src) {
  const s = String(src);
  const masked = stripJsCommentsAndStrings(s);
  const hits = [];
  const re = /\bnew\s+(?:window\s*\.\s*)?Vue\s*\(/g;
  let m;
  while ((m = re.exec(masked))) {
    const obj = skipWsAndComments(s, m.index + m[0].length);
    if (s[obj] !== '{') continue;
    const props = parseTopLevelProps(s, obj);
    if (!props) continue;
    for (const prop of props) {
      if (prop.name === 'el' && prop.kind !== 'method') {
        hits.push({ index: prop.index, name: 'el', kind: 'new-vue-el' });
      }
    }
  }
  return hits;
}

function findVueApiHits(src, opts = {}) {
  const s = String(src);
  const hits = [];
  for (const hit of findVueGlobalApiCalls(s)) {
    if (hit.kind === 'compile') {
      hits.push({ index: hit.index, rule: 'VUE009', name: hit.name, kind: 'vue-compile' });
    } else if (hit.kind === 'nextTick') {
      hits.push({ index: hit.index, rule: 'VUE014', name: hit.name, kind: 'vue-nexttick' });
    } else if (hit.kind === 'extend') {
      hits.push({ index: hit.index, rule: 'VUE015', name: hit.name, kind: 'vue-extend' });
    } else {
      hits.push({ index: hit.index, rule: 'VUE007', name: hit.name, kind: 'vue-global' });
    }
  }
  findVueOptionHits(s, opts, (prop) => {
    if (prop.name === 'directives') {
      hits.push({ index: prop.index, rule: 'VUE007', name: 'directives', kind: 'option' });
    }
    if (prop.name === 'functional' && prop.kind !== 'method' && prop.valueStart != null && isBooleanTrue(s, prop.valueStart)) {
      hits.push({ index: prop.index, rule: 'VUE008', name: 'functional', kind: 'option' });
    }
    if (prop.name === 'template' && prop.kind !== 'method' && prop.valueStart != null && isStringLiteralValue(s, prop.valueStart)) {
      hits.push({ index: prop.index, rule: 'VUE009', name: 'template', kind: 'option' });
    }
    if ((prop.name === 'render' || prop.name === 'renderError') && prop.kind !== 'shorthand') {
      hits.push({ index: prop.index, rule: 'VUE009', name: prop.name, kind: 'option' });
    }
    if (prop.name === 'model' && prop.kind === 'object' && prop.valueStart != null && isVueModelOption(s, prop.valueStart)) {
      hits.push({ index: prop.index, rule: 'VUE011', name: 'model', kind: 'option' });
    }
    if (prop.name === 'inheritAttrs' && prop.kind !== 'method') {
      hits.push({ index: prop.index, rule: 'VUE011', name: 'inheritAttrs', kind: 'option' });
    }
    if ((prop.name === 'activated' || prop.name === 'deactivated') && prop.kind !== 'shorthand') {
      hits.push({ index: prop.index, rule: 'VUE013', name: prop.name, kind: 'option' });
    }
    if (prop.name === 'delimiters' && prop.kind !== 'method' && prop.kind !== 'shorthand') {
      hits.push({ index: prop.index, rule: 'VUE016', name: 'delimiters', kind: 'option' });
    }
    if (prop.name === 'comments' && prop.kind !== 'method' && prop.kind !== 'shorthand' && prop.valueStart != null && isBooleanLiteral(s, prop.valueStart)) {
      hits.push({ index: prop.index, rule: 'VUE019', name: 'comments', kind: 'option' });
    }
  });
  for (const hit of findFunctionalTemplateTags(s)) {
    hits.push({ index: hit.index, rule: 'VUE008', name: hit.name, kind: hit.kind });
  }
  for (const hit of findDefineAsyncComponentHits(s)) {
    hits.push({ index: hit.index, rule: 'VUE010', name: hit.name, kind: hit.kind });
  }
  for (const hit of findInstancePropHits(s)) {
    hits.push({ index: hit.index, rule: 'VUE012', name: hit.name, kind: hit.kind });
  }
  for (const hit of findKeepAliveHookHits(s)) {
    hits.push({ index: hit.index, rule: 'VUE013', name: hit.name, kind: hit.kind });
  }
  for (const hit of findElHits(s)) {
    hits.push({ index: hit.index, rule: 'VUE017', name: hit.name, kind: hit.kind });
  }
  for (const hit of findVueConfigHits(s)) {
    hits.push({ index: hit.index, rule: 'VUE018', name: hit.name, kind: hit.kind });
  }
  for (const hit of findIsServerHits(s)) {
    hits.push({ index: hit.index, rule: 'VUE020', name: hit.name, kind: hit.kind });
  }
  for (const hit of findRenderHelperHits(s)) {
    hits.push({ index: hit.index, rule: 'VUE021', name: hit.name, kind: hit.kind });
  }
  for (const hit of findNewVueElHits(s)) {
    hits.push({ index: hit.index, rule: 'VUE022', name: hit.name, kind: hit.kind });
  }
  hits.sort((a, b) => a.index - b.index || a.rule.localeCompare(b.rule));
  return hits;
}

module.exports = {
  findVueApiHits,
  findVueGlobalApiCalls,
  findFunctionalTemplateTags,
  findDefineAsyncComponentHits,
  findInstancePropHits,
  findKeepAliveHookHits,
  findElHits,
  findVueConfigHits,
  findIsServerHits,
  findRenderHelperHits,
  findNewVueElHits,
};
