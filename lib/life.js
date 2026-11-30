'use strict';

/**
 * Official uni-app application + page lifecycle hooks for the Composition API.
 * Sources (read 2026-11-30):
 * - https://uniapp.dcloud.net.cn/tutorial/vue3-composition-api.html
 *   「从 vue 包内导入并使用基础的组合式API……从 @dcloudio/uni-app 包内导入 uni-app 应用生命周期及页面的生命周期。」
 *   组件中页面显示隐藏为 onPageShow / onPageHide。
 * - https://uniapp.dcloud.net.cn/tutorial/vue-composition-api.html（Vue2：基础 API 从 @vue/composition-api 导入，生命周期同样从 @dcloudio/uni-app）
 * - https://uniapp.dcloud.net.cn/tutorial/page.html 页面生命周期表
 * - https://uniapp.dcloud.net.cn/collocation/App.html 应用生命周期表
 *
 * Vue 自身的 onMounted / onUnmounted / onErrorCaptured 等不在此列，不会报。
 */
const UNI_LIFE_HOOKS = new Set([
  'onInit',
  'onLoad',
  'onShow',
  'onReady',
  'onHide',
  'onUnload',
  'onResize',
  'onPullDownRefresh',
  'onReachBottom',
  'onTabItemTap',
  'onShareAppMessage',
  'onPageScroll',
  'onNavigationBarButtonTap',
  'onBackPress',
  'onNavigationBarSearchInputChanged',
  'onNavigationBarSearchInputConfirmed',
  'onNavigationBarSearchInputClicked',
  'onShareTimeline',
  'onAddToFavorites',
  'onShareChat',
  'onPageShow',
  'onPageHide',
  'onLaunch',
  'onError',
  'onUniNViewMessage',
  'onUnhandledRejection',
  'onPageNotFound',
  'onThemeChange',
  'onLastPageBackPress',
  'onExit',
]);

function isVueLikePackage(spec) {
  if (!spec) return false;
  return spec === 'vue'
    || spec.startsWith('vue/')
    || spec === '@vue/composition-api'
    || spec.startsWith('@vue/composition-api/');
}

function parseImportedNames(inner) {
  const text = String(inner)
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\/\/[^\n]*/g, ' ');
  const names = [];
  for (const part of text.split(',')) {
    const s = part.trim();
    if (!s) continue;
    if (/^type\s+/.test(s)) continue;
    const m = s.match(/^([A-Za-z_$][\w$]*)(?:\s+as\s+[A-Za-z_$][\w$]*)?$/);
    if (m) names.push(m[1]);
  }
  return names;
}

function skipWs(s, i) {
  while (i < s.length && /\s/.test(s[i])) i++;
  return i;
}

function parseString(s, i) {
  const q = s[i];
  if (q !== "'" && q !== '"' && q !== '`') return null;
  i++;
  let out = '';
  while (i < s.length && s[i] !== q) {
    if (s[i] === '\\') {
      if (i + 1 < s.length) {
        out += s[i + 1];
        i += 2;
        continue;
      }
      break;
    }
    if (q === '`' && s[i] === '$' && s[i + 1] === '{') return null;
    out += s[i++];
  }
  if (s[i] !== q) return null;
  return { value: out, end: i + 1 };
}

function parseBraceList(s, i) {
  if (s[i] !== '{') return null;
  const start = i;
  let depth = 1;
  i++;
  while (i < s.length && depth) {
    const c = s[i];
    if (c === '"' || c === "'" || c === '`') {
      const str = parseString(s, i);
      if (!str) return null;
      i = str.end;
      continue;
    }
    if (c === '/' && s[i + 1] === '/') {
      while (i < s.length && s[i] !== '\n') i++;
      continue;
    }
    if (c === '/' && s[i + 1] === '*') {
      i += 2;
      while (i < s.length && !(s[i] === '*' && s[i + 1] === '/')) i++;
      i = Math.min(s.length, i + 2);
      continue;
    }
    if (c === '{') depth++;
    else if (c === '}') depth--;
    if (depth === 0) break;
    i++;
  }
  if (s[i] !== '}') return null;
  return { names: parseImportedNames(s.slice(start + 1, i)), end: i + 1, start };
}

function startsWithWord(s, i, word) {
  if (s.slice(i, i + word.length) !== word) return false;
  const next = s[i + word.length];
  if (next && /[A-Za-z0-9_$]/.test(next)) return false;
  return true;
}

/**
 * Find uni-app lifecycle hooks imported (or re-exported) from vue / @vue/composition-api.
 * `index` points at the start of `import` / `export` / `const|let|var`.
 * Comments and string literals are ignored for the keyword, so a quoted example will not match.
 */
function findWrongLifeImports(src) {
  const { stripJsCommentsAndStrings } = require('./strip');
  const s = String(src);
  const masked = stripJsCommentsAndStrings(s);
  const hits = [];

  const kw = /\b(?:import|export|const|let|var)\b/g;
  let m;
  while ((m = kw.exec(masked))) {
    const start = m.index;
    const kind = m[0];
    let i = skipWs(s, start + kind.length);

    if (kind === 'import' || kind === 'export') {
      if (kind === 'import' && startsWithWord(s, i, 'type')) {
        const afterType = skipWs(s, i + 4);
        if (s[afterType] === '{') {
          continue;
        }
      }
      if (s[i] !== '{') continue;
      const list = parseBraceList(s, i);
      if (!list) continue;
      i = skipWs(s, list.end);
      if (!startsWithWord(s, i, 'from')) continue;
      i = skipWs(s, i + 4);
      const str = parseString(s, i);
      if (!str || !isVueLikePackage(str.value)) continue;
      const hooks = list.names.filter((n) => UNI_LIFE_HOOKS.has(n));
      if (hooks.length) hits.push({ index: start, pkg: str.value, names: hooks });
      continue;
    }

    // const { onLoad } = require('vue')
    if (s[i] !== '{') continue;
    const list = parseBraceList(s, i);
    if (!list) continue;
    i = skipWs(s, list.end);
    if (s[i] !== '=') continue;
    i = skipWs(s, i + 1);
    if (!startsWithWord(s, i, 'require')) continue;
    i = skipWs(s, i + 7);
    if (s[i] !== '(') continue;
    i = skipWs(s, i + 1);
    const str = parseString(s, i);
    if (!str || !isVueLikePackage(str.value)) continue;
    const hooks = list.names.filter((n) => UNI_LIFE_HOOKS.has(n));
    if (hooks.length) hits.push({ index: start, pkg: str.value, names: hooks });
  }
  return hits;
}

module.exports = { UNI_LIFE_HOOKS, isVueLikePackage, parseImportedNames, findWrongLifeImports };
