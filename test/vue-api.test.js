'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { findVueApiHits } = require('../lib/vue-api');

function byRule(hits, rule) {
  return hits.filter((h) => h.rule === rule);
}

describe('findVueApiHits', () => {
  it('flags Vue.filter / Vue.directive / directives, not filters or pipe filters', () => {
    const src = [
      "<template><view>{{ title | cap }}</view></template>",
      "<script>",
      "Vue.filter('cap', (v) => v);",
      "Vue.directive('focus', {});",
      "export default {",
      "  directives: { focus: {} },",
      "  filters: { cap(v) { return v } },",
      "  data() { return { title: 'x' } },",
      "};",
      "</script>",
    ].join('\n');
    const hits = findVueApiHits(src, { inVueSfc: true });
    const v7 = byRule(hits, 'VUE007');
    assert.equal(v7.filter((h) => h.name === 'Vue.filter').length, 1, JSON.stringify(hits));
    assert.equal(v7.filter((h) => h.name === 'Vue.directive').length, 1);
    assert.equal(v7.filter((h) => h.name === 'directives').length, 1);
    assert.equal(v7.some((h) => h.name === 'filters' || /cap/.test(h.name)), false);
  });

  it('does not flag Vue.filter in comments or strings', () => {
    const src = [
      'const s = "Vue.filter(\'nope\', (v) => v)";',
      "// Vue.filter('nope', (v) => v);",
      "/* Vue.directive('nope', {}); */",
    ].join('\n');
    assert.deepEqual(findVueApiHits(src, { inVueSfc: false }), []);
  });

  it('flags functional: true and <template functional>, not false or method names', () => {
    const src = [
      "<template functional lang=\"wxml\">",
      "  <view />",
      "</template>",
      "<script>",
      "export default {",
      "  functional: true,",
      "  methods: { functional() { return false } },",
      "};",
      "</script>",
      "<template>",
      "  <!-- <template functional><view /></template> -->",
      "</template>",
    ].join('\n');
    const hits = byRule(findVueApiHits(src, { inVueSfc: true }), 'VUE008');
    assert.ok(hits.some((h) => h.kind === 'option'), JSON.stringify(hits));
    assert.ok(hits.some((h) => h.kind === 'template-attr'), JSON.stringify(hits));
    const srcFalse = "export default { functional: false, data() { return {} } }";
    assert.equal(byRule(findVueApiHits(srcFalse, { inVueSfc: true }), 'VUE008').length, 0);
  });

  it('flags string template, render, Vue.compile, not SFC <template> or variable template', () => {
    const src = [
      "<template><view>{{ title }}</view></template>",
      "<script>",
      "Vue.compile('<view></view>');",
      "export default {",
      "  template: '<view>{{ title }}</view>',",
      "  render(h) { return h('view') },",
      "  renderError(h) { return h('view') },",
      "  data() { return { title: 'x' } },",
      "};",
      "</script>",
    ].join('\n');
    const hits = byRule(findVueApiHits(src, { inVueSfc: true }), 'VUE009');
    assert.ok(hits.some((h) => h.kind === 'vue-compile'), JSON.stringify(hits));
    assert.ok(hits.some((h) => h.name === 'template'), JSON.stringify(hits));
    assert.ok(hits.some((h) => h.name === 'render'), JSON.stringify(hits));
    assert.ok(hits.some((h) => h.name === 'renderError'), JSON.stringify(hits));

    const variable = "export default { template: compiled, data() { return {} } }";
    assert.equal(byRule(findVueApiHits(variable, { inVueSfc: true }), 'VUE009').length, 0);
  });

  it('flags defineAsyncComponent import and call, not defineComponent', () => {
    const src = [
      "import { defineAsyncComponent, defineComponent } from 'vue';",
      "const { defineAsyncComponent: dac } = require('vue');",
      "const Comp = defineAsyncComponent(() => import('./x.vue'));",
      "export default defineComponent({ data() { return {} } });",
    ].join('\n');
    const hits = byRule(findVueApiHits(src, { inVueSfc: false }), 'VUE010');
    assert.ok(hits.some((h) => h.kind === 'import'), JSON.stringify(hits));
    assert.ok(hits.some((h) => h.kind === 'call'), JSON.stringify(hits));
    assert.equal(hits.every((h) => h.name === 'defineAsyncComponent'), true);
    const onlyDc = "import { defineComponent } from 'vue';\nexport default defineComponent({ data() { return {} } });";
    assert.equal(byRule(findVueApiHits(onlyDc, { inVueSfc: false }), 'VUE010').length, 0);
  });

  it('does not flag a non-Vue config object with a directives key', () => {
    const src = "export default { directives: { a: 1 }, timeout: 3 };";
    assert.equal(byRule(findVueApiHits(src, { inVueSfc: false }), 'VUE007').length, 0);
  });
});
