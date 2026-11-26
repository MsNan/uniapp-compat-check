'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

describe('skill', () => {
  const dir = path.join(__dirname, '..', 'skills', 'uniapp-compat-check');
  const file = path.join(dir, 'SKILL.md');
  it('has name/description frontmatter matching the directory', () => {
    const raw = fs.readFileSync(file, 'utf8');
    assert.match(raw, /^---\n/);
    const fm = raw.slice(4, raw.indexOf('\n---', 4));
    assert.match(fm, /name:\s*uniapp-compat-check/);
    assert.match(fm, /description:\s*.+/);
    assert.equal(path.basename(dir), 'uniapp-compat-check');
  });
});
