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

  it('flags model option and inheritAttrs, not v-model or data.model', () => {
    const src = [
      "<template><view v-model=\"title\"></view></template>",
      "<script>",
      "export default {",
      "  model: { prop: 'title', event: 'change' },",
      "  inheritAttrs: false,",
      "  data() { return { title: 'x', model: { prop: 'nope' } } },",
      "};",
      "</script>",
    ].join('\n');
    const hits = byRule(findVueApiHits(src, { inVueSfc: true }), 'VUE011');
    assert.ok(hits.some((h) => h.name === 'model'), JSON.stringify(hits));
    assert.ok(hits.some((h) => h.name === 'inheritAttrs'), JSON.stringify(hits));
    const noShape = "export default { model: { foo: 1 }, data() { return {} } }";
    assert.equal(byRule(findVueApiHits(noShape, { inVueSfc: true }), 'VUE011').length, 0);
    const lone = "export default { model: { prop: 'x', event: 'y' }, timeout: 3 };";
    assert.equal(byRule(findVueApiHits(lone, { inVueSfc: false }), 'VUE011').length, 0);
  });

  it('flags $attrs / $listeners in script and template, not comments or $nextTick', () => {
    const src = [
      "<template>",
      "  <view v-bind=\"$attrs\" v-on=\"$listeners\"></view>",
      "  <!-- v-bind=\"$attrs\" -->",
      "</template>",
      "<script>",
      "export default {",
      "  mounted() {",
      "    console.log(this.$attrs, this.$listeners);",
      "    this.$nextTick(() => {});",
      "  },",
      "};",
      "</script>",
    ].join('\n');
    const hits = byRule(findVueApiHits(src, { inVueSfc: true }), 'VUE012');
    assert.ok(hits.some((h) => h.name === '$attrs' && h.kind === 'template-prop'), JSON.stringify(hits));
    assert.ok(hits.some((h) => h.name === '$listeners' && h.kind === 'template-prop'), JSON.stringify(hits));
    assert.ok(hits.some((h) => h.name === '$attrs' && h.kind === 'script-prop'), JSON.stringify(hits));
    assert.ok(hits.some((h) => h.name === '$listeners' && h.kind === 'script-prop'), JSON.stringify(hits));
    assert.equal(hits.filter((h) => h.kind === 'template-prop').length, 2, JSON.stringify(hits));
    assert.equal(hits.some((h) => /nextTick/.test(h.name)), false);
    const quoted = 'const s = "this.$attrs";\n// this.$listeners';
    assert.equal(byRule(findVueApiHits(quoted, { inVueSfc: false }), 'VUE012').length, 0);
  });

  it('flags activated / onActivated, not methods.activated or attribute text', () => {
    const src = [
      "<template><view data-status=\"activated\"></view></template>",
      "<script>",
      "import { onActivated, onDeactivated, onMounted } from 'vue';",
      "export default {",
      "  activated() {},",
      "  deactivated() {},",
      "  methods: { activated() { return 1 } },",
      "  mounted() { onActivated(() => {}); },",
      "};",
      "</script>",
    ].join('\n');
    const hits = byRule(findVueApiHits(src, { inVueSfc: true }), 'VUE013');
    assert.ok(hits.some((h) => h.name === 'activated' && h.kind === 'option'), JSON.stringify(hits));
    assert.ok(hits.some((h) => h.name === 'deactivated' && h.kind === 'option'), JSON.stringify(hits));
    assert.ok(hits.some((h) => h.name === 'onActivated' && h.kind === 'import'), JSON.stringify(hits));
    assert.ok(hits.some((h) => h.name === 'onDeactivated' && h.kind === 'import'), JSON.stringify(hits));
    assert.ok(hits.some((h) => h.name === 'onActivated' && h.kind === 'call'), JSON.stringify(hits));
    assert.equal(hits.some((h) => h.name === 'onMounted'), false);
  });

  it('flags Vue.nextTick, not this.$nextTick or imported nextTick', () => {
    const src = [
      "import { nextTick } from 'vue';",
      "Vue.nextTick(() => {});",
      "export default {",
      "  mounted() {",
      "    this.$nextTick(() => {});",
      "    nextTick(() => {});",
      "  },",
      "};",
    ].join('\n');
    const hits = byRule(findVueApiHits(src, { inVueSfc: true }), 'VUE014');
    assert.equal(hits.length, 1, JSON.stringify(hits));
    assert.equal(hits[0].name, 'Vue.nextTick');
    const commented = "// Vue.nextTick(() => {});\nconst s = \"Vue.nextTick(() => {})\";";
    assert.equal(byRule(findVueApiHits(commented, { inVueSfc: false }), 'VUE014').length, 0);
  });

  it('flags Vue.extend, not the extends option or comments', () => {
    const src = [
      "const Ctor = Vue.extend({ data() { return {} } });",
      "export default {",
      "  extends: Base,",
      "  data() { return {} },",
      "};",
    ].join('\n');
    const hits = byRule(findVueApiHits(src, { inVueSfc: true }), 'VUE015');
    assert.equal(hits.length, 1, JSON.stringify(hits));
    assert.equal(hits[0].name, 'Vue.extend');
    const commented = '// Vue.extend({})\nconst s = "Vue.extend({})";';
    assert.equal(byRule(findVueApiHits(commented, { inVueSfc: false }), 'VUE015').length, 0);
  });

  it('flags the delimiters option, not a method named delimiters', () => {
    const src = [
      "export default {",
      "  delimiters: ['[[', ']]'],",
      "  data() { return {} },",
      "  methods: { delimiters() { return 1 } },",
      "};",
    ].join('\n');
    const hits = byRule(findVueApiHits(src, { inVueSfc: true }), 'VUE016');
    assert.equal(hits.length, 1, JSON.stringify(hits));
    assert.equal(hits[0].name, 'delimiters');
    const methodOnly = 'export default { delimiters() {}, data() { return {} } };';
    assert.equal(byRule(findVueApiHits(methodOnly, { inVueSfc: true }), 'VUE016').length, 0);
    const lone = 'export default { delimiters: [1, 2] };';
    assert.equal(byRule(findVueApiHits(lone, { inVueSfc: false }), 'VUE016').length, 0);
  });

  it('flags .$el in script and $el in template, not a bare $el variable or $element', () => {
    const src = [
      "<template>",
      "  <view>{{ $el }}</view>",
      "  <!-- {{ $el }} -->",
      "</template>",
      "<script>",
      "export default {",
      "  mounted() {",
      "    this.$el.style.display = 'none';",
      "    this?.$el;",
      "    const $el = 1;",
      "    this.$element = 2;",
      "  },",
      "};",
      "</script>",
    ].join('\n');
    const hits = byRule(findVueApiHits(src, { inVueSfc: true }), 'VUE017');
    assert.equal(hits.filter((h) => h.kind === 'template-prop').length, 1, JSON.stringify(hits));
    assert.equal(hits.filter((h) => h.kind === 'script-prop').length, 2, JSON.stringify(hits));
    const quoted = 'const s = "this.$el";\n// this.$el';
    assert.equal(byRule(findVueApiHits(quoted, { inVueSfc: false }), 'VUE017').length, 0);
  });

  it('flags Vue.config.devtools / keyCodes / performance, not other Vue.config keys', () => {
    const src = [
      "import Vue from 'vue';",
      "Vue.config.productionTip = false;",
      "Vue.config.devtools = true;",
      "Vue.config.keyCodes = { f1: 112 };",
      "Vue.config.performance = true;",
      "app.config.performance = true;",
      "// Vue.config.devtools = true",
      "const s = 'Vue.config.keyCodes';",
    ].join('\n');
    const hits = byRule(findVueApiHits(src, { inVueSfc: false }), 'VUE018');
    assert.deepEqual(hits.map((h) => h.name), ['Vue.config.devtools', 'Vue.config.keyCodes', 'Vue.config.performance'], JSON.stringify(hits));
  });

  it('flags a boolean comments option, not a comments array or method', () => {
    const src = [
      "export default {",
      "  comments: true,",
      "  data() { return { comments: [] } },",
      "};",
    ].join('\n');
    const hits = byRule(findVueApiHits(src, { inVueSfc: true }), 'VUE019');
    assert.equal(hits.length, 1, JSON.stringify(hits));
    const off = "export default { comments: false, data() { return {} } };";
    assert.equal(byRule(findVueApiHits(off, { inVueSfc: true }), 'VUE019').length, 1);
    const list = "export default { comments: [], name: 'Article' };";
    assert.equal(byRule(findVueApiHits(list, { inVueSfc: true }), 'VUE019').length, 0);
    const method = "export default { comments() {}, data() { return {} } };";
    assert.equal(byRule(findVueApiHits(method, { inVueSfc: true }), 'VUE019').length, 0);
  });

  it('flags .$isServer in script and $isServer in template, not a bare $isServer variable', () => {
    const src = [
      "<template>",
      '  <view v-if="$isServer"></view>',
      "  <!-- $isServer -->",
      "</template>",
      "<script>",
      "export default {",
      "  mounted() {",
      "    if (this.$isServer) {}",
      "    const $isServer = 1;",
      "  },",
      "};",
      "<\/script>",
    ].join('\n');
    const hits = byRule(findVueApiHits(src, { inVueSfc: true }), 'VUE020');
    assert.equal(hits.filter((h) => h.kind === 'template-prop').length, 1, JSON.stringify(hits));
    assert.equal(hits.filter((h) => h.kind === 'script-prop').length, 1, JSON.stringify(hits));
    const quoted = 'const s = "this.$isServer";\n// this.$isServer';
    assert.equal(byRule(findVueApiHits(quoted, { inVueSfc: false }), 'VUE020').length, 0);
  });

  it('flags Vue 3 render helpers imported from vue or called, not h', () => {
    const src = [
      "import { resolveComponent, h } from 'vue';",
      "const vnode = resolveDynamicComponent('x');",
      "withDirectives(vnode, []);",
      "createRenderer({});",
      "resolveDirective('focus');",
    ].join('\n');
    const hits = byRule(findVueApiHits(src, { inVueSfc: false }), 'VUE021');
    const names = hits.map((h) => h.name).sort();
    assert.deepEqual(names, ['createRenderer', 'resolveComponent', 'resolveDirective', 'resolveDynamicComponent', 'withDirectives'], JSON.stringify(hits));
  });

  it('flags the el option only inside new Vue({ ... })', () => {
    const src = [
      "import Vue from 'vue';",
      "const a = new Vue({ el: '#app', data() { return { el: 1 } } });",
      "const b = new Vue({ ...App, el });",
      "new window.Vue({ 'el': '#root' });",
      "// const c = new Vue({ el: '#comment' });",
      "const text = \"new Vue({ el: '#string' })\";",
      "const config = { el: '#config' };",
      "const d = new Vue({ methods: { el() {} } });",
      "const options = { el: '#var' };",
      "const e = new Vue(options);",
      "new Vuex.Store({ el: 1 });",
      "export default { el: '#component' };",
      "app.$mount();",
    ].join('\n');
    const hits = byRule(findVueApiHits(src, { inVueSfc: false }), 'VUE022');
    assert.equal(hits.length, 3, JSON.stringify(hits));
    assert.ok(hits.every((h) => h.kind === 'new-vue-el'));
  });

  it('flags Vue 3 app.config.performance only on Vue app instances', () => {
    const src = [
      "import { createSSRApp, createApp as createVueApp } from 'vue';",
      "const app = createSSRApp({});",
      "app.config.performance = true;",
      "app?.config?.['performance'] = false;",
      "app['config'].performance = true;",
      "const vueApp = createVueApp({});",
      "vueApp.config.performance = true;",
      "const ns = Vue.createApp({});",
      "ns.config.performance = true;",
      "createSSRApp({}).config.performance = true;",
      "app.config = { errorHandler() {}, performance: true };",
      "// app.config.performance = true;",
      "const text = 'app.config.performance = true';",
      "const settings = { config: { performance: true } };",
      "settings.config.performance = false;",
      "chart.config.performance = 1;",
      "const other = createChart({});",
      "other.config.performance = 1;",
      "app.config.errorHandler = () => {};",
      "app.config.globalProperties.$x = 1;",
      "app.config.performanceMode = 1;",
      "myapp.config.performance = 1;",
      "this.app.config.performance = 1;",
      "Vue.config.performance = true;",
      "const perf = app.config;",
    ].join('\n');
    const hits = byRule(findVueApiHits(src, { inVueSfc: false }), 'VUE023');
    const lineOf = (i) => src.slice(0, i).split('\n').length;
    assert.deepEqual(hits.map((h) => lineOf(h.index)).sort((a, b) => a - b), [3, 4, 5, 7, 9, 10, 11], JSON.stringify(hits));
    assert.equal(byRule(findVueApiHits(src, { inVueSfc: false }), 'VUE018').length, 1);
  });
  it('flags Vue 3 app.directive() only on Vue app instances, separate from VUE007', () => {
    const src = [
      "import { createSSRApp, createApp as createVueApp } from 'vue';",
      "const app = createSSRApp({});",
      "app.directive('focus', {});",
      "app?.directive('hl', {});",
      "app['directive']('pin', {});",
      "app?.['directive']('pin2', {});",
      "app.use(pinia).component('X', {}).directive('chain', {});",
      "const vueApp = createVueApp({});",
      "vueApp.directive('alias', {});",
      "const ns = Vue.createApp({});",
      "ns.directive('ns', {});",
      "createSSRApp({}).directive('direct', {});",
      "createApp({}).use(store).directive('directChain', {});",
      "app.directive?.('optionalCall', {});",
      "Vue.directive('legacy', {});",
      "// app.directive('comment', {});",
      "const text = \"app.directive('str', {})\";",
      "editor.directive('other', {});",
      "const other = createEditor({});",
      "other.directive('o', {});",
      "directive('bare', {});",
      "const reg = app.directive;",
      "app.directives('plural', {});",
      "myapp.directive('m', {});",
      "this.app.directive('t', {});",
      "app.mount('#app').directive('afterMount', {});",
      "const d = app.directive;",
    ].join('\n');
    const hits = byRule(findVueApiHits(src, { inVueSfc: false }), 'VUE024');
    const lineOf = (i) => src.slice(0, i).split('\n').length;
    assert.deepEqual(hits.map((h) => lineOf(h.index)).sort((a, b) => a - b), [3, 4, 5, 6, 7, 9, 11, 12, 13, 14], JSON.stringify(hits));
    // Vue.directive( stays VUE007 and is not reported twice.
    assert.deepEqual(byRule(findVueApiHits(src, { inVueSfc: false }), 'VUE007').map((h) => lineOf(h.index)), [15]);
  });
});
