#!/usr/bin/env node
// PreToolUse hook for the hard stops in CLAUDE.md.
// - Edit/Write that adds a type or lint suppression, or skips or focuses a test -> DECISION
// - Edit/Write to lint, type, test, CI or guardrail config                       -> DECISION
// - Bash/PowerShell command with --no-verify                                    -> deny
// "ask" shows you the normal permission prompt with the reason. Use "deny" to block outright.
import { existsSync, readFileSync } from 'node:fs';
import { extname } from 'node:path';

const DECISION = 'ask';

const TS = ['.ts', '.tsx', '.mts', '.cts'];
const JS_TS = [...TS, '.js', '.jsx', '.mjs', '.cjs'];
const PY = ['.py', '.pyi'];

// [pattern, what it does, file types it applies to]
const SUPPRESSIONS = [
  [/@ts-(?:ignore|nocheck|expect-error)\b/g, 'silences a TypeScript error', JS_TS],
  [/:\s*any\b|\bas\s+any\b|<any>/g, 'adds an `any` type', TS],
  [/eslint-disable/g, 'silences a lint error', JS_TS],
  [/\b(?:it|test|describe)\.(?:skip|only)\b|\bx(?:it|test|describe)\s*\(/g, 'skips or focuses tests', JS_TS],
  [/#\s*type:\s*ignore/g, 'silences a type error', PY],
  [/#\s*noqa\b/g, 'silences a lint error', PY],
  [/@pytest\.mark\.(?:skip|skipif|xfail)\b|\bpytest\.skip\(|@unittest\.skip/g, 'skips a test', PY],
  [/@(?:Disabled|Ignore)\b|@SuppressWarnings\b/g, 'skips a test or hides a warning', ['.java', '.kt']],
  [/#\[(?:ignore\]|allow\()/g, 'skips a test or hides a lint', ['.rs']],
  [/\/\/\s*nolint\b/g, 'silences a lint error', ['.go']],
];

const PROTECTED = [
  [/(^|\/)\.claude\/(settings(\.local)?\.json$|hooks\/)/, 'changes the Claude Code guardrails'],
  [/(^|\/)scripts\/verify\.mjs$/, 'changes the deterministic checks'],
  [/(^|\/)(tsconfig[^/]*\.json|\.eslintrc[^/]*|eslint\.config\.[^/]+|biome\.jsonc?|\.prettierrc[^/]*|prettier\.config\.[^/]+|mypy\.ini|\.?ruff\.toml|setup\.cfg|pyproject\.toml|pytest\.ini|(jest|vitest)\.config\.[^/]+)$/, 'changes lint, type or test settings'],
  [/(^|\/)\.github\/workflows\//, 'changes CI'],
];

function respond(decision, reason) {
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: decision, permissionDecisionReason: reason },
  }));
  process.exit(0);
}

const count = (text, re) => (text.match(re) || []).length;

let input;
try {
  input = JSON.parse(readFileSync(0, 'utf8'));
} catch {
  console.error('guard.mjs: could not read the hook input');
  process.exit(1); // non-blocking error: the tool call proceeds and the error is shown
}
const { tool_name: tool, tool_input: args = {} } = input;

if (tool === 'Bash' || tool === 'PowerShell') {
  if (/--no-verify\b/.test(args.command || '')) {
    respond('deny', 'CLAUDE.md hard stop: --no-verify skips git hooks. Fix the failing check, or stop and ask the user, quoting the error.');
  }
  process.exit(0);
}

if (tool === 'Edit' || tool === 'Write') {
  const file = String(args.file_path || '');
  const path = file.replace(/\\/g, '/');
  const name = path.split('/').pop();

  for (const [re, why] of PROTECTED) {
    if (re.test(path)) respond(DECISION, `Guardrail: this edit to ${name} ${why}. Approve only if you asked for it.`);
  }

  const before = tool === 'Write' ? (existsSync(file) ? readFileSync(file, 'utf8') : '') : String(args.old_string || '');
  const after = String((tool === 'Write' ? args.content : args.new_string) || '');
  const ext = extname(path).toLowerCase();
  const found = SUPPRESSIONS
    .filter(([re, , exts]) => exts.includes(ext) && count(after, re) > count(before, re))
    .map(([, why]) => why);

  if (found.length) {
    respond(DECISION, `Guardrail: this edit to ${name} ${[...new Set(found)].join(' and ')}. CLAUDE.md says to stop and ask instead. Approve only if you want it.`);
  }
}
process.exit(0);
