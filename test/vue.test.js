'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { findObjectLiteralDataOptions, parseTopLevelProps } = require('../lib/vue');

function names(src, opts) {
  return findObjectLiteralDataOptions(src, opts).map((h) => {
    const line = src.slice(0, h.index).split('\n').length;
    return { line, index: h.index };
  });
}

describe('findObjectLiteralDataOptions', () => {
  it('flags the official incorrect object form in a Vue SFC export default', () => {
    const src = `
export default {
  data: {
    title: 'Hello'
  }
}
`;
    const hits = findObjectLiteralDataOptions(src, { inVueSfc: true });
    assert.equal(hits.length, 1);
    assert.ok(src.slice(hits[0].index).startsWith('data'));
  });

  it('flags quoted data key and defineComponent / Vue.extend / Vue.component', () => {
    const src = [
      "export default defineComponent({ 'data': { title: 1 } })",
      "Vue.extend({ data: { title: 2 } })",
      "Vue.component('card', { data: { title: 3 } })",
      "defineComponent({ data: { title: 4 } })",
    ].join('\n');
    const hits = findObjectLiteralDataOptions(src, { inVueSfc: false });
    assert.equal(hits.length, 4, JSON.stringify(hits));
  });

  it('does not flag function forms, including arrows and TypeScript return types', () => {
    const src = `
export default {
  data() {
    return { title: 'Hello' }
  }
}
export default {
  data: function () {
    return { title: 'Hello' }
  }
}
export default {
  data: function load() { return { title: 'Hello' } }
}
export default {
  data: () => ({ title: 'Hello' })
}
export default {
  data: () => { return { title: 'Hello' } }
}
export default defineComponent({
  data(): { title: string } {
    return { title: 'Hello' }
  }
})
export default {
  data: async function () { return { title: 'Hello' } }
}
`;
    assert.deepEqual(findObjectLiteralDataOptions(src, { inVueSfc: true }), []);
  });

  it('does not flag nested data keys, comments, strings, or script-setup style bindings', () => {
    const src = `
export default {
  props: { data: { type: Object, default: () => ({}) } },
  inject: { data: { from: 'x' } },
  methods: { data() { return 1 } },
  data() { return { title: 'ok' } }
}
const s = "export default { data: { title: 1 } }"
// export default { data: { title: 1 } }
/* export default { data: { title: 1 } } */
const data = { title: 'setup' }
`;
    assert.deepEqual(findObjectLiteralDataOptions(src, { inVueSfc: true }), []);
  });

  it('does not flag a lone export default { data: {} } outside Vue SFCs', () => {
    const src = "export default { data: { api: '/v1' } }\n";
    assert.deepEqual(findObjectLiteralDataOptions(src, { inVueSfc: false }), []);
    const withMethods = "export default { data: { api: '/v1' }, methods: { go() {} } }\n";
    assert.equal(findObjectLiteralDataOptions(withMethods, { inVueSfc: false }).length, 1);
    // The same lone object IS flagged inside a Vue SFC (the official example).
    assert.equal(findObjectLiteralDataOptions(src, { inVueSfc: true }).length, 1);
  });

  it('does not flag identifier values or optional type-like data?:', () => {
    const src = `
export default {
  data: loadData,
  methods: {}
}
export default {
  data?: { title: string }
}
`;
    assert.deepEqual(findObjectLiteralDataOptions(src, { inVueSfc: true }), []);
  });

  it('ignores examples in comments and reports the data key line', () => {
    const src = [
      '// data: { title: 1 }',
      'export default {',
      '  data: {',
      "    title: 'Hello'",
      '  }',
      '}',
    ].join('\n');
    const rows = names(src, { inVueSfc: true });
    assert.equal(rows.length, 1);
    assert.equal(rows[0].line, 3);
  });
});

describe('parseTopLevelProps', () => {
  it('reads top-level keys only', () => {
    const src = '{ props: { data: { type: Object } }, data() { return {} }, methods: { x() {} } }';
    const props = parseTopLevelProps(src, 0);
    assert.ok(props);
    assert.deepEqual(props.map((p) => [p.name, p.kind]), [
      ['props', 'object'],
      ['data', 'method'],
      ['methods', 'object'],
    ]);
  });
});
