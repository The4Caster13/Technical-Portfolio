#!/usr/bin/env node
// Step 2: deterministic checks, no AI. Run from the repo root: node scripts/verify.mjs
// Runs every check, prints a summary, and exits 1 if any check fails.
import { spawnSync } from 'node:child_process';

// [name, command]. Keep these in sync with the Commands table in CLAUDE.md.
// Format, Lint, Typecheck and Tests aren't set up in this repo yet.
// No Dependencies check yet: `npm audit` needs a package-lock.json, and there are
// no npm dependencies to audit (three.js is vendored in vendor/three/).
const CHECKS = [
  ['Secrets (history)', 'gitleaks git --redact'],
  ['Secrets (staged)', 'gitleaks git --pre-commit --staged --redact'],
  ['Static analysis', 'semgrep scan --config p/default --error --metrics=off'],
];

const configured = new Set(CHECKS.map(([name]) => name));
const notSetUp = ['Lint', 'Typecheck', 'Tests'].filter((name) => !configured.has(name));
if (notSetUp.length) {
  console.log(`Not set up yet: ${notSetUp.join(', ')}. Run /setup-guardrails in Claude Code.`);
}

const results = [];
for (const [name, command] of CHECKS) {
  console.log(`\n=== ${name}: ${command}`);
  const start = Date.now();
  const { status, error } = spawnSync(command, { shell: true, stdio: 'inherit' });
  results.push({
    name,
    command,
    ok: !error && status === 0,
    missing: status === 127 || status === 9009, // "command not found" in sh / cmd.exe
    secs: ((Date.now() - start) / 1000).toFixed(1),
  });
}

console.log('\n=== Summary');
for (const r of results) {
  const label = r.ok ? 'PASS' : r.missing ? 'MISSING' : 'FAIL';
  console.log(`${label.padEnd(8)} ${r.name.padEnd(20)} ${r.secs.padStart(6)}s  ${r.ok ? '' : r.command}`);
}
const failed = results.filter((r) => !r.ok).length;
console.log(failed
  ? `\n${failed} of ${results.length} checks failed. Fix them before any AI review.`
  : `\nAll ${results.length} checks passed.`);
process.exit(failed ? 1 : 0);
