'use strict';

/**
 * Official Vue/mini-program note (read 2026-12-02): https://uniapp.dcloud.io/matter.html
 * 「在微信小程序端，uni-app 将数据绑定功能委托给 Vue……不支持微信小程序的数据绑定写法」
 * Official incorrect example: <view id="item-{{id}}"></view>
 * Official fix: <view v-bind:id="'item-' + id "></view>
 *
 * Only static HTML/mini-program attributes in <template> are flagged.
 * Text interpolation {{ title }}, comments, <script>/<style>, and Vue
 * bindings (:id / v-bind / @click / v-if …) are not flagged.
 * Tags with v-pre keep mustaches as literal text, so they are skipped.
 */

function findTemplateRanges(src) {
  const s = String(src);
  const ranges = [];
  const reOpen = /<template\b[^>]*>/gi;
  let m;
  while ((m = reOpen.exec(s))) {
    if (ranges.some((r) => m.index >= r.tagStart && m.index < r.endClose)) continue;
    const start = m.index + m[0].length;
    let depth = 1;
    let j = start;
    let end = s.length;
    let endClose = s.length;
    while (j < s.length && depth > 0) {
      if (s.startsWith('<!--', j)) {
        const c = s.indexOf('-->', j + 4);
        j = c < 0 ? s.length : c + 3;
        continue;
      }
      const rest = s.slice(j);
      const openIdx = rest.search(/<template\b/i);
      const closeIdx = rest.search(/<\/template\s*>/i);
      if (closeIdx < 0) {
        end = s.length;
        endClose = s.length;
        depth = 0;
        break;
      }
      if (openIdx >= 0 && openIdx < closeIdx) {
        const tagEnd = rest.indexOf('>', openIdx);
        if (tagEnd < 0) {
          end = s.length;
          endClose = s.length;
          depth = 0;
          break;
        }
        depth++;
        j += tagEnd + 1;
        continue;
      }
      const closeMatch = rest.slice(closeIdx).match(/<\/template\s*>/i);
      const closeLen = closeMatch ? closeMatch[0].length : 11;
      depth--;
      if (depth === 0) {
        end = j + closeIdx;
        endClose = end + closeLen;
        reOpen.lastIndex = endClose;
        break;
      }
      j += closeIdx + closeLen;
    }
    ranges.push({ start, end, tagStart: m.index, endClose });
  }
  return ranges;
}

function isVueDirectiveName(name) {
  const n = String(name || '');
  return n.startsWith(':')
    || n.startsWith('@')
    || n.startsWith('#')
    || n.startsWith('v-')
    || n.startsWith('v_');
}

function findWxAttrMustaches(src) {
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
      i++; // skip <
      while (i < end && /[A-Za-z0-9._:-]/.test(s[i])) i++;
      let vPre = false;
      const attrHits = [];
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
        const nameStart = i;
        while (i < end && !/[\s=/>]/.test(s[i])) i++;
        const name = s.slice(nameStart, i);
        if (name === 'v-pre') vPre = true;
        while (i < end && /\s/.test(s[i])) i++;
        if (s[i] !== '=') continue;
        i++;
        while (i < end && /\s/.test(s[i])) i++;
        let valStart;
        let valEnd;
        if (s[i] === '"' || s[i] === "'") {
          const q = s[i];
          valStart = i + 1;
          i++;
          while (i < end && s[i] !== q) i++;
          valEnd = i;
          if (s[i] === q) i++;
        } else {
          valStart = i;
          while (i < end && !/[\s>]/.test(s[i])) i++;
          valEnd = i;
        }
        if (isVueDirectiveName(name)) continue;
        const val = s.slice(valStart, valEnd);
        const at = val.indexOf('{{');
        if (at >= 0) {
          const close = val.indexOf('}}', at);
          const snippet = close >= 0 ? val.slice(at, close + 2) : val.slice(at, at + 8);
          attrHits.push({ index: valStart + at, text: snippet, attr: name });
        }
      }
      if (!vPre) hits.push(...attrHits);
    }
  }
  return hits;
}

module.exports = { findTemplateRanges, findWxAttrMustaches, isVueDirectiveName };
