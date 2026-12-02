'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const os = require('os');
const fs = require('fs');
const {
  detectVue3,
  findSameNameJsTs,
  vueMajorFromSpec,
  vueVersionFromManifest,
} = require('../lib/filename');

describe('vue version helpers', () => {
  it('reads major from common npm ranges and manifest vueVersion', () => {
    assert.equal(vueMajorFromSpec('^3.4.21'), 3);
    assert.equal(vueMajorFromSpec('~3.2.0'), 3);
    assert.equal(vueMajorFromSpec('3'), 3);
    assert.equal(vueMajorFromSpec('^2.6.14'), 2);
    assert.equal(vueMajorFromSpec('>=3.0.0'), 3);
    assert.equal(vueVersionFromManifest({ vueVersion: '3' }), 3);
    assert.equal(vueVersionFromManifest({ vueVersion: 3 }), 3);
    assert.equal(vueVersionFromManifest({ vueVersion: '2' }), 2);
    assert.equal(vueVersionFromManifest({}), null);
  });
});

describe('findSameNameJsTs', () => {
  it('flags js/ts siblings of vue/nvue, not helpers or typings', () => {
    const hits = findSameNameJsTs([
      'pages/list/list.vue',
      'pages/list/list.js',
      'pages/list/list-utils.js',
      'pages/list/list.d.ts',
      'components/foo/foo.nvue',
      'components/foo/foo.ts',
      'pages/ok/ok.vue',
    ]);
    assert.deepEqual(hits.map((h) => h.file), ['components/foo/foo.ts', 'pages/list/list.js']);
    assert.equal(hits[0].vueFile, 'components/foo/foo.nvue');
    assert.equal(hits[1].vueFile, 'pages/list/list.vue');
  });

  it('matches names case-insensitively', () => {
    const hits = findSameNameJsTs(['pages/A/List.vue', 'pages/A/list.ts']);
    assert.equal(hits.length, 1);
    assert.equal(hits[0].file, 'pages/A/list.ts');
  });
});

describe('detectVue3', () => {
  function withTemp(files, fn) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'compat-vue3-'));
    try {
      for (const [rel, body] of Object.entries(files)) {
        const full = path.join(dir, rel);
        fs.mkdirSync(path.dirname(full), { recursive: true });
        fs.writeFileSync(full, body);
      }
      return fn(dir);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }

  it('trusts manifest vueVersion, then package vue / vite-plugin-uni', () => {
    assert.equal(withTemp({ 'manifest.json': '{"vueVersion":"3"}' }, detectVue3), true);
    assert.equal(withTemp({ 'manifest.json': '{"vueVersion":"2"}', 'package.json': '{"dependencies":{"vue":"^3.4.0"}}' }, detectVue3), false);
    assert.equal(withTemp({ 'package.json': '{"dependencies":{"vue":"^3.4.0"}}' }, detectVue3), true);
    assert.equal(withTemp({ 'package.json': '{"devDependencies":{"@dcloudio/vite-plugin-uni":"3.0.0"}}' }, detectVue3), true);
    assert.equal(withTemp({ 'package.json': '{"dependencies":{"vue":"^2.6.14"}}' }, detectVue3), false);
    assert.equal(withTemp({ 'package.json': '{}' }, detectVue3), false);
  });
});
