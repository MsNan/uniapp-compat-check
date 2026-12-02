'use strict';

const fs = require('fs');
const path = require('path');

/**
 * Official file-naming note (read 2026-12-02): https://uniapp.dcloud.io/matter.html
 * 「vue3 项目，页面或组件目录下，不能使用与 vue、nvue 同名的 js、ts 文件。
 *  小程序端 vue 文件会被编译为同名的 js、json、wxml、wxss 文件，如果存在同名 js、ts 文件，会导致冲突。」
 *
 * Only Vue 3 projects are flagged (explicit vueVersion / vue major / vite-plugin-uni).
 * Official text names vue and nvue, not uvue. .d.ts is not a same-name sibling of foo.vue
 * (basename is foo.d). Detection is case-insensitive because mini-program compiles
 * often run on case-insensitive volumes.
 */

function parseJsonSafe(raw) {
  try {
    return JSON.parse(String(raw));
  } catch {
    return null;
  }
}

function vueMajorFromSpec(spec) {
  if (spec == null) return null;
  const s = String(spec).trim();
  if (!s) return null;
  const cleaned = s
    .replace(/^workspace:[*~]?/, '')
    .replace(/^npm:[^@]*@/, '')
    .replace(/^file:.*$/, '')
    .replace(/^[~^>=<\s]+/, '');
  const m = cleaned.match(/^([0-9]+)/);
  if (!m) return null;
  const n = Number(m[1]);
  if (n === 2 || n === 3) return n;
  return null;
}

function vueVersionFromManifest(data) {
  if (!data || typeof data !== 'object') return null;
  const v = data.vueVersion;
  if (v == 2 || v === '2' || v === 2) return 2;
  if (v == 3 || v === '3' || v === 3) return 3;
  if (typeof v === 'string') {
    const m = v.trim().match(/^([23])/);
    if (m) return Number(m[1]);
  }
  return null;
}

function detectVue3(codeRoot) {
  const manifestPath = ['manifest.json', path.join('src', 'manifest.json')]
    .map((p) => path.join(codeRoot, p))
    .find((p) => {
      try { return fs.existsSync(p) && fs.statSync(p).isFile(); } catch { return false; }
    });
  if (manifestPath) {
    const mf = parseJsonSafe(fs.readFileSync(manifestPath, 'utf8'));
    const fromMf = vueVersionFromManifest(mf);
    if (fromMf === 3) return true;
    if (fromMf === 2) return false;
  }

  const pkgPath = ['package.json', path.join('src', 'package.json')]
    .map((p) => path.join(codeRoot, p))
    .find((p) => {
      try { return fs.existsSync(p) && fs.statSync(p).isFile(); } catch { return false; }
    });
  if (pkgPath) {
    const pkg = parseJsonSafe(fs.readFileSync(pkgPath, 'utf8')) || {};
    const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
    const major = vueMajorFromSpec(deps.vue);
    if (major === 3) return true;
    if (major === 2) return false;
    if (deps['@dcloudio/vite-plugin-uni']) return true;
  }
  return false;
}

function findSameNameJsTs(relPaths) {
  const byDir = new Map();
  for (const rel of relPaths) {
    const posix = String(rel).split(path.sep).join('/');
    const ext = path.posix.extname(posix).toLowerCase();
    const dir = path.posix.dirname(posix);
    const base = path.posix.basename(posix, path.posix.extname(posix));
    if (!byDir.has(dir)) byDir.set(dir, { vue: [], script: [] });
    const g = byDir.get(dir);
    if (ext === '.vue' || ext === '.nvue') g.vue.push({ rel: posix, base });
    else if (ext === '.js' || ext === '.ts') g.script.push({ rel: posix, base });
  }
  const hits = [];
  for (const g of byDir.values()) {
    if (!g.vue.length || !g.script.length) continue;
    for (const s of g.script) {
      const vueFile = g.vue.find((v) => v.base.toLowerCase() === s.base.toLowerCase());
      if (vueFile) hits.push({ file: s.rel, vueFile: vueFile.rel, base: s.base });
    }
  }
  hits.sort((a, b) => a.file.localeCompare(b.file) || a.vueFile.localeCompare(b.vueFile));
  return hits;
}

module.exports = {
  detectVue3,
  findSameNameJsTs,
  vueMajorFromSpec,
  vueVersionFromManifest,
};
