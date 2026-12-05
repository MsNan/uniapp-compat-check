'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { findVueSyntaxHits } = require('../lib/vue-syntax');

describe('findVueSyntaxHits', () => {
  it('flags official unsupported directives and built-in components in template', () => {
    const src = [
      '<template>',
      '  <view v-once>{{ title }}</view>',
      '  <view v-pre>raw</view>',
      '  <view v-cloak></view>',
      '  <view v-is="Foo"></view>',
      '  <component :is="comp"></component>',
      '  <view :is="comp"></view>',
      '  <transition name="fade"><view /></transition>',
      '  <transition-group name="list"><view /></transition-group>',
      '  <keep-alive><comp /></keep-alive>',
      '  <KeepAlive><comp /></KeepAlive>',
      '  <TransitionGroup><view /></TransitionGroup>',
      '</template>',
    ].join('\n');
    const hits = findVueSyntaxHits(src);
    const by = (kind, name) => hits.filter((h) => h.kind === kind && h.name === name);
    assert.equal(by('directive-mp', 'v-once').length, 1, JSON.stringify(hits));
    assert.equal(by('directive-mp', 'v-pre').length, 1);
    assert.equal(by('directive-h5', 'v-cloak').length, 1);
    assert.equal(by('directive-h5', 'v-is').length, 1);
    assert.equal(by('builtin', 'component').length, 1);
    assert.equal(by('is-attr', 'is').length, 1, 'component :is should not also be is-attr');
    assert.equal(by('builtin', 'transition').length, 1);
    assert.equal(by('builtin', 'transition-group').length, 2);
    assert.equal(by('builtin', 'keep-alive').length, 2);
  });

  it('skips comments, script/style, similarly named custom components, and is-xxx props', () => {
    const src = [
      '<template>',
      '  <!-- <keep-alive><view v-once /></keep-alive> -->',
      '  <uni-transition name="fade"></uni-transition>',
      '  <my-component :isActive="ok" is-preview="1"></my-component>',
      '  <view :is-preview="ok"></view>',
      '</template>',
      '<script>',
      "const demo = '<keep-alive><view v-once>{{x}}</view></keep-alive>';",
      '</script>',
      '<style>',
      '.box { transition: all .2s; }',
      '</style>',
    ].join('\n');
    const hits = findVueSyntaxHits(src);
    assert.equal(hits.length, 0, JSON.stringify(hits));
  });

  it('does not flag closing tags alone or component-like custom names', () => {
    const src = [
      '<template>',
      '  <components />',
      '  <keep-alive-box />',
      '  </keep-alive>',
      '</template>',
    ].join('\n');
    const hits = findVueSyntaxHits(src);
    assert.equal(hits.length, 0, JSON.stringify(hits));
  });
});
