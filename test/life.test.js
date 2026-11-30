'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { findWrongLifeImports, parseImportedNames, isVueLikePackage } = require('../lib/life');

function namesOf(src) {
  return findWrongLifeImports(src).map((h) => ({ pkg: h.pkg, names: h.names, line: src.slice(0, h.index).split('\n').length }));
}

describe('parseImportedNames / isVueLikePackage', () => {
  it('reads aliases and skips type-only bindings', () => {
    assert.deepEqual(parseImportedNames('onLoad, onShow as show, type Foo'), ['onLoad', 'onShow']);
    assert.deepEqual(parseImportedNames('type onHide, onReady'), ['onReady']);
  });

  it('treats vue and @vue/composition-api (including subpaths) as the wrong package', () => {
    assert.equal(isVueLikePackage('vue'), true);
    assert.equal(isVueLikePackage('vue/dist/vue.esm-bundler.js'), true);
    assert.equal(isVueLikePackage('@vue/composition-api'), true);
    assert.equal(isVueLikePackage('@vue/composition-api/dist/index.js'), true);
    assert.equal(isVueLikePackage('@dcloudio/uni-app'), false);
    assert.equal(isVueLikePackage('./hooks'), false);
    assert.equal(isVueLikePackage('@vue/runtime-core'), false);
  });
});

describe('findWrongLifeImports', () => {
  it('flags named imports of official hooks from vue and @vue/composition-api', () => {
    const hits = findWrongLifeImports("import { ref, onLoad, onShow } from 'vue'\nimport { onReady } from '@vue/composition-api'\n");
    assert.deepEqual(hits.map((h) => ({ pkg: h.pkg, names: h.names })), [
      { pkg: 'vue', names: ['onLoad', 'onShow'] },
      { pkg: '@vue/composition-api', names: ['onReady'] },
    ]);
  });

  it('flags aliases, multiline lists, re-exports, require(), and vue subpaths', () => {
    const src = [
      "import {",
      "  onLoad as load,",
      "  onPageShow,",
      "} from \"vue\"",
      "export { onLaunch } from 'vue'",
      "const { onHide } = require('vue')",
      "let { onError } = require(\"vue/dist/vue.runtime.esm-bundler.js\")",
    ].join('\n');
    const hits = findWrongLifeImports(src);
    assert.deepEqual(hits.map((h) => h.names), [['onLoad', 'onPageShow'], ['onLaunch'], ['onHide'], ['onError']]);
  });

  it('does not flag Vue APIs, @dcloudio/uni-app, Options API, comments, strings, or type-only imports', () => {
    const src = [
      "import { ref, onMounted, computed, watch } from 'vue'",
      "import { onLoad, onShow } from '@dcloudio/uni-app'",
      "import { onLoad } from './hooks'",
      "import type { onLoad } from 'vue'",
      "import { type onHide, onMounted } from 'vue'",
      "export default { onLoad() {}, onShow() {} }",
      "const s = \"import { onLoad } from 'vue'\"",
      "// import { onReady } from 'vue'",
      "/* import { onUnload } from 'vue' */",
    ].join('\n');
    assert.deepEqual(findWrongLifeImports(src), []);
  });

  it('reports the line of the import keyword', () => {
    const rows = namesOf("const x = 1\nimport { onLoad } from 'vue'\n");
    assert.equal(rows.length, 1);
    assert.equal(rows[0].line, 2);
  });
});
