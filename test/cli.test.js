'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { main, parseArgs, CliError } = require('../bin/cli');

function run(argv) {
  const logs = [];
  const errs = [];
  const out = { log: (...a) => logs.push(a.join(' ')), error: (...a) => errs.push(a.join(' ')) };
  const code = main(argv, out);
  return { code, logs: logs.join('\n'), errs: errs.join('\n') };
}

describe('cli', () => {
  it('parseArgs rejects unknown flags and missing disable values', () => {
    assert.throws(() => parseArgs(['--nope']), CliError);
    assert.throws(() => parseArgs(['--disable']), CliError);
    assert.throws(() => parseArgs(['--disable', 'NOPE']), (e) => e instanceof CliError && /未知规则/.test(e.message));
    const o = parseArgs(['test/fixtures/clean-app', '--json', '--strict']);
    assert.equal(o.dir, 'test/fixtures/clean-app');
    assert.equal(o.json, true);
    assert.equal(o.strict, true);
  });

  it('clean fixture exits 0 and prints a pass line', () => {
    const { code, logs } = run([path.join(__dirname, 'fixtures/clean-app')]);
    assert.equal(code, 0);
    assert.match(logs, /未发现需要处理的跨端兼容问题/);
  });

  it('bad fixture exits 1 and --json includes findings', () => {
    const { code, logs } = run([path.join(__dirname, 'fixtures/bad-app'), '--json']);
    assert.equal(code, 1);
    const data = JSON.parse(logs);
    assert.ok(data.summary.error > 0);
    assert.ok(Array.isArray(data.findings) && data.findings.length > 0);
  });

  it('--rules lists official sources; --help exits 0; bad dir exits 2', () => {
    const rules = run(['--rules']);
    assert.equal(rules.code, 0);
    assert.match(rules.logs, /WEB001/);
    assert.match(rules.logs, /CSS001/);
    assert.match(rules.logs, /CSS002/);
    assert.match(rules.logs, /CSS003/);
    assert.match(rules.logs, /LIFE001/);
    assert.match(rules.logs, /VUE001/);
    assert.match(rules.logs, /VUE002/);
    assert.match(rules.logs, /FILE001/);
    assert.match(rules.logs, /VUE003/);
    assert.match(rules.logs, /VUE004/);
    assert.match(rules.logs, /VUE005/);
    assert.match(rules.logs, /VUE006/);
    assert.match(rules.logs, /VUE007/);
    assert.match(rules.logs, /VUE008/);
    assert.match(rules.logs, /VUE009/);
    assert.match(rules.logs, /VUE010/);
    assert.match(rules.logs, /VUE011/);
    assert.match(rules.logs, /VUE012/);
    assert.match(rules.logs, /VUE013/);
    assert.match(rules.logs, /VUE014/);
    assert.match(rules.logs, /VUE015/);
    assert.match(rules.logs, /VUE016/);
    assert.match(rules.logs, /VUE017/);
    assert.match(rules.logs, /VUE018/);
    assert.match(rules.logs, /VUE019/);
    assert.match(rules.logs, /VUE020/);
    assert.match(rules.logs, /VUE021/);
    assert.match(rules.logs, /VUE022/);
    assert.match(rules.logs, /VUE023/);
    assert.match(rules.logs, /VUE024/);
    assert.match(rules.logs, /data 必须是返回对象的函数/);
    assert.match(rules.logs, /微信小程序式属性插值/);
    assert.match(rules.logs, /同名 js\/ts/);
    assert.match(rules.logs, /v-once/);
    assert.match(rules.logs, /keep-alive/);
    assert.match(rules.logs, /Vue\.filter/);
    assert.match(rules.logs, /defineAsyncComponent/);
    assert.match(rules.logs, /inheritAttrs/);
    assert.match(rules.logs, /\$attrs/);
    assert.match(rules.logs, /activated/);
    assert.match(rules.logs, /Vue\.nextTick/);
    assert.match(rules.logs, /functional/);
    assert.match(rules.logs, /vue-api/);
    assert.match(rules.logs, /@dcloudio\/uni-app/);
    assert.match(rules.logs, /uniapp\.dcloud\.io/);
    const help = run(['--help']);
    assert.equal(help.code, 0);
    assert.match(help.logs, /用法/);
    const missing = run(['/tmp/uniapp-compat-check-does-not-exist']);
    assert.equal(missing.code, 2);
    assert.match(missing.errs, /目录不存在/);
  });
});
