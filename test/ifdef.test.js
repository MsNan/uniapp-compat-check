'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { compileCondition, analyzeIfdef, satisfiable, parseDirectiveLine } = require('../lib/ifdef');
const { NONWEB_TARGETS, MP_TARGETS, APP_TARGETS } = require('../lib/platforms');

describe('directive lines', () => {
  it('parses js, css and template comment forms', () => {
    assert.deepEqual(parseDirectiveLine('// #ifdef H5'), { kind: 'ifdef', rest: 'H5' });
    assert.deepEqual(parseDirectiveLine('  /* #ifdef H5 */'), { kind: 'ifdef', rest: 'H5' });
    assert.deepEqual(parseDirectiveLine('<!-- #ifdef H5 -->'), { kind: 'ifdef', rest: 'H5' });
    assert.deepEqual(parseDirectiveLine('//#ifndef MP-WEIXIN'), { kind: 'ifndef', rest: 'MP-WEIXIN' });
    assert.deepEqual(parseDirectiveLine('// #endif'), { kind: 'endif', rest: '' });
    assert.equal(parseDirectiveLine('const x = 1;'), null);
  });
});

describe('expression eval', () => {
  it('treats #ifdef H5 as web-only', () => {
    const c = compileCondition('ifdef', 'H5');
    const stack = [c];
    assert.equal(satisfiable(stack, ['web']), true);
    assert.equal(satisfiable(stack, NONWEB_TARGETS), false);
  });

  it('treats #ifdef WEB the same as H5', () => {
    const stack = [compileCondition('ifdef', 'WEB')];
    assert.equal(satisfiable(stack, ['web']), true);
    assert.equal(satisfiable(stack, NONWEB_TARGETS), false);
  });

  it('treats #ifdef H5 || MP-WEIXIN as both web and MP', () => {
    const stack = [compileCondition('ifdef', 'H5 || MP-WEIXIN')];
    assert.equal(satisfiable(stack, ['web']), true);
    assert.equal(satisfiable(stack, MP_TARGETS), true);
    assert.equal(satisfiable(stack, APP_TARGETS), false);
  });

  it('treats #ifdef APP-PLUS as app-only', () => {
    const stack = [compileCondition('ifdef', 'APP-PLUS')];
    assert.equal(satisfiable(stack, ['web']), false);
    assert.equal(satisfiable(stack, MP_TARGETS), false);
    assert.equal(satisfiable(stack, APP_TARGETS), true);
  });

  it('treats #ifndef MP as not MP but still non-web (App)', () => {
    const stack = [compileCondition('ifndef', 'MP')];
    assert.equal(satisfiable(stack, MP_TARGETS), false);
    assert.equal(satisfiable(stack, ['web']), true);
    assert.equal(satisfiable(stack, APP_TARGETS), true);
  });

  it('supports && and ! and uniVersion', () => {
    const stack = [compileCondition('ifdef', 'APP && !VUE3-VAPOR')];
    assert.equal(satisfiable(stack, APP_TARGETS), true);
    assert.equal(satisfiable(stack, ['web']), false);
    const ver = [compileCondition('ifdef', 'uniVersion > 3.9')];
    assert.equal(satisfiable(ver, ['web']), true);
    assert.equal(satisfiable(ver, NONWEB_TARGETS), true);
  });

  it('unknown platform: ifdef never takes effect, ifndef always does', () => {
    const ifdef = [compileCondition('ifdef', 'MP_WEIXIN')];
    assert.equal(satisfiable(ifdef, ['web']), false);
    assert.equal(satisfiable(ifdef, MP_TARGETS), false);
    const ifndef = [compileCondition('ifndef', 'MP_WEIXIN')];
    assert.equal(satisfiable(ifndef, ['web']), true);
    assert.equal(satisfiable(ifndef, MP_TARGETS), true);
  });
});

describe('analyzeIfdef', () => {
  it('reports unclosed and extra endif', () => {
    const a = analyzeIfdef('// #ifdef H5\nconst a = 1;\n', 'a.js');
    assert.equal(a.findings.some((f) => f.id === 'IFDEF001' && /没有对应的 #endif/.test(f.message)), true);
    const b = analyzeIfdef('const a = 1;\n// #endif\n', 'b.js');
    assert.equal(b.findings.some((f) => f.id === 'IFDEF001' && /没有对应的 #ifdef/.test(f.message)), true);
  });

  it('reports unknown platform names as IFDEF002', () => {
    const a = analyzeIfdef('// #ifdef MP_WEIXIN\nconst a = 1;\n// #endif\n', 'a.js');
    assert.equal(a.findings.some((f) => f.id === 'IFDEF002'), true);
  });

  it('nests stacks so inner H5 is web-only', () => {
    const src = [
      '// #ifdef H5 || MP-WEIXIN',
      'const both = 1;',
      '// #ifdef H5',
      'const only = 1;',
      '// #endif',
      '// #endif',
      'const all = 1;',
      '',
    ].join('\n');
    const { regions, findings } = analyzeIfdef(src, 'a.js');
    assert.equal(findings.length, 0);
    const inner = regions.find((r) => src.slice(r.start, r.end).includes('const only'));
    const mid = regions.find((r) => src.slice(r.start, r.end).includes('const both'));
    const outer = regions.find((r) => src.slice(r.start, r.end).includes('const all'));
    assert.ok(inner && mid && outer);
    assert.equal(satisfiable(inner.stack, NONWEB_TARGETS), false);
    assert.equal(satisfiable(mid.stack, MP_TARGETS), true);
    assert.equal(outer.stack.length, 0);
  });
});
