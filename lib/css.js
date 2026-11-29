'use strict';

/**
 * CSS helpers for official uni-app matter.html rules:
 * - non-H5 does not support the * selector
 * - body type selector should be page on non-H5
 * - url(//...) is the file protocol on App
 *
 * Comment stripping is length-preserving so offsets still match the original file.
 */

function stripCssComments(s) {
  const out = [];
  let i = 0;
  const n = s.length;
  while (i < n) {
    const c = s[i];
    if (c === '"' || c === "'") {
      const q = c;
      out[i] = c;
      i++;
      while (i < n) {
        out[i] = s[i];
        if (s[i] === '\\' && i + 1 < n) {
          out[i + 1] = s[i + 1];
          i += 2;
          continue;
        }
        if (s[i] === q) { i++; break; }
        i++;
      }
      continue;
    }
    if (c === '/' && s[i + 1] === '*') {
      out[i] = ' ';
      out[i + 1] = ' ';
      i += 2;
      while (i < n) {
        if (s[i] === '*' && s[i + 1] === '/') {
          out[i] = ' ';
          out[i + 1] = ' ';
          i += 2;
          break;
        }
        out[i] = s[i] === '\n' ? '\n' : ' ';
        i++;
      }
      continue;
    }
    if (c === '/' && s[i + 1] === '/') {
      const prev = i === 0 ? '\n' : s[i - 1];
      if (prev === '\n' || prev === '\r' || /\s/.test(prev) || prev === '{' || prev === '}' || prev === ';') {
        out[i] = ' ';
        out[i + 1] = ' ';
        i += 2;
        while (i < n && s[i] !== '\n') {
          out[i] = ' ';
          i++;
        }
        continue;
      }
    }
    out[i] = c;
    i++;
  }
  // fill any holes from sparse assignment
  for (let j = 0; j < n; j++) if (out[j] === undefined) out[j] = s[j];
  return out.join('');
}

function findStyleRanges(vueSrc) {
  const ranges = [];
  const re = /<style\b([^>]*)>/gi;
  const src = String(vueSrc);
  let m;
  while ((m = re.exec(src))) {
    const attrs = m[1] || '';
    if (/\bsrc\s*=/.test(attrs)) {
      re.lastIndex = m.index + m[0].length;
      continue;
    }
    const start = m.index + m[0].length;
    const close = src.slice(start).search(/<\/style\s*>/i);
    const end = close === -1 ? src.length : start + close;
    ranges.push({ start, end, attrs });
    re.lastIndex = end;
  }
  return ranges;
}

function forEachSelector(css, onSelector) {
  let i = 0;
  let selStart = 0;
  let inStr = null;
  const n = css.length;
  while (i < n) {
    const c = css[i];
    if (inStr) {
      if (c === '\\') { i += 2; continue; }
      if (c === inStr) inStr = null;
      i++;
      continue;
    }
    if (c === '"' || c === "'") { inStr = c; i++; continue; }
    if (c === '{') {
      const selector = css.slice(selStart, i);
      const trimmed = selector.trim();
      if (trimmed && !trimmed.startsWith('@')) onSelector(selector, selStart);
      selStart = i + 1;
      i++;
      continue;
    }
    if (c === '}') {
      selStart = i + 1;
      i++;
      continue;
    }
    if (c === ';') {
      selStart = i + 1;
      i++;
      continue;
    }
    i++;
  }
}

function walkSelectorTokens(selector, onIndex) {
  let i = 0;
  const s = selector;
  const n = s.length;
  let inStr = null;
  let attrDepth = 0;
  let inNth = false;
  let nthParen = 0;
  while (i < n) {
    const c = s[i];
    if (inStr) {
      if (c === '\\') { i += 2; continue; }
      if (c === inStr) inStr = null;
      i++;
      continue;
    }
    if (c === '"' || c === "'") { inStr = c; i++; continue; }
    if (c === '[') { attrDepth++; i++; continue; }
    if (c === ']' && attrDepth) { attrDepth--; i++; continue; }
    if (attrDepth) { i++; continue; }

    if (!inNth && c === '(') {
      const before = s.slice(0, i).replace(/\s+$/, '');
      if (/:(nth-(?:last-)?(?:child|of-type))$/i.test(before)) {
        inNth = true;
        nthParen = 1;
        i++;
        continue;
      }
    }
    if (inNth) {
      if (c === '(') nthParen++;
      else if (c === ')') {
        nthParen--;
        if (nthParen <= 0) inNth = false;
      }
      i++;
      continue;
    }

    onIndex(i);
    i++;
  }
}

function findUniversalSelectors(css) {
  const hits = [];
  forEachSelector(css, (selector, selStart) => {
    walkSelectorTokens(selector, (i) => {
      if (selector[i] === '*') hits.push(selStart + i);
    });
  });
  return hits;
}

function findBodySelectors(css) {
  const hits = [];
  forEachSelector(css, (selector, selStart) => {
    walkSelectorTokens(selector, (i) => {
      if (selector.slice(i, i + 4).toLowerCase() !== 'body') return;
      const before = i === 0 ? ' ' : selector[i - 1];
      const after = i + 4 >= selector.length ? ' ' : selector[i + 4];
      if (before === '.' || before === '#' || before === '@' || before === '-' || /[A-Za-z0-9_]/.test(before)) return;
      if (/[A-Za-z0-9_-]/.test(after)) return;
      hits.push(selStart + i);
    });
  });
  return hits;
}

function findProtocolRelativeUrls(css) {
  const hits = [];
  const re = /url\s*\(\s*(['"]?)\s*(\/\/[^'"\s)]+)\1\s*\)/gi;
  let m;
  while ((m = re.exec(css))) {
    hits.push({ index: m.index, text: m[0], url: m[2] });
  }
  return hits;
}

module.exports = {
  stripCssComments,
  findStyleRanges,
  forEachSelector,
  findUniversalSelectors,
  findBodySelectors,
  findProtocolRelativeUrls,
};
