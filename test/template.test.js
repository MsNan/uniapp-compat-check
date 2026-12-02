'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { findWxAttrMustaches, findTemplateRanges } = require('../lib/template');

describe('findWxAttrMustaches', () => {
  it('flags the official WeChat-style attribute example, not text interpolation', () => {
    const src = [
      '<template>',
      '  <view id="item-{{id}}"></view>',
      "  <image src='{{url}}'></image>",
      '  <text>{{ title }}</text>',
      '  <view :id="\'item-\' + id"></view>',
      '</template>',
    ].join('\n');
    const hits = findWxAttrMustaches(src);
    assert.equal(hits.length, 2, JSON.stringify(hits));
    assert.equal(hits[0].text, '{{id}}');
    assert.equal(hits[0].attr, 'id');
    assert.equal(hits[1].text, '{{url}}');
    assert.equal(hits[1].attr, 'src');
  });

  it('skips comments, script/style, v-pre, and Vue directive values', () => {
    const src = [
      '<template>',
      '  <!-- <view id="item-{{id}}"></view> -->',
      '  <view v-pre id="item-{{id}}"></view>',
      '  <view :title="\'item-{{id}}\'"></view>',
      '  <view v-bind:id="\'item-{{id}}\'"></view>',
      '  <view @click="onTap">{{ id }}</view>',
      '</template>',
      '<script>',
      'const demo = \'<view id="item-{{id}}"></view>\';',
      '</script>',
      '<style>',
      '.x { content: "{{id}}"; }',
      '</style>',
    ].join('\n');
    const hits = findWxAttrMustaches(src);
    assert.equal(hits.length, 0, JSON.stringify(hits));
  });

  it('handles nested template tags and unquoted values', () => {
    const src = [
      '<template>',
      '  <template v-if="ok">',
      '    <view class="item-{{id}}"></view>',
      '  </template>',
      '  <image src={{url}} />',
      '</template>',
    ].join('\n');
    const hits = findWxAttrMustaches(src);
    assert.ok(hits.some((h) => h.attr === 'class' && h.text === '{{id}}'), JSON.stringify(hits));
    assert.ok(hits.some((h) => h.attr === 'src' && h.text === '{{url}}'), JSON.stringify(hits));
  });

  it('finds a single top-level template range', () => {
    const src = '<style></style>\n<template>\n  <view />\n</template>\n<script></script>';
    const ranges = findTemplateRanges(src);
    assert.equal(ranges.length, 1);
    assert.ok(src.slice(ranges[0].start, ranges[0].end).includes('<view'));
  });
});
