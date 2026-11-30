'use strict';

const { RULES } = require('./rules');
const { PLATFORM_IDS } = require('./platforms');

const SEV_LABEL = { error: '错误', warn: '警告', info: '提示' };

function formatText(result) {
  const { summary, findings, filesScanned, manifest } = result;
  const lines = [];
  lines.push(`uniapp-compat-check：扫描 ${filesScanned} 个文件${manifest ? `（manifest: ${manifest}）` : ''}，${summary.error} 个错误，${summary.warn} 个警告，${summary.info} 个提示`);
  if (!findings.length) {
    lines.push('未发现需要处理的跨端兼容问题。');
    return lines.join('\n');
  }
  let lastId = '';
  for (const f of findings) {
    if (f.id !== lastId) {
      lines.push('');
      lines.push(`[${f.id}] ${f.rule}`);
      lastId = f.id;
    }
    const loc = f.file ? (f.line ? `${f.file}:${f.line}` : f.file) : '(项目)';
    lines.push(`  - ${SEV_LABEL[f.severity] || f.severity} ${loc}  ${f.message}`);
  }
  return lines.join('\n');
}

function formatRules() {
  const lines = ['uniapp-compat-check 规则（均来自 uni-app 官方文档，不发明规则）', ''];
  for (const id of Object.keys(RULES)) {
    const r = RULES[id];
    lines.push(`${id}  ${r.name}`);
    lines.push(`  ${r.summary}`);
    const extras = [r.also, r.alsoPage, r.alsoApp].filter(Boolean);
    lines.push(`  出处: ${r.source}${extras.length ? ' ；' + extras.join(' ；') : ''}`);
    lines.push('');
  }
  lines.push('官方 %PLATFORM% 名称：');
  lines.push(PLATFORM_IDS.join(', '));
  lines.push('出处: https://uniapp.dcloud.io/tutorial/platform');
  return lines.join('\n');
}

module.exports = { formatText, formatRules };
