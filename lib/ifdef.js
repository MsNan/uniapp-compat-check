'use strict';

const { isOfficialPlatform, MODE_FLAGS, definedSetFor, TARGETS } = require('./platforms');

const DIRECTIVE_RE = /^[ \t]*(?:\/\/|\/\*+|<!--)[ \t]*#(ifdef|ifndef|endif)\b(.*)$/;

function tokenize(src) {
  const s = String(src || '').trim();
  const tokens = [];
  const re = /\s*(\|\||&&|!|\(|\)|>=|<=|==|!=|>|<|[A-Za-z_][A-Za-z0-9_-]*|[0-9]+(?:\.[0-9]+)?)/y;
  while (re.lastIndex < s.length) {
    const start = re.lastIndex;
    const m = re.exec(s);
    if (!m || m.index !== start) {
      const rest = s.slice(start).trim();
      if (rest) throw new Error(`无法解析条件编译表达式：${s}`);
      break;
    }
    const t = m[1];
    if (/^(?:\|\||&&|!|\(|\)|>=|<=|==|!=|>|<)$/.test(t)) tokens.push({ kind: 'op', value: t });
    else if (/^[0-9]/.test(t)) tokens.push({ kind: 'num', value: Number(t) });
    else tokens.push({ kind: 'id', value: t });
  }
  return tokens;
}

function extractIdentifiers(src) {
  try {
    return tokenize(src).filter((t) => t.kind === 'id' && t.value !== 'uniVersion').map((t) => t.value);
  } catch {
    return [];
  }
}

function parseExpr(src) {
  const tokens = tokenize(src);
  let i = 0;
  const peek = () => tokens[i];
  const take = () => tokens[i++];

  function parseOr() {
    let left = parseAnd();
    while (peek() && peek().kind === 'op' && peek().value === '||') {
      take();
      const right = parseAnd();
      const l = left;
      const r = right;
      left = (ctx) => l(ctx) || r(ctx);
    }
    return left;
  }
  function parseAnd() {
    let left = parseNot();
    while (peek() && peek().kind === 'op' && peek().value === '&&') {
      take();
      const right = parseNot();
      const l = left;
      const r = right;
      left = (ctx) => l(ctx) && r(ctx);
    }
    return left;
  }
  function parseNot() {
    if (peek() && peek().kind === 'op' && peek().value === '!') {
      take();
      const inner = parseNot();
      return (ctx) => !inner(ctx);
    }
    return parsePrimary();
  }
  function parsePrimary() {
    const t = peek();
    if (!t) throw new Error(`条件编译表达式不完整：${src}`);
    if (t.kind === 'op' && t.value === '(') {
      take();
      const inner = parseOr();
      const close = take();
      if (!close || close.value !== ')') throw new Error(`条件编译表达式缺少右括号：${src}`);
      return inner;
    }
    if (t.kind === 'id' && t.value === 'uniVersion') {
      take();
      const op = take();
      const n = take();
      if (!op || op.kind !== 'op' || !n || n.kind !== 'num') {
        throw new Error(`uniVersion 比较写法无效：${src}`);
      }
      return (ctx) => compare(ctx.uniVersion, op.value, n.value);
    }
    if (t.kind === 'id') {
      take();
      return (ctx) => ctx.defined.has(t.value);
    }
    throw new Error(`条件编译表达式无效：${src}`);
  }

  if (!tokens.length) throw new Error('条件编译缺少平台名称');
  const fn = parseOr();
  if (i !== tokens.length) throw new Error(`条件编译表达式有多余内容：${src}`);
  return fn;
}

function compare(version, op, n) {
  switch (op) {
    case '>': return version > n;
    case '<': return version < n;
    case '>=': return version >= n;
    case '<=': return version <= n;
    case '==': return version === n;
    case '!=': return version !== n;
    default: return false;
  }
}

function compileCondition(kind, rawExpr) {
  const expr = String(rawExpr || '').replace(/\s*\*\/\s*$/, '').replace(/\s*-->\s*$/, '').trim();
  if (kind === 'endif') return { kind, expr: '', eval: () => true, ids: [] };
  const ids = extractIdentifiers(expr);
  let fn;
  try {
    fn = parseExpr(expr);
  } catch (e) {
    const err = e;
    return { kind, expr, eval: null, ids, error: err.message };
  }
  return {
    kind,
    expr,
    ids,
    eval: (ctx) => {
      const v = fn(ctx);
      return kind === 'ifndef' ? !v : v;
    },
  };
}

function modesToTry(stack) {
  const mentioned = new Set();
  for (const frame of stack) {
    for (const id of frame.ids || []) {
      if (MODE_FLAGS.has(id)) mentioned.add(id);
    }
  }
  const flags = [...mentioned];
  const out = [];
  const n = flags.length;
  const limit = 1 << Math.min(n, 4);
  for (let mask = 0; mask < limit; mask++) {
    const mode = { VUE3: true, VUE2: false, 'VUE3-VAPOR': false, 'UNI-APP-X': false };
    flags.forEach((f, bit) => {
      if (bit < 4) mode[f] = Boolean(mask & (1 << bit));
    });
    if (mode.VUE2 && mode.VUE3) continue;
    if (mode['VUE3-VAPOR'] && !mode.VUE3) continue;
    out.push(mode);
  }
  if (!out.length) out.push({ VUE3: true, VUE2: false, 'VUE3-VAPOR': false, 'UNI-APP-X': false });
  return out;
}

function versionsToTry(stack) {
  const uses = stack.some((f) => /\buniVersion\b/.test(f.expr || ''));
  return uses ? [0, 3.9, 99] : [3.9];
}

function makeCtx(primary, mode, uniVersion) {
  const defined = definedSetFor(primary);
  for (const [k, v] of Object.entries(mode)) {
    if (v) defined.add(k);
  }
  return { defined, uniVersion };
}

function stackHolds(stack, ctx) {
  for (const frame of stack) {
    if (!frame.eval) return false;
    if (!frame.eval(ctx)) return false;
  }
  return true;
}

function satisfiable(stack, targetKeys) {
  if (!stack.length) {
    // No condition: compiled for every target.
    return targetKeys.length > 0;
  }
  if (stack.some((f) => !f.eval)) return false;
  const modes = modesToTry(stack);
  const versions = versionsToTry(stack);
  for (const key of targetKeys) {
    const primaries = TARGETS[key] || [];
    for (const primary of primaries) {
      for (const mode of modes) {
        for (const ver of versions) {
          if (stackHolds(stack, makeCtx(primary, mode, ver))) return true;
        }
      }
    }
  }
  return false;
}

/** Strip trailing comment closers from a directive remainder. */
function cleanRemainder(rest) {
  return String(rest || '').replace(/\s*\*\/\s*$/, '').replace(/\s*-->\s*$/, '').trim();
}

function parseDirectiveLine(line) {
  const m = DIRECTIVE_RE.exec(line.replace(/\r$/, ''));
  if (!m) return null;
  const kind = m[1];
  const rest = cleanRemainder(m[2] || '');
  return { kind, rest };
}

/**
 * Walk source text, yield regions between directives with the active stack.
 * Each region: { start, end, lineStart, stack, directives? }
 * Also returns parse findings (unclosed / extra endif / bad expr / unknown platform).
 */
function analyzeIfdef(text, file = '') {
  const findings = [];
  const regions = [];
  const stack = [];
  const lines = text.split('\n');
  let offset = 0;
  let regionStart = 0;
  let regionLine = 1;

  function snapshot() {
    return stack.map((s) => ({ kind: s.kind, expr: s.expr, eval: s.eval, ids: s.ids, line: s.line }));
  }

  function closeRegion(end, nextLine) {
    if (end > regionStart) {
      regions.push({ start: regionStart, end, lineStart: regionLine, stack: snapshot() });
    }
    regionStart = end;
    regionLine = nextLine;
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineNo = i + 1;
    const dir = parseDirectiveLine(line);
    const lineStart = offset;
    const lineEnd = offset + line.length + (i < lines.length - 1 ? 1 : 0);
    if (dir) {
      closeRegion(lineStart, lineNo);
      if (dir.kind === 'endif') {
        if (!stack.length) {
          findings.push({
            id: 'IFDEF001',
            severity: 'error',
            file,
            line: lineNo,
            message: '#endif 没有对应的 #ifdef / #ifndef。',
          });
        } else {
          stack.pop();
        }
      } else {
        const cond = compileCondition(dir.kind, dir.rest);
        if (cond.error) {
          findings.push({
            id: 'IFDEF001',
            severity: 'error',
            file,
            line: lineNo,
            message: `#${dir.kind} 表达式无效：${cond.error}`,
          });
          // Push a never-true frame so a later #endif still matches, and API rules
          // do not treat the body as unguarded if the expression itself is the bug.
          stack.push({ ...cond, eval: () => false, line: lineNo });
        } else {
          if (!cond.expr) {
            findings.push({
              id: 'IFDEF001',
              severity: 'error',
              file,
              line: lineNo,
              message: `#${dir.kind} 后面缺少平台名称。`,
            });
          }
          const unknown = (cond.ids || []).filter((id) => !isOfficialPlatform(id));
          if (unknown.length) {
            findings.push({
              id: 'IFDEF002',
              severity: 'warn',
              file,
              line: lineNo,
              message: `未定义的平台名称：${unknown.join(', ')}。官方规定此时 #${dir.kind === 'ifndef' ? 'ifndef 中的代码会生效' : 'ifdef 中的代码不会生效'}。请对照官方 %PLATFORM% 列表（大小写和连字符都要一致，例如 MP-WEIXIN，不是 mp_weixin）。`,
            });
          }
          stack.push({ ...cond, line: lineNo });
        }
      }
      // The directive line itself is not code in the following region.
      regionStart = lineEnd;
      regionLine = lineNo + 1;
    }
    offset = lineEnd;
  }
  closeRegion(text.length, lines.length + 1);
  if (stack.length) {
    for (const frame of stack) {
      findings.push({
        id: 'IFDEF001',
        severity: 'error',
        file,
        line: frame.line,
        message: `#${frame.kind} ${frame.expr} 没有对应的 #endif。`,
      });
    }
  }
  return { regions, findings, unclosed: stack.length > 0 };
}

function regionAt(regions, index) {
  for (const r of regions) {
    if (index >= r.start && index < r.end) return r;
  }
  return null;
}

module.exports = {
  tokenize,
  parseExpr: (src) => compileCondition('ifdef', src),
  compileCondition,
  parseDirectiveLine,
  analyzeIfdef,
  satisfiable,
  regionAt,
  extractIdentifiers,
};
