'use strict';

/**
 * Official Vue option: data must be a function that returns the initial object.
 * Source (read 2026-12-01): https://uniapp.dcloud.io/matter.html
 * 「data 属性必须声明为返回一个初始数据对象的函数；否则页面关闭时，数据不会自动销毁，再次打开该页面时，会显示上次数据」
 *
 * Only the component option `data: { ... }` is flagged (the official incorrect example).
 * data() / data: function () / data: () => ({}) / identifier values are not flagged.
 * Nested keys such as props: { data: { type: Object } } are not the option, so they are not flagged.
 */

const VUE_OPTION_KEYS = new Set([
  'name', 'components', 'directives', 'filters', 'mixins', 'extends',
  'provide', 'inject', 'props', 'propsData', 'computed', 'watch', 'methods',
  'template', 'render', 'renderError', 'emits', 'setup', 'expose',
  'inheritAttrs', 'model', 'delimiters', 'comments', 'functional',
  'beforeCreate', 'created', 'beforeMount', 'mounted', 'beforeUpdate',
  'updated', 'activated', 'deactivated', 'beforeUnmount', 'unmounted',
  'beforeDestroy', 'destroyed', 'errorCaptured', 'renderTracked',
  'renderTriggered', 'serverPrefetch',
  'onInit', 'onLoad', 'onShow', 'onReady', 'onHide', 'onUnload', 'onResize',
  'onPullDownRefresh', 'onReachBottom', 'onTabItemTap', 'onShareAppMessage',
  'onPageScroll', 'onNavigationBarButtonTap', 'onBackPress',
  'onNavigationBarSearchInputChanged', 'onNavigationBarSearchInputConfirmed',
  'onNavigationBarSearchInputClicked', 'onShareTimeline', 'onAddToFavorites',
  'onShareChat', 'onPageShow', 'onPageHide', 'onLaunch', 'onError',
  'onUniNViewMessage', 'onUnhandledRejection', 'onPageNotFound',
  'onThemeChange', 'onLastPageBackPress', 'onExit',
]);

function skipWs(s, i) {
  while (i < s.length && /\s/.test(s[i])) i++;
  return i;
}

function startsWithWord(s, i, word) {
  if (s.slice(i, i + word.length) !== word) return false;
  const next = s[i + word.length];
  if (next && /[A-Za-z0-9_$]/.test(next)) return false;
  return true;
}

function skipLineComment(s, i) {
  while (i < s.length && s[i] !== '\n') i++;
  return i;
}

function skipBlockComment(s, i) {
  i += 2;
  while (i < s.length && !(s[i] === '*' && s[i + 1] === '/')) i++;
  return Math.min(s.length, i + 2);
}

function skipString(s, i) {
  const q = s[i];
  if (q !== "'" && q !== '"' && q !== '`') return i;
  i++;
  while (i < s.length && s[i] !== q) {
    if (s[i] === '\\') {
      i += 2;
      continue;
    }
    if (q === '`' && s[i] === '$' && s[i + 1] === '{') {
      i += 2;
      let depth = 1;
      while (i < s.length && depth > 0) {
        if (s[i] === '/' && s[i + 1] === '/') {
          i = skipLineComment(s, i);
          continue;
        }
        if (s[i] === '/' && s[i + 1] === '*') {
          i = skipBlockComment(s, i);
          continue;
        }
        if (s[i] === "'" || s[i] === '"' || s[i] === '`') {
          const next = skipString(s, i);
          if (next === i) {
            i++;
            continue;
          }
          i = next;
          continue;
        }
        if (s[i] === '{') depth++;
        else if (s[i] === '}') depth--;
        if (depth === 0) {
          i++;
          break;
        }
        i++;
      }
      continue;
    }
    i++;
  }
  if (s[i] === q) i++;
  return i;
}

function skipWsAndComments(s, i) {
  for (;;) {
    i = skipWs(s, i);
    if (s[i] === '/' && s[i + 1] === '/') {
      i = skipLineComment(s, i);
      continue;
    }
    if (s[i] === '/' && s[i + 1] === '*') {
      i = skipBlockComment(s, i);
      continue;
    }
    return i;
  }
}

const PAIRS = { '(': ')', '{': '}', '[': ']', '<': '>' };

function skipBalanced(s, i) {
  const open = s[i];
  const close = PAIRS[open];
  if (!close) return null;
  const stack = [close];
  i++;
  while (i < s.length && stack.length) {
    const c = s[i];
    if (c === '/' && s[i + 1] === '/') {
      i = skipLineComment(s, i);
      continue;
    }
    if (c === '/' && s[i + 1] === '*') {
      i = skipBlockComment(s, i);
      continue;
    }
    if (c === "'" || c === '"' || c === '`') {
      i = skipString(s, i);
      continue;
    }
    const top = stack[stack.length - 1];
    if (c === '(' || c === '{' || c === '[') {
      stack.push(PAIRS[c]);
      i++;
      continue;
    }
    if (c === ')' || c === '}' || c === ']') {
      if (c !== top) return null;
      stack.pop();
      i++;
      continue;
    }
    // Only treat < > as a pair when we already opened a generic (top-level skipBalanced('<')).
    if (open === '<' || top === '>') {
      if (c === '<') {
        stack.push('>');
        i++;
        continue;
      }
      if (c === '>') {
        if (top !== '>') return null;
        stack.pop();
        i++;
        continue;
      }
    }
    i++;
  }
  return stack.length ? null : i;
}

function skipIdent(s, i) {
  if (!/[A-Za-z_$]/.test(s[i])) return i;
  i++;
  while (i < s.length && /[A-Za-z0-9_$]/.test(s[i])) i++;
  return i;
}

/**
 * After `export default`, skip defineComponent( / Vue.extend( so we land on the options object.
 */
function skipLeadingCallToObject(s, i) {
  i = skipWsAndComments(s, i);
  if (s[i] === '{') return i;
  if (s[i] === '(') {
    const inner = skipWsAndComments(s, i + 1);
    if (s[inner] === '{') return inner;
    return i;
  }
  if (!/[A-Za-z_$]/.test(s[i])) return i;
  let j = skipIdent(s, i);
  j = skipWsAndComments(s, j);
  while (s[j] === '.') {
    j = skipWsAndComments(s, j + 1);
    if (!/[A-Za-z_$]/.test(s[j])) return i;
    j = skipIdent(s, j);
    j = skipWsAndComments(s, j);
  }
  if (s[j] === '<') {
    const end = skipBalanced(s, j);
    if (!end) return i;
    j = skipWsAndComments(s, end);
  }
  if (s[j] !== '(') return i;
  const inner = skipWsAndComments(s, j + 1);
  if (s[inner] === '{') return inner;
  return i;
}

function readKey(s, i) {
  i = skipWsAndComments(s, i);
  if (s[i] === "'" || s[i] === '"') {
    const q = s[i];
    const start = i + 1;
    i = skipString(s, i);
    return { name: s.slice(start, i - 1), end: i };
  }
  if (s[i] === '[') {
    const end = skipBalanced(s, i);
    if (!end) return null;
    return { name: null, end, computed: true };
  }
  if (!/[A-Za-z_$]/.test(s[i])) return null;
  const start = i;
  i = skipIdent(s, i);
  return { name: s.slice(start, i), end: i };
}

function skipType(s, i) {
  i = skipWsAndComments(s, i);
  if (s[i] === '{') {
    const end = skipBalanced(s, i);
    return end == null ? i : end;
  }
  if (s[i] === '(') {
    const end = skipBalanced(s, i);
    if (!end) return i;
    i = skipWsAndComments(s, end);
    if (s.slice(i, i + 2) === '=>') {
      return skipType(s, i + 2);
    }
    return i;
  }
  // ident / qualified / generics / unions — stop before { of a function body or , or }
  while (i < s.length) {
    i = skipWsAndComments(s, i);
    if (!s[i] || s[i] === '{' || s[i] === ',' || s[i] === '}' || s[i] === ')' || s[i] === ';') break;
    if (s[i] === '<' || s[i] === '(' || s[i] === '[') {
      const end = skipBalanced(s, i);
      if (!end) {
        i++;
        continue;
      }
      i = end;
      continue;
    }
    if (/[A-Za-z0-9_$.|&]/.test(s[i])) {
      i++;
      continue;
    }
    break;
  }
  return i;
}

function isObjectLiteralValue(s, valueStart) {
  let i = skipWsAndComments(s, valueStart);
  return s[i] === '{';
}

function parseTopLevelProps(s, objStart) {
  if (s[objStart] !== '{') return null;
  const props = [];
  let i = objStart + 1;
  while (i < s.length) {
    i = skipWsAndComments(s, i);
    if (s[i] === '}') return props;
    if (s[i] === ',') {
      i++;
      continue;
    }
    if (s.slice(i, i + 3) === '...') {
      i += 3;
      i = skipWsAndComments(s, i);
      if (s[i] === '(' || s[i] === '{' || s[i] === '[') {
        const end = skipBalanced(s, i);
        if (!end) return null;
        i = end;
      } else {
        i = skipIdent(s, i);
        i = skipWsAndComments(s, i);
        while (s[i] === '.') {
          i = skipWsAndComments(s, i + 1);
          i = skipIdent(s, i);
          i = skipWsAndComments(s, i);
        }
        if (s[i] === '(') {
          const end = skipBalanced(s, i);
          if (!end) return null;
          i = end;
        }
      }
      continue;
    }

    let kind = 'key';
    if (startsWithWord(s, i, 'async')) {
      kind = 'method';
      i = skipWsAndComments(s, i + 5);
    } else if (startsWithWord(s, i, 'get') || startsWithWord(s, i, 'set')) {
      const word = startsWithWord(s, i, 'get') ? 'get' : 'set';
      const after = skipWsAndComments(s, i + word.length);
      if (/[A-Za-z_$'"[]/.test(s[after])) {
        kind = 'method';
        i = after;
      }
    }

    const key = readKey(s, i);
    if (!key) return null;
    const keyIndex = i;
    i = skipWsAndComments(s, key.end);

    // data?<T>(...) or data?(...) or data!: or data:
    let optional = false;
    if (s[i] === '?' || s[i] === '!') {
      optional = s[i] === '?';
      i = skipWsAndComments(s, i + 1);
    }
    if (s[i] === '<') {
      const end = skipBalanced(s, i);
      if (!end) return null;
      i = skipWsAndComments(s, end);
    }
    if (s[i] === '(') {
      // method shorthand, including data(): Type { return {} }
      const end = skipBalanced(s, i);
      if (!end) return null;
      i = skipWsAndComments(s, end);
      if (s[i] === ':') i = skipType(s, i + 1);
      i = skipWsAndComments(s, i);
      if (s[i] === '{') {
        const body = skipBalanced(s, i);
        if (!body) return null;
        i = body;
      }
      props.push({ name: key.name, kind: 'method', index: keyIndex, optional });
      continue;
    }
    if (s[i] === ':') {
      const valueStart = i + 1;
      const obj = isObjectLiteralValue(s, valueStart);
      props.push({
        name: key.name,
        kind: obj ? 'object' : (kind === 'method' ? 'method' : 'value'),
        index: keyIndex,
        valueStart,
        optional,
      });
      // skip the value
      let v = skipWsAndComments(s, valueStart);
      if (startsWithWord(s, v, 'async')) v = skipWsAndComments(s, v + 5);
      if (startsWithWord(s, v, 'function')) {
        v = skipWsAndComments(s, v + 8);
        if (s[v] === '*') v = skipWsAndComments(s, v + 1);
        if (/[A-Za-z_$]/.test(s[v])) v = skipIdent(s, v);
        v = skipWsAndComments(s, v);
        if (s[v] === '<') {
          const end = skipBalanced(s, v);
          if (!end) return null;
          v = skipWsAndComments(s, end);
        }
        if (s[v] === '(') {
          const end = skipBalanced(s, v);
          if (!end) return null;
          v = skipWsAndComments(s, end);
        }
        if (s[v] === ':') v = skipType(s, v + 1);
        v = skipWsAndComments(s, v);
        if (s[v] === '{') {
          const end = skipBalanced(s, v);
          if (!end) return null;
          i = end;
        } else {
          i = v;
        }
        continue;
      }
      if (s[v] === '(' || s[v] === '{' || s[v] === '[' || s[v] === '<' ) {
        const end = skipBalanced(s, v);
        if (!end) return null;
        i = end;
        // arrow: () => ({}) or () => { return {} }
        i = skipWsAndComments(s, i);
        if (s.slice(i, i + 2) === '=>') {
          i = skipWsAndComments(s, i + 2);
          if (s[i] === '{' || s[i] === '(' || s[i] === '[' ) {
            const body = skipBalanced(s, i);
            if (!body) return null;
            i = body;
          } else {
            // () => ident or expression until comma/brace
            while (i < s.length && s[i] !== ',' && s[i] !== '}' && s[i] !== ';') {
              if (s[i] === '/' && s[i + 1] === '/') {
                i = skipLineComment(s, i);
                continue;
              }
              if (s[i] === '/' && s[i + 1] === '*') {
                i = skipBlockComment(s, i);
                continue;
              }
              if (s[i] === "'" || s[i] === '"' || s[i] === '`') {
                i = skipString(s, i);
                continue;
              }
              if (s[i] === '(' || s[i] === '{' || s[i] === '[') {
                const body = skipBalanced(s, i);
                if (!body) return null;
                i = body;
                continue;
              }
              i++;
            }
          }
        }
        continue;
      }
      // identifier / literal / call / arrow
      while (i < s.length && s[v] && true) {
        // just skip until comma or } at depth 0 of this object — use a lightweight walk from v
        break;
      }
      i = v;
      let depth = 0;
      while (i < s.length) {
        const c = s[i];
        if (c === '/' && s[i + 1] === '/') {
          i = skipLineComment(s, i);
          continue;
        }
        if (c === '/' && s[i + 1] === '*') {
          i = skipBlockComment(s, i);
          continue;
        }
        if (c === "'" || c === '"' || c === '`') {
          i = skipString(s, i);
          continue;
        }
        if (c === '(' || c === '{' || c === '[') {
          depth++;
          i++;
          continue;
        }
        if (c === ')' || c === '}' || c === ']') {
          if (depth === 0) break;
          depth--;
          i++;
          continue;
        }
        if ((c === ',' || c === '}') && depth === 0) break;
        i++;
      }
      continue;
    }
    // method-like without colon already handled; bare key shorthand
    props.push({ name: key.name, kind: 'shorthand', index: keyIndex });
  }
  return null;
}

function findOptionObjectStarts(s) {
  const { stripJsCommentsAndStrings } = require('./strip');
  const masked = stripJsCommentsAndStrings(s);
  const starts = [];
  const seen = new Set();

  const add = (index, via) => {
    if (index == null || s[index] !== '{') return;
    if (seen.has(index)) {
      const existing = starts.find((x) => x.index === index);
      if (existing && existing.via === 'export-default' && via !== 'export-default') existing.via = via;
      return;
    }
    seen.add(index);
    starts.push({ index, via });
  };

  const reDefault = /\bexport\s+default\b/g;
  let m;
  while ((m = reDefault.exec(masked))) {
    const obj = skipLeadingCallToObject(s, m.index + m[0].length);
    add(obj, 'export-default');
  }

  const reCall = /\b(?:defineComponent|defineCustomElement)\s*(?:<[^>]*>\s*)?\(/g;
  while ((m = reCall.exec(masked))) {
    const inner = skipWsAndComments(s, m.index + m[0].length);
    add(inner, 'defineComponent');
  }

  const reExtend = /\bVue\s*\.\s*extend\s*\(/g;
  while ((m = reExtend.exec(masked))) {
    const inner = skipWsAndComments(s, m.index + m[0].length);
    add(inner, 'vue-extend');
  }

  const reComp = /\bVue\s*\.\s*component\s*\(/g;
  while ((m = reComp.exec(masked))) {
    let i = skipWsAndComments(s, m.index + m[0].length);
    // skip first argument (name)
    if (s[i] === "'" || s[i] === '"') i = skipString(s, i);
    else if (/[A-Za-z_$]/.test(s[i])) i = skipIdent(s, i);
    i = skipWsAndComments(s, i);
    if (s[i] === ',') i = skipWsAndComments(s, i + 1);
    add(i, 'vue-component');
  }

  return starts;
}

/**
 * Find Vue component options that set `data` to an object literal.
 * `inVueSfc` true: any such option in a .vue/.nvue/.uvue script is flagged.
 * Otherwise only flag when the object is clearly a Vue component
 * (defineComponent / Vue.extend / Vue.component, or export default that also
 * has another Vue option such as methods / onLoad).
 */
function findObjectLiteralDataOptions(src, opts = {}) {
  const s = String(src);
  const inVueSfc = !!opts.inVueSfc;
  const hits = [];
  const starts = findOptionObjectStarts(s);
  for (const start of starts) {
    const props = parseTopLevelProps(s, start.index);
    if (!props) continue;
    const dataProp = props.find((p) => p.name === 'data' && p.kind === 'object' && !p.optional);
    if (!dataProp) continue;
    const explicitVue = start.via === 'defineComponent'
      || start.via === 'vue-extend'
      || start.via === 'vue-component';
    if (!inVueSfc && !explicitVue) {
      const otherVue = props.some((p) => p.name && p.name !== 'data' && VUE_OPTION_KEYS.has(p.name));
      if (!otherVue) continue;
    }
    hits.push({ index: dataProp.index });
  }
  return hits;
}

module.exports = {
  skipBalanced,  VUE_OPTION_KEYS,
  findObjectLiteralDataOptions,
  findOptionObjectStarts,
  parseTopLevelProps,
  skipWsAndComments,
  startsWithWord,
};
