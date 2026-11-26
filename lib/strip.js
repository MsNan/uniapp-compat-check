'use strict';

/** Replace comments and string literals with spaces, keeping line breaks and indexes. */
function stripJsCommentsAndStrings(src) {
  const s = String(src);
  const out = new Array(s.length);
  let i = 0;
  const n = s.length;
  while (i < n) {
    const c = s[i];
    const c2 = s[i + 1];
    if (c === '/' && c2 === '/') {
      while (i < n && s[i] !== '\n') { out[i] = ' '; i++; }
      continue;
    }
    if (c === '/' && c2 === '*') {
      out[i] = ' '; out[i + 1] = ' ';
      i += 2;
      while (i < n && !(s[i] === '*' && s[i + 1] === '/')) {
        out[i] = s[i] === '\n' ? '\n' : ' ';
        i++;
      }
      if (i < n) { out[i] = ' '; i++; }
      if (i < n) { out[i] = ' '; i++; }
      continue;
    }
    if (c === '"' || c === "'" || c === '`') {
      const q = c;
      out[i] = ' ';
      i++;
      while (i < n) {
        if (s[i] === '\\') {
          out[i] = ' ';
          i++;
          if (i < n) { out[i] = s[i] === '\n' ? '\n' : ' '; i++; }
          continue;
        }
        if (q === '`' && s[i] === '$' && s[i + 1] === '{') {
          out[i] = ' '; out[i + 1] = ' ';
          i += 2;
          let depth = 1;
          while (i < n && depth > 0) {
            if (s[i] === '"' || s[i] === "'" || s[i] === '`') {
              const iq = s[i];
              out[i] = ' '; i++;
              while (i < n && s[i] !== iq) {
                if (s[i] === '\\') {
                  out[i] = ' '; i++;
                  if (i < n) { out[i] = s[i] === '\n' ? '\n' : ' '; i++; }
                  continue;
                }
                out[i] = s[i] === '\n' ? '\n' : ' ';
                i++;
              }
              if (i < n) { out[i] = ' '; i++; }
              continue;
            }
            if (s[i] === '/' && s[i + 1] === '/') {
              while (i < n && s[i] !== '\n') { out[i] = ' '; i++; }
              continue;
            }
            if (s[i] === '/' && s[i + 1] === '*') {
              out[i] = ' '; out[i + 1] = ' '; i += 2;
              while (i < n && !(s[i] === '*' && s[i + 1] === '/')) {
                out[i] = s[i] === '\n' ? '\n' : ' ';
                i++;
              }
              if (i < n) { out[i] = ' '; i++; }
              if (i < n) { out[i] = ' '; i++; }
              continue;
            }
            if (s[i] === '{') depth++;
            else if (s[i] === '}') depth--;
            if (depth === 0) break;
            out[i] = s[i];
            i++;
          }
          continue;
        }
        if (s[i] === q) { out[i] = ' '; i++; break; }
        out[i] = s[i] === '\n' ? '\n' : ' ';
        i++;
      }
      continue;
    }
    out[i] = c;
    i++;
  }
  return out.join('');
}

function findScriptRanges(vueSrc) {
  const ranges = [];
  const re = /<script\b([^>]*)>/gi;
  let m;
  const src = String(vueSrc);
  while ((m = re.exec(src))) {
    const attrs = m[1] || '';
    const start = m.index + m[0].length;
    const close = src.slice(start).search(/<\/script\s*>/i);
    const end = close === -1 ? src.length : start + close;
    const lang = /\blang\s*=\s*['"]([^'"]+)['"]/i.exec(attrs);
    const moduleName = /\bmodule\s*=\s*['"]([^'"]+)['"]/i.exec(attrs);
    ranges.push({
      start,
      end,
      attrs,
      lang: lang ? lang[1].toLowerCase() : '',
      module: moduleName ? moduleName[1] : '',
      renderjs: /\blang\s*=\s*['"]renderjs['"]/i.test(attrs),
    });
    re.lastIndex = end;
  }
  return ranges;
}

function isPropertyAccess(code, index) {
  let i = index - 1;
  while (i >= 0 && /[ \t]/.test(code[i])) i--;
  return i >= 0 && code[i] === '.';
}

function precededByTypeof(code, index) {
  let i = index - 1;
  while (i >= 0 && /[ \t]/.test(code[i])) i--;
  const word = 'typeof';
  if (i + 1 < word.length) return false;
  const from = i - word.length + 1;
  if (code.slice(from, i + 1) !== word) return false;
  const before = from === 0 ? '' : code[from - 1];
  return from === 0 || !/[A-Za-z0-9_$]/.test(before);
}

function findIdent(code, name) {
  const hits = [];
  const re = new RegExp(`(?<![A-Za-z0-9_\\$])${name}(?![A-Za-z0-9_\\$])`, 'g');
  let m;
  while ((m = re.exec(code))) {
    if (isPropertyAccess(code, m.index)) continue;
    hits.push({ index: m.index, name: m[0] });
  }
  return hits;
}

module.exports = {
  stripJsCommentsAndStrings,
  findScriptRanges,
  isPropertyAccess,
  precededByTypeof,
  findIdent,
};
