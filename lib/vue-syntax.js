'use strict';

/**
 * Official Vue API compatibility (read 2026-12-05):
 * - Vue 2: https://uniapp.dcloud.io/tutorial/vue-api.html
 * - Vue 3: https://uniapp.dcloud.io/tutorial/vue3-api.html
 *
 * Directives:
 *   v-once / v-pre: H5 √, App √, 小程序 x
 *   v-cloak:        H5 √, App x, 小程序 x
 *   v-is (Vue 3):   H5 √, App x, 小程序 x
 * Built-in components / special attribute:
 *   component / is: H5 √, App √ (is must be a string), 小程序 x
 *   transition / transition-group / keep-alive: H5 √, App x, 小程序 x
 *
 * Only opening tags and attributes inside <template> are flagged.
 * Comments, <script>/<style>, uni-transition and other similarly named
 * custom components are not flagged. Teleport is not encoded: Vue 3 docs
 * say WeChat / Alipay / JD support it from a listed version.
 */

const { findTemplateRanges } = require('./template');

const DIRECTIVE_MP_UNSUPPORTED = new Set(['v-once', 'v-pre']);

const BUILTIN_TAGS = {
  component: 'component',
  Component: 'component',
  transition: 'transition',
  Transition: 'transition',
  'transition-group': 'transition-group',
  TransitionGroup: 'transition-group',
  'keep-alive': 'keep-alive',
  KeepAlive: 'keep-alive',
};

function isH5OnlyDirective(name) {
  return name === 'v-cloak' || name === 'v-is' || name.startsWith('v-is:');
}

function isDynamicIsAttr(name) {
  return name === 'is' || name === ':is' || name === 'v-bind:is';
}

function findVueSyntaxHits(src) {
  const s = String(src);
  const hits = [];
  for (const range of findTemplateRanges(s)) {
    let i = range.start;
    const end = range.end;
    while (i < end) {
      if (s.startsWith('<!--', i)) {
        const c = s.indexOf('-->', i + 4);
        i = c < 0 || c >= end ? end : Math.min(end, c + 3);
        continue;
      }
      if (s[i] !== '<') {
        i++;
        continue;
      }
      if (s.startsWith('</', i) || s.startsWith('<!', i) || s.startsWith('<?', i)) {
        const gt = s.indexOf('>', i + 2);
        i = gt < 0 || gt >= end ? end : gt + 1;
        continue;
      }
      const tagStart = i;
      i++;
      const nameStart = i;
      while (i < end && /[A-Za-z0-9._:-]/.test(s[i])) i++;
      const tagName = s.slice(nameStart, i);
      const builtin = BUILTIN_TAGS[tagName] || null;
      if (builtin) {
        hits.push({ index: tagStart, kind: 'builtin', name: builtin, text: '<' + tagName + '>' });
      }
      while (i < end) {
        while (i < end && /\s/.test(s[i])) i++;
        if (i >= end) break;
        if (s[i] === '>') {
          i++;
          break;
        }
        if (s[i] === '/' && s[i + 1] === '>') {
          i += 2;
          break;
        }
        const attrStart = i;
        while (i < end && !/[\s=/>]/.test(s[i])) i++;
        const attr = s.slice(attrStart, i);
        while (i < end && /\s/.test(s[i])) i++;
        if (s[i] === '=') {
          i++;
          while (i < end && /\s/.test(s[i])) i++;
          if (s[i] === '"' || s[i] === "'") {
            const q = s[i];
            i++;
            while (i < end && s[i] !== q) i++;
            if (s[i] === q) i++;
          } else {
            while (i < end && !/[\s>]/.test(s[i])) i++;
          }
        }
        if (!attr) continue;
        if (DIRECTIVE_MP_UNSUPPORTED.has(attr)) {
          hits.push({ index: attrStart, kind: 'directive-mp', name: attr, text: attr });
        } else if (isH5OnlyDirective(attr)) {
          hits.push({
            index: attrStart,
            kind: 'directive-h5',
            name: attr.startsWith('v-is') ? 'v-is' : attr,
            text: attr,
          });
        } else if (isDynamicIsAttr(attr) && !builtin) {
          hits.push({ index: attrStart, kind: 'is-attr', name: 'is', text: attr });
        }
      }
    }
  }
  return hits;
}

module.exports = { findVueSyntaxHits, isDynamicIsAttr, isH5OnlyDirective };
