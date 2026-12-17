'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { scan } = require('../lib/scan');

const fx = (name) => path.join(__dirname, 'fixtures', name);

function byId(result, id) {
  return result.findings.filter((f) => f.id === id);
}

describe('scan fixtures', () => {
  it('clean-app has no findings', () => {
    const r = scan(fx('clean-app'));
    assert.deepEqual(r.summary, { error: 0, warn: 0, info: 0 });
    assert.equal(r.findings.length, 0);
    assert.ok(r.filesScanned >= 4);
  });

  it('bad-app reports the expected rule families', () => {
    const r = scan(fx('bad-app'));
    const ids = new Set(r.findings.map((f) => f.id));
    for (const id of ['WEB001', 'WEB002', 'HTML001', 'APP001', 'CSS001', 'CSS002', 'CSS003', 'LIFE001', 'VUE001', 'VUE002', 'VUE003', 'VUE004', 'VUE005', 'VUE006', 'VUE007', 'VUE008', 'VUE009', 'VUE010', 'VUE011', 'VUE012', 'VUE013', 'VUE014', 'VUE015', 'VUE016', 'VUE017', 'VUE018', 'VUE019', 'VUE020', 'VUE021', 'VUE022', 'VUE023', 'VUE024', 'FILE001', 'IFDEF001', 'IFDEF002']) {
      assert.equal(ids.has(id), true, `missing ${id}: ${JSON.stringify(r.findings, null, 2)}`);
    }
    assert.ok(r.summary.error > 0);
    const web = byId(r, 'WEB001');
    const names = web.map((f) => f.message);
    assert.ok(names.some((m) => m.includes('document')));
    assert.ok(names.some((m) => m.includes('window')));
    assert.ok(names.some((m) => m.includes('localStorage')));
    assert.ok(names.some((m) => m.includes('sessionStorage')));
    assert.ok(names.some((m) => m.includes('XMLHttpRequest')));
    assert.ok(names.some((m) => m.includes('navigator')));
    assert.ok(names.some((m) => m.includes('indexedDB')));
    assert.ok(byId(r, 'WEB002').some((f) => /axios/.test(f.message)));
    assert.ok(byId(r, 'WEB002').some((f) => /jQuery|jquery/i.test(f.message)));
    assert.ok(byId(r, 'WEB002').some((f) => f.file.endsWith('package.json')));
    assert.ok(byId(r, 'HTML001').length >= 1);
    assert.ok(byId(r, 'APP001').some((f) => /plus/.test(f.message)));
    assert.ok(byId(r, 'IFDEF002').some((f) => /MP_WEIXIN/.test(f.message)));
    assert.ok(byId(r, 'IFDEF001').some((f) => /没有对应的 #endif/.test(f.message)));
    assert.ok(byId(r, 'CSS001').some((f) => f.file.endsWith('pages/index.vue')));
    assert.ok(byId(r, 'CSS001').some((f) => f.file.endsWith('common.css')));
    assert.ok(byId(r, 'CSS002').length >= 1);
    assert.ok(byId(r, 'CSS003').some((f) => /url\(\/\//.test(f.message)));
  });

  it('mixed-app flags document in H5||MP but not inner H5, platforms/h5, typeof, strings, or ignored lines', () => {
    const r = scan(fx('mixed-app'));
    const web = byId(r, 'WEB001');
    assert.ok(web.some((f) => /document\.title/.test(f.message) || (f.line && f.message.includes('document'))), JSON.stringify(web, null, 2));
    // inner only-h5 assignment should not be flagged
    const onlyH5 = web.filter((f) => f.file.includes('pages/index.vue') && f.message.includes('document.body'));
    assert.equal(onlyH5.length, 0, JSON.stringify(onlyH5, null, 2));
    // platforms/h5 file is web-only
    assert.equal(web.some((f) => f.file.includes('platforms/h5')), false);
    // typeof / strings / property / ignore
    assert.equal(web.some((f) => /typeof/.test(f.message)), false);
    assert.equal(web.some((f) => f.message.includes('__ignored')), false);
    const html = byId(r, 'HTML001');
    assert.ok(html.length >= 1, 'v-html in H5||MP-WEIXIN should still be MP-possible');
    const cssStar = byId(r, 'CSS001');
    assert.ok(cssStar.some((f) => f.file.includes('pages/index.vue')), 'H5||MP * should still be CSS001');
    // inner only-H5 * / body should not be flagged
    const onlyH5Css = cssStar.filter((f) => f.line && f.message.includes('H5 only'));
    assert.equal(onlyH5Css.length, 0);
    // * and body inside the trailing #ifdef H5 block should not be flagged;
    // the first * / body in H5||MP-WEIXIN should.
    assert.ok(cssStar.length >= 1);
    const cssBody = byId(r, 'CSS002');
    assert.ok(cssBody.length >= 1, 'H5||MP body should still be CSS002');
    const cssUrl = byId(r, 'CSS003');
    assert.equal(cssUrl.length, 0, 'url(//) in H5||MP-WEIXIN is not App-possible: ' + JSON.stringify(cssUrl, null, 2));
  });

  it('--disable suppresses a rule', () => {
    const r = scan(fx('bad-app'), { disable: ['WEB002'] });
    assert.equal(byId(r, 'WEB002').length, 0);
    assert.ok(byId(r, 'WEB001').length > 0);
  });

  it('LIFE001 flags hooks imported from vue, not Options API or @dcloudio/uni-app', () => {
    const bad = scan(fx('bad-app'));
    const life = byId(bad, 'LIFE001');
    assert.ok(life.some((f) => f.file.endsWith('pages/setup-bad.vue') && /onLoad/.test(f.message) && /vue/.test(f.message)), JSON.stringify(life, null, 2));
    assert.ok(life.some((f) => /@vue\/composition-api/.test(f.message) && /onReady/.test(f.message)), JSON.stringify(life, null, 2));
    assert.equal(life.some((f) => f.file.endsWith('pages/index.vue')), false, 'Options API onLoad() must not be flagged');
    const clean = scan(fx('clean-app'));
    assert.equal(byId(clean, 'LIFE001').length, 0, JSON.stringify(byId(clean, 'LIFE001'), null, 2));
  });


  it('VUE001 flags object-literal data in Vue SFCs, not data() or props.data', () => {
    const bad = scan(fx('bad-app'));
    const vue = byId(bad, 'VUE001');
    assert.ok(vue.some((f) => f.file.endsWith('pages/data-bad.vue') && /对象字面量/.test(f.message)), JSON.stringify(vue, null, 2));
    assert.equal(vue.some((f) => f.file.endsWith('pages/index.vue')), false, 'data() must not be flagged');
    const clean = scan(fx('clean-app'));
    assert.equal(byId(clean, 'VUE001').length, 0, JSON.stringify(byId(clean, 'VUE001'), null, 2));
  });

  it('VUE002 flags WeChat-style attribute mustaches, not text / v-bind / v-pre / H5-only', () => {
    const bad = scan(fx('bad-app'));
    const vue = byId(bad, 'VUE002');
    assert.ok(vue.some((f) => f.file.endsWith('pages/bind-bad.vue') && /item-\{\{id\}\}/.test(f.message) || /\{\{id\}\}/.test(f.message)), JSON.stringify(vue, null, 2));
    assert.ok(vue.some((f) => f.file.endsWith('pages/bind-bad.vue') && /\{\{url\}\}/.test(f.message)), JSON.stringify(vue, null, 2));
    const clean = scan(fx('clean-app'));
    assert.equal(byId(clean, 'VUE002').length, 0, JSON.stringify(byId(clean, 'VUE002'), null, 2));
  });

  it('VUE003–VUE006 follow official Vue API platform matrices and skip H5-only / custom names', () => {
    const bad = scan(fx('bad-app'));
    const v3 = byId(bad, 'VUE003');
    const v4 = byId(bad, 'VUE004');
    const v5 = byId(bad, 'VUE005');
    const v6 = byId(bad, 'VUE006');
    assert.ok(v3.some((f) => f.file.endsWith('pages/syntax-bad.vue') && /v-once/.test(f.message)), JSON.stringify(v3, null, 2));
    assert.ok(v3.some((f) => /v-pre/.test(f.message)), JSON.stringify(v3, null, 2));
    assert.ok(v4.some((f) => /v-cloak/.test(f.message)), JSON.stringify(v4, null, 2));
    assert.ok(v4.some((f) => /v-is/.test(f.message)), JSON.stringify(v4, null, 2));
    assert.ok(v5.some((f) => /<component>/.test(f.message)), JSON.stringify(v5, null, 2));
    assert.ok(v5.some((f) => /:is/.test(f.message)), JSON.stringify(v5, null, 2));
    assert.ok(v6.some((f) => /transition-group/.test(f.message)), JSON.stringify(v6, null, 2));
    assert.ok(v6.some((f) => /keep-alive/.test(f.message)), JSON.stringify(v6, null, 2));

    const clean = scan(fx('clean-app'));
    assert.equal(byId(clean, 'VUE003').length, 0, JSON.stringify(byId(clean, 'VUE003'), null, 2));
    assert.equal(byId(clean, 'VUE004').length, 0, JSON.stringify(byId(clean, 'VUE004'), null, 2));
    assert.equal(byId(clean, 'VUE005').length, 0, JSON.stringify(byId(clean, 'VUE005'), null, 2));
    assert.equal(byId(clean, 'VUE006').length, 0, JSON.stringify(byId(clean, 'VUE006'), null, 2));

    const mixed = scan(fx('mixed-app'));
    const m3 = byId(mixed, 'VUE003');
    const m4 = byId(mixed, 'VUE004');
    const m5 = byId(mixed, 'VUE005');
    const m6 = byId(mixed, 'VUE006');
    assert.ok(m3.length >= 1, 'v-once in H5||MP should still be MP-possible: ' + JSON.stringify(m3, null, 2));
    assert.ok(m6.length >= 1, 'keep-alive in H5||MP should still be non-H5: ' + JSON.stringify(m6, null, 2));
    // APP-PLUS supports v-once / component, not v-cloak / keep-alive
    assert.ok(m4.some((f) => /v-cloak/.test(f.message)), 'v-cloak in APP-PLUS: ' + JSON.stringify(m4, null, 2));
    assert.ok(m6.some((f) => /keep-alive/.test(f.message)), JSON.stringify(m6, null, 2));
    assert.equal(m5.length, 0, 'component in APP-PLUS only must not be VUE005: ' + JSON.stringify(m5, null, 2));
  });


  it('VUE007–VUE010 follow official Vue API matrices; filters / defineComponent / H5-only stay quiet', () => {
    const bad = scan(fx('bad-app'));
    const v7 = byId(bad, 'VUE007');
    const v8 = byId(bad, 'VUE008');
    const v9 = byId(bad, 'VUE009');
    const v10 = byId(bad, 'VUE010');
    assert.ok(v7.some((f) => f.file.endsWith('main.js') && /Vue\.filter/.test(f.message)), JSON.stringify(v7, null, 2));
    assert.ok(v7.some((f) => f.file.endsWith('main.js') && /Vue\.directive/.test(f.message)), JSON.stringify(v7, null, 2));
    assert.ok(v7.some((f) => f.file.endsWith('pages/api-bad.vue') && /directives/.test(f.message)), JSON.stringify(v7, null, 2));
    assert.equal(v7.some((f) => /使用了组件选项 filters/.test(f.message)), false, 'filters option must not be VUE007: ' + JSON.stringify(v7, null, 2));
    assert.ok(v8.some((f) => f.file.endsWith('pages/api-bad.vue') && /functional/.test(f.message)), JSON.stringify(v8, null, 2));
    assert.ok(v9.some((f) => f.file.endsWith('main.js') && /Vue\.compile/.test(f.message)), JSON.stringify(v9, null, 2));
    assert.ok(v9.some((f) => f.file.endsWith('pages/api-bad.vue') && /template/.test(f.message)), JSON.stringify(v9, null, 2));
    assert.ok(v9.some((f) => f.file.endsWith('pages/api-bad.vue') && /render/.test(f.message)), JSON.stringify(v9, null, 2));
    assert.ok(v10.some((f) => f.file.endsWith('pages/api-bad.vue') && /defineAsyncComponent/.test(f.message)), JSON.stringify(v10, null, 2));

    const clean = scan(fx('clean-app'));
    assert.equal(byId(clean, 'VUE007').length, 0, JSON.stringify(byId(clean, 'VUE007'), null, 2));
    assert.equal(byId(clean, 'VUE008').length, 0, JSON.stringify(byId(clean, 'VUE008'), null, 2));
    assert.equal(byId(clean, 'VUE009').length, 0, JSON.stringify(byId(clean, 'VUE009'), null, 2));
    assert.equal(byId(clean, 'VUE010').length, 0, JSON.stringify(byId(clean, 'VUE010'), null, 2));

    const mixed = scan(fx('mixed-app'));
    const m7 = byId(mixed, 'VUE007');
    const m8 = byId(mixed, 'VUE008');
    const m9 = byId(mixed, 'VUE009');
    const m10 = byId(mixed, 'VUE010');
    assert.ok(m7.some((f) => /Vue\.filter/.test(f.message) || /directives/.test(f.message)), 'filter/directive in H5||MP: ' + JSON.stringify(m7, null, 2));
    assert.equal(m7.some((f) => f.file.endsWith('pages/api-app.vue')), false, 'directives in APP-PLUS must not be VUE007: ' + JSON.stringify(m7, null, 2));
    assert.ok(m8.some((f) => f.file.endsWith('pages/api-app.vue') && /functional/.test(f.message)), JSON.stringify(m8, null, 2));
    assert.ok(m9.some((f) => f.file.endsWith('pages/api-app.vue')), JSON.stringify(m9, null, 2));
    assert.ok(m10.some((f) => /defineAsyncComponent/.test(f.message)), 'defineAsyncComponent in H5||MP or APP-PLUS: ' + JSON.stringify(m10, null, 2));
  });

  it('VUE011–VUE014 follow official Vue API matrices; $nextTick / v-model / methods.activated stay quiet', () => {
    const bad = scan(fx('bad-app'));
    const v11 = byId(bad, 'VUE011');
    const v12 = byId(bad, 'VUE012');
    const v13 = byId(bad, 'VUE013');
    const v14 = byId(bad, 'VUE014');
    assert.ok(v11.some((f) => f.file.endsWith('pages/api-bad.vue') && /model/.test(f.message)), JSON.stringify(v11, null, 2));
    assert.ok(v11.some((f) => /inheritAttrs/.test(f.message)), JSON.stringify(v11, null, 2));
    assert.ok(v12.some((f) => f.file.endsWith('pages/api-bad.vue') && /\$attrs/.test(f.message)), JSON.stringify(v12, null, 2));
    assert.ok(v12.some((f) => /\$listeners/.test(f.message)), JSON.stringify(v12, null, 2));
    assert.ok(v13.some((f) => /activated/.test(f.message)), JSON.stringify(v13, null, 2));
    assert.ok(v14.some((f) => f.file.endsWith('main.js') && /Vue\.nextTick/.test(f.message)), JSON.stringify(v14, null, 2));

    const clean = scan(fx('clean-app'));
    assert.equal(byId(clean, 'VUE011').length, 0, JSON.stringify(byId(clean, 'VUE011'), null, 2));
    assert.equal(byId(clean, 'VUE012').length, 0, JSON.stringify(byId(clean, 'VUE012'), null, 2));
    assert.equal(byId(clean, 'VUE013').length, 0, JSON.stringify(byId(clean, 'VUE013'), null, 2));
    assert.equal(byId(clean, 'VUE014').length, 0, JSON.stringify(byId(clean, 'VUE014'), null, 2));

    const mixed = scan(fx('mixed-app'));
    const m11 = byId(mixed, 'VUE011');
    const m12 = byId(mixed, 'VUE012');
    const m13 = byId(mixed, 'VUE013');
    const m14 = byId(mixed, 'VUE014');
    assert.equal(m11.some((f) => f.file.endsWith('pages/api-app.vue')), false, 'model/inheritAttrs in APP-PLUS must not be VUE011: ' + JSON.stringify(m11, null, 2));
    assert.ok(m12.some((f) => /\$attrs/.test(f.message) || /\$listeners/.test(f.message)), '$attrs in H5||MP: ' + JSON.stringify(m12, null, 2));
    assert.equal(m12.some((f) => f.file.endsWith('pages/api-app.vue')), false, '$attrs in APP-PLUS must not be VUE012: ' + JSON.stringify(m12, null, 2));
    assert.equal(m13.some((f) => f.file.endsWith('pages/api-app.vue')), false, 'activated in APP-PLUS must not be VUE013: ' + JSON.stringify(m13, null, 2));
    assert.ok(m14.some((f) => /Vue\.nextTick/.test(f.message)), 'Vue.nextTick in H5||MP or APP-PLUS: ' + JSON.stringify(m14, null, 2));
  });

  it('VUE015–VUE017 follow official Vue API matrices; extends option stays quiet', () => {
    const bad = scan(fx('bad-app'));
    assert.ok(byId(bad, 'VUE015').some((f) => f.file.endsWith('pages/api-bad.vue') && /Vue\.extend/.test(f.message)), JSON.stringify(byId(bad, 'VUE015'), null, 2));
    assert.ok(byId(bad, 'VUE016').some((f) => /delimiters/.test(f.message)), JSON.stringify(byId(bad, 'VUE016'), null, 2));
    assert.ok(byId(bad, 'VUE017').some((f) => /\$el/.test(f.message)), JSON.stringify(byId(bad, 'VUE017'), null, 2));
    assert.equal(bad.findings.some((f) => /extends/.test(f.message) && f.id !== 'VUE015'), false);

    const clean = scan(fx('clean-app'));
    for (const id of ['VUE015', 'VUE016', 'VUE017']) {
      assert.equal(byId(clean, id).length, 0, JSON.stringify(byId(clean, id), null, 2));
    }

    const mixed = scan(fx('mixed-app'));
    const m15 = byId(mixed, 'VUE015');
    // Vue.extend: H5 and App supported, mini program not. Only the H5 || MP-WEIXIN block.
    assert.equal(m15.length, 1, JSON.stringify(m15, null, 2));
    assert.equal(m15[0].line, 15, JSON.stringify(m15, null, 2));
    assert.equal(m15.some((f) => f.file.endsWith('pages/api-app.vue')), false, 'Vue.extend in APP-PLUS must not be VUE015: ' + JSON.stringify(m15, null, 2));

    const m16 = byId(mixed, 'VUE016');
    // delimiters: H5 only, so the APP-PLUS block is reported.
    assert.ok(m16.some((f) => f.file.endsWith('pages/api-app.vue')), JSON.stringify(m16, null, 2));

    const m17 = byId(mixed, 'VUE017');
    const lines = m17.filter((f) => f.file.endsWith('pages/api-mixed.vue')).map((f) => f.line).sort((a, b) => a - b);
    // $el: H5 only. H5 || MP-WEIXIN (16) and APP-PLUS (33) are reported; the H5-only block (25) is not.
    assert.deepEqual(lines, [16, 33], JSON.stringify(m17, null, 2));
    assert.ok(m17.some((f) => f.file.endsWith('pages/api-app.vue')), JSON.stringify(m17, null, 2));
  });

  it('VUE018–VUE021 follow official Vue API matrices; productionTip and comments arrays stay quiet', () => {
    const bad = scan(fx('bad-app'));
    const extra = (id) => byId(bad, id).filter((f) => f.file.endsWith('pages/api-extra.vue'));
    assert.deepEqual(extra('VUE018').map((f) => f.line).sort((a, b) => a - b), [8, 9, 10], JSON.stringify(extra('VUE018'), null, 2));
    assert.deepEqual(extra('VUE019').map((f) => f.line), [14], JSON.stringify(extra('VUE019'), null, 2));
    assert.deepEqual(extra('VUE020').map((f) => f.line).sort((a, b) => a - b), [2, 19], JSON.stringify(extra('VUE020'), null, 2));
    assert.deepEqual(extra('VUE021').map((f) => f.line).sort((a, b) => a - b), [6, 20, 21, 22, 23, 24], JSON.stringify(extra('VUE021'), null, 2));

    const clean = scan(fx('clean-app'));
    for (const id of ['VUE018', 'VUE019', 'VUE020', 'VUE021']) {
      assert.equal(byId(clean, id).length, 0, JSON.stringify(byId(clean, id), null, 2));
    }

    const mixed = scan(fx('mixed-app'));
    const lines = (id) => byId(mixed, id).filter((f) => f.file.endsWith('pages/api-extra.vue')).map((f) => f.line).sort((a, b) => a - b);
    // Vue.config.*: H5 only. H5 || MP-WEIXIN (9) and APP-PLUS (19) are reported; the H5-only block (14) is not.
    assert.deepEqual(lines('VUE018'), [9, 19], JSON.stringify(byId(mixed, 'VUE018'), null, 2));
    // $isServer: H5 and App supported, mini program not. Only the H5 || MP-WEIXIN block (10).
    assert.deepEqual(lines('VUE020'), [10], JSON.stringify(byId(mixed, 'VUE020'), null, 2));
    // Render helpers: H5 only. H5 || MP-WEIXIN (11) and APP-PLUS (21) are reported; the H5-only block (16) is not.
    assert.deepEqual(lines('VUE021'), [11, 21], JSON.stringify(byId(mixed, 'VUE021'), null, 2));
  });

  it('VUE022 flags the el mount option of new Vue({ ... }) outside H5-only code', () => {
    const bad = scan(fx('bad-app'));
    const elBad = byId(bad, 'VUE022').filter((f) => f.file.endsWith('pages/el-bad.vue'));
    // Lines 9, 17 (shorthand) and 21 (new window.Vue, quoted key). Comments, strings, data fields,
    // plain objects, methods named el(), options passed by variable and compat-check-ignore stay quiet.
    assert.deepEqual(elBad.map((f) => f.line).sort((a, b) => a - b), [9, 17, 21], JSON.stringify(byId(bad, 'VUE022'), null, 2));

    const vue2 = scan(fx('vue2-app'));
    assert.deepEqual(byId(vue2, 'VUE022').map((f) => f.file + ':' + f.line), ['main.js:6'], JSON.stringify(byId(vue2, 'VUE022'), null, 2));

    const mixed = scan(fx('mixed-app'));
    const lines = byId(mixed, 'VUE022').filter((f) => f.file.endsWith('pages/el-mixed.vue')).map((f) => f.line).sort((a, b) => a - b);
    // el: H5 only. APP-PLUS (12), H5 || MP-WEIXIN (15) and #ifndef H5 (18) are reported; the H5-only block (9) is not.
    assert.deepEqual(lines, [12, 15, 18], JSON.stringify(byId(mixed, 'VUE022'), null, 2));

    // platforms/h5 only compiles for H5.
    const clean = scan(fx('clean-app'));
    assert.equal(byId(clean, 'VUE022').length, 0, JSON.stringify(byId(clean, 'VUE022'), null, 2));
  });

  it('VUE024 flags Vue 3 app.directive() outside code that excludes mini-programs', () => {
    const bad = scan(fx('bad-app'));
    const dirBad = byId(bad, 'VUE024').filter((f) => f.file.endsWith('pages/appdir-bad.vue'));
    // Lines 11 (alias createVueApp), 12 (optional chaining), 13 (bracket), 14 (after .use()), 15 (createSSRApp chain).
    // The component option directives (17) and Vue.directive( (27) stay VUE007; comments, strings, other objects,
    // app.directive without a call and compat-check-ignore stay quiet.
    assert.deepEqual(dirBad.map((f) => f.line).sort((a, b) => a - b), [11, 12, 13, 14, 15], JSON.stringify(byId(bad, 'VUE024'), null, 2));
    assert.deepEqual(byId(bad, 'VUE024').filter((f) => f.file === 'main.js').map((f) => f.line), [21], JSON.stringify(byId(bad, 'VUE024'), null, 2));
    assert.deepEqual(byId(bad, 'VUE007').filter((f) => f.file.endsWith('pages/appdir-bad.vue')).map((f) => f.line).sort((a, b) => a - b), [17, 27]);

    const mixed = scan(fx('mixed-app'));
    const lines = byId(mixed, 'VUE024').filter((f) => f.file.endsWith('pages/appdir-mixed.vue')).map((f) => f.line).sort((a, b) => a - b);
    // directive: H5 and App OK, mini-programs not. H5 || MP-WEIXIN (13), #ifndef H5 (16) and #ifndef MP-WEIXIN (19, other mini-programs) are reported;
    // the H5-only (7) and APP-PLUS-only (10) blocks are not.
    assert.deepEqual(lines, [13, 16, 19], JSON.stringify(byId(mixed, 'VUE024'), null, 2));

    // platforms/h5 only compiles for H5.
    const clean = scan(fx('clean-app'));
    assert.equal(byId(clean, 'VUE024').length, 0, JSON.stringify(byId(clean, 'VUE024'), null, 2));
  });

  it('VUE023 flags Vue 3 app.config.performance outside H5-only code', () => {
    const bad = scan(fx('bad-app'));
    const perfBad = byId(bad, 'VUE023').filter((f) => f.file.endsWith('pages/perf-bad.vue'));
    // Lines 11 (alias createVueApp), 12 (optional chaining + bracket), 13 (createSSRApp chain), 16 (app.config = { performance }).
    // Comments, strings, other objects' config.performance, other app.config keys and compat-check-ignore stay quiet.
    assert.deepEqual(perfBad.map((f) => f.line).sort((a, b) => a - b), [11, 12, 13, 16], JSON.stringify(byId(bad, 'VUE023'), null, 2));
    assert.deepEqual(byId(bad, 'VUE023').filter((f) => f.file === 'main.js').map((f) => f.line), [16], JSON.stringify(byId(bad, 'VUE023'), null, 2));
    assert.equal(perfBad.some((f) => f.line === 29), false);

    const mixed = scan(fx('mixed-app'));
    const lines = byId(mixed, 'VUE023').filter((f) => f.file.endsWith('pages/perf-mixed.vue')).map((f) => f.line).sort((a, b) => a - b);
    // performance: H5 only. APP-PLUS (10), H5 || MP-WEIXIN (13) and #ifndef H5 (16) are reported; the H5-only block (7) is not.
    assert.deepEqual(lines, [10, 13, 16], JSON.stringify(byId(mixed, 'VUE023'), null, 2));

    // platforms/h5 only compiles for H5.
    const clean = scan(fx('clean-app'));
    assert.equal(byId(clean, 'VUE023').length, 0, JSON.stringify(byId(clean, 'VUE023'), null, 2));
  });

  it('FILE001 flags Vue3 same-name js/ts, not Vue2 or differently named helpers', () => {
    const bad = scan(fx('bad-app'));
    const files = byId(bad, 'FILE001');
    assert.ok(files.some((f) => f.file.endsWith('pages/conflict/conflict.js') && /conflict\.vue/.test(f.message)), JSON.stringify(files, null, 2));
    const vue2 = scan(fx('vue2-app'));
    assert.equal(byId(vue2, 'FILE001').length, 0, JSON.stringify(byId(vue2, 'FILE001'), null, 2));
    const clean = scan(fx('clean-app'));
    assert.equal(byId(clean, 'FILE001').length, 0, JSON.stringify(byId(clean, 'FILE001'), null, 2));
  });

  it('does not flag official exceptions: attribute *=, .body, https url, H5-only CSS, MP-only url(//)', () => {
    const r = scan(fx('clean-app'));
    assert.equal(byId(r, 'CSS001').length, 0, JSON.stringify(byId(r, 'CSS001'), null, 2));
    assert.equal(byId(r, 'CSS002').length, 0, JSON.stringify(byId(r, 'CSS002'), null, 2));
    assert.equal(byId(r, 'CSS003').length, 0, JSON.stringify(byId(r, 'CSS003'), null, 2));
  });
});
