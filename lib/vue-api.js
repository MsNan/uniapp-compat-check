'use strict';

/**
 * Official Vue API compatibility for script-level global APIs and options
 * (read 2026-12-06):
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
 *
 * defineComponent is listed as H5-only in the Vue 3 table, but official
 * uni-app Vue 3 templates use it everywhere; this tool does not flag it.
 * Vue.nextTick / this.$nextTick and Vue 3 v-text (table typo risk vs Vue 2)
 * are also left unencoded.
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
  return currentName === 'functional' || currentName === 'template' || currentName === 'render' || currentName === 'renderError';
}

function isStringLiteralValue(s, valueStart) {
  const i = skipWsAndComments(s, valueStart);
  return s[i] === "'" || s[i] === '"' || s[i] === '`';
}

function isBooleanTrue(s, valueStart) {
  const i = skipWsAndComments(s, valueStart);
  return startsWithWord(s, i, 'true');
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
  const re = /\bVue\s*\.\s*(filter|directive|compile)\s*\(/g;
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

function findDefineAsyncComponentHits(src) {
  const s = String(src);
  const masked = stripJsCommentsAndStrings(s);
  const hits = [];
  const seen = new Set();
  const add = (index, kind) => {
    if (seen.has(index)) return;
    seen.add(index);
    hits.push({ index, name: 'defineAsyncComponent', kind });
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
      const names = parseImportedNames(s.slice(i + 1, close));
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
      if (names.includes('defineAsyncComponent')) add(start, 'import');
      continue;
    }
    if (s[i] !== '{') continue;
    const close = s.indexOf('}', i);
    if (close < 0) continue;
    const names = parseImportedNames(s.slice(i + 1, close));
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
    if (names.includes('defineAsyncComponent')) add(start, 'import');
  }

  const call = /\bdefineAsyncComponent\s*\(/g;
  while ((m = call.exec(masked))) add(m.index, 'call');
  return hits;
}

function findVueApiHits(src, opts = {}) {
  const s = String(src);
  const hits = [];
  for (const hit of findVueGlobalApiCalls(s)) {
    if (hit.kind === 'compile') {
      hits.push({ index: hit.index, rule: 'VUE009', name: hit.name, kind: 'vue-compile' });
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
  });
  for (const hit of findFunctionalTemplateTags(s)) {
    hits.push({ index: hit.index, rule: 'VUE008', name: hit.name, kind: hit.kind });
  }
  for (const hit of findDefineAsyncComponentHits(s)) {
    hits.push({ index: hit.index, rule: 'VUE010', name: hit.name, kind: hit.kind });
  }
  hits.sort((a, b) => a.index - b.index || a.rule.localeCompare(b.rule));
  return hits;
}

module.exports = {
  findVueApiHits,
  findVueGlobalApiCalls,
  findFunctionalTemplateTags,
  findDefineAsyncComponentHits,
};
