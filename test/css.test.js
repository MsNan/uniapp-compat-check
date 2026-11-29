'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  stripCssComments,
  findStyleRanges,
  findUniversalSelectors,
  findBodySelectors,
  findProtocolRelativeUrls,
} = require('../lib/css');

describe('stripCssComments', () => {
  it('preserves length and keeps newlines', () => {
    const src = '/* star * and body */\n.body { color: red; }\n';
    const out = stripCssComments(src);
    assert.equal(out.length, src.length);
    assert.equal(out.includes('\n'), true);
    assert.equal(out.includes('star'), false);
    assert.match(out, /\.body \{ color: red; \}/);
  });

  it('does not treat http:// or url(// as a line comment', () => {
    const src = '.a { background: url(//cdn.example.com/a.png); }\n.b { /* x */ }';
    const out = stripCssComments(src);
    assert.match(out, /url\(\/\/cdn\.example\.com\/a\.png\)/);
  });
});

describe('findStyleRanges', () => {
  it('finds style blocks and skips style src=', () => {
    const src = [
      '<template><view/></template>',
      '<style scoped>',
      '* { margin: 0; }',
      '</style>',
      '<style src="./ext.css"></style>',
    ].join('\n');
    const ranges = findStyleRanges(src);
    assert.equal(ranges.length, 1);
    assert.match(src.slice(ranges[0].start, ranges[0].end), /\* \{ margin: 0; \}/);
  });
});

describe('findUniversalSelectors', () => {
  it('flags *, *.class, descendant and :is(*)', () => {
    const css = [
      '* { margin: 0; }',
      '*.box { }',
      'view * text { }',
      ':is(*) { }',
    ].join('\n');
    const hits = findUniversalSelectors(css);
    assert.equal(hits.length, 4, JSON.stringify(hits));
  });

  it('does not flag [class*="foo"], comments, or property math', () => {
    const raw = [
      '/* * { margin: 0; } */',
      '.item[class*="foo"] { color: red; }',
      '.row { width: 10px * 2; }',
      'li:nth-child(2n * 1) { }',
      '.ok { content: "*"; }',
    ].join('\n');
    const css = stripCssComments(raw);
    const hits = findUniversalSelectors(css);
    assert.equal(hits.length, 0, JSON.stringify(hits));
  });
});

describe('findBodySelectors', () => {
  it('flags body, BODY, html body, body.dark', () => {
    const css = [
      'body { margin: 0; }',
      'BODY { }',
      'html body .wrap { }',
      'body.dark { }',
    ].join('\n');
    const hits = findBodySelectors(css);
    assert.equal(hits.length, 4, JSON.stringify(hits));
  });

  it('does not flag .body, #body, tbody, or somebody', () => {
    const css = [
      '.body, #body { }',
      'tbody td { }',
      '.somebody { }',
    ].join('\n');
    const hits = findBodySelectors(css);
    assert.equal(hits.length, 0, JSON.stringify(hits));
  });
});

describe('findProtocolRelativeUrls', () => {
  it('flags url(//), url("//") and @import url(//)', () => {
    const css = [
      '.a { background: url(//cdn.example.com/a.png); }',
      '.b { background-image: url("//cdn.example.com/b.png"); }',
      "@import url('//fonts.example.com/x.css');",
    ].join('\n');
    const hits = findProtocolRelativeUrls(css);
    assert.equal(hits.length, 3, JSON.stringify(hits));
  });

  it('does not flag https, http, or root-relative paths', () => {
    const css = [
      '.a { background: url(https://cdn.example.com/a.png); }',
      '.b { background: url(http://cdn.example.com/b.png); }',
      '.c { background: url(/static/c.png); }',
      '.d { background: url("./d.png"); }',
      '.e { background: url("//not-closed"; }',
    ].join('\n');
    const hits = findProtocolRelativeUrls(css);
    assert.equal(hits.length, 0, JSON.stringify(hits));
  });
});
