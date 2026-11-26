# uniapp-compat-check

[中文说明](./README.md)

[![test](https://github.com/MsNan/uniapp-compat-check/actions/workflows/test.yml/badge.svg)](https://github.com/MsNan/uniapp-compat-check/actions/workflows/test.yml)
[![license](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

A **cross-platform compatibility checker** for uni-app: find browser APIs and other H5-only code that will break when you compile to a mini program or a native App.

Offline, zero dependencies, deterministic rules only. Every rule cites official uni-app docs — this tool does not invent requirements. An [agent skill](./skills/uniapp-compat-check/SKILL.md) is included for Claude Code / Cursor / Codex / Trae.

Related: secrets, cleartext HTTP, manifest permissions and subpackage structure belong in [uniapp-sec-check](https://github.com/MsNan/uniapp-sec-check). This repository is only about **cross-platform APIs and conditional compilation**.

## Why

Official uni-app docs state that JS on non-H5 targets runs in a dedicated engine. There is no `document`, `window`, `localStorage`, `navigator`, or `XMLHttpRequest`, and libraries such as jQuery that depend on those objects cannot be used. See [Notes](https://uniapp.dcloud.io/matter.html) and [JS syntax](https://uniapp.dcloud.io/tutorial/syntax-js.html).

A generic `no-restricted-globals` rule does not understand `#ifdef H5`, renderjs, or the `platforms/h5` directory. That is what this checker is for.

## Usage

Run it at the uni-app project root (the directory that contains `manifest.json` or `src/manifest.json`):

```bash
npx -y github:MsNan/uniapp-compat-check
npx -y github:MsNan/uniapp-compat-check ./my-uni-app --json
npx -y github:MsNan/uniapp-compat-check --rules
```

| Option | Meaning |
| --- | --- |
| `--json` | JSON output |
| `--strict` | Exit `1` on warnings as well as errors |
| `--disable ID,ID` | Turn off specific rules |
| `--include-uni-modules` | Also scan `uni_modules` (skipped by default) |
| `--rules` | Print rules and official sources |
| `-h, --help` | Help |

Exit codes: `0` clean, `1` errors found, `2` invalid arguments or directory.

Add `compat-check-ignore` on a line (or the previous line) to skip it.

## Rules

| ID | Severity | What it checks | Source |
| --- | --- | --- | --- |
| WEB001 | error | Browser objects used in code that can compile to a non-H5 target. Safe: `#ifdef H5` / `#ifdef WEB`, nested H5-only blocks, `<script lang="renderjs">`, and files under `platforms/h5` or `platforms/web`. `typeof window` feature detection is ignored. | [Notes](https://uniapp.dcloud.io/matter.html), [JS syntax](https://uniapp.dcloud.io/tutorial/syntax-js.html), [renderjs](https://uniapp.dcloud.io/tutorial/renderjs) |
| WEB002 | error (warning for `dependencies` in `package.json`) | `axios` / `jQuery` imports or calls (jQuery is named by the official docs; axios depends on `XMLHttpRequest`, which is listed) | [Notes](https://uniapp.dcloud.io/matter.html) |
| HTML001 | error | `v-html` in code that can compile to any mini-program target (supported on H5 and App-Vue only) | [Notes](https://uniapp.dcloud.io/matter.html) |
| APP001 | error | `plus.*` / `Native.js` in code that can compile to H5, a mini program, or a quick app | [Notes](https://uniapp.dcloud.io/matter.html) |
| IFDEF001 | error | Unclosed `#ifdef` / `#ifndef`, extra `#endif`, missing platform name, or an expression that cannot be parsed | [Conditional compilation](https://uniapp.dcloud.io/tutorial/platform) |
| IFDEF002 | warning | A platform id that is not in the official `%PLATFORM%` table (case and hyphens must match, e.g. `MP-WEIXIN` not `mp_weixin`). Official behavior: the `#ifdef` body is dropped; the `#ifndef` body is kept. | [Conditional compilation](https://uniapp.dcloud.io/tutorial/platform) |

`#ifdef H5 || MP-WEIXIN` still compiles to a mini program, so `document` inside it is still an error. Nest a further `#ifdef H5`, or move the browser-only code out.

## Scope and limits

The scan starts at the directory that contains `manifest.json` (or `src/manifest.json`) so a sibling `server/` folder is not treated as mini-program code. `node_modules`, `unpackage`, `dist`, `uni_modules`, and bundler config files are skipped by default. In Vue SFCs, `WEB001` / `WEB002` / `APP001` look at `<script>` only, so official CSS variables such as `var(--window-top)` and `var(--window-bottom)` are not flagged.

This is not a full JS parser: aliases such as `const d = document` and runtime checks like `uni.getSystemInfoSync()` are not followed. It has not been run against production commercial apps; false positives and false negatives are possible. Please strip secrets and private business code before filing an issue.

## License

[MIT](./LICENSE) © Theo（涛哥） / MsNan
