---
name: setup-guardrails
description: One-time setup for this repo. Finds the exact build, lint, typecheck, test and migration commands, confirms each one runs, and fills in CLAUDE.md and scripts/verify.mjs.
disable-model-invocation: true
---

Set up the guardrails for this repo. Edit only `CLAUDE.md` and `scripts/verify.mjs`.

1. **Find the real commands.** Read the repo's own config before guessing: `package.json` scripts, `tsconfig`, eslint, prettier or biome config, `pyproject.toml`, requirements files, `Makefile`, `Cargo.toml`, CI workflows and the README. You need commands for: install, build, format check, lint, typecheck, the full test suite, one test file, and migrations.
2. **Run each command once** and confirm it works. Lint must fail on warnings: add a flag such as `--max-warnings=0` to the command, and don't change the lint config. Typecheck must cover the whole repo, not only changed files.
3. **If a tool is missing** (no linter, no typecheck, no tests), don't install or configure anything. List what's missing, suggest the simplest standard option for this stack, and ask me.
4. **Fill in the Commands table** in `CLAUDE.md` with the confirmed commands.
5. **Fill in `CHECKS`** in `scripts/verify.mjs` with the same commands, named `Format`, `Lint`, `Typecheck` and `Tests`, plus this stack's dependency audit (`npm audit --audit-level=high`, `pip-audit` or `cargo audit`) named `Dependencies`. Keep the secrets and static analysis checks, and delete the commented examples.
6. **Rewrite the four "Definition of done" items** for what this repo actually is. Keep them specific and checkable: a static site needs different items than an API.
7. **Fill in "Project notes"** in five lines or fewer: the stack, where tests live, and anything surprising.
8. **Check the hook runs.** Pipe `{"tool_name":"Edit","tool_input":{"file_path":"x.ts","old_string":"","new_string":"// @ts-ignore"}}` into `node .claude/hooks/guard.mjs` and confirm it prints `"permissionDecision":"ask"`.
9. **Check `/security-review` will work.** Run `git rev-parse --abbrev-ref origin/HEAD`. If it fails, tell me to run `git remote set-head origin --auto` (don't run it yourself).
10. **Run `node scripts/verify.mjs`** and report a table of each check and its result. Don't fix failures. List them, and say which scanners I still need to install.
