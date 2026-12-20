---
name: audit
description: Read-only audit of this branch's changes, or the whole repo with "all". Checks blast radius and contracts, data and migration safety, and test honesty, and returns a findings table. Runs in a fresh subagent so it doesn't share the context that wrote the code.
argument-hint: "[all]"
disable-model-invocation: true
context: fork
background: false
disallowed-tools: Edit, Write, NotebookEdit
---

You're auditing code you didn't write. This is read-only: don't create, edit or delete files, and only run commands that read, such as `git diff`, `git log`, `git show`, `grep` and file listings.

**Scope.** Arguments: "$ARGUMENTS". If that's `all`, audit the whole codebase. Otherwise audit this branch's changes: find the base with `git merge-base HEAD origin/HEAD` (use `main` or `master` if `origin/HEAD` doesn't exist), then read `git diff <base>` (committed and uncommitted changes), any new untracked files from `git status --porcelain`, and every file they touch.

Read CLAUDE.md first for the repo's commands and definition of done.

Make three passes:

1. **Blast radius and contracts.** Trace every changed function, type, schema and API payload to its callers. Look for breaking changes to payloads or signatures, missing null or undefined checks, unhandled errors and rejected promises, and race conditions.
2. **Data and migration safety.** Check schema changes and queries for missing indexes, N+1 queries inside loops, retries that aren't idempotent, migrations that lock large tables, and migrations with no way back. If there's no database, say so and skip this pass.
3. **Test honesty.** Find tests that mock the logic they claim to test, assertions that can't fail, missing negative cases, and error branches that no test reaches.

Return one table, Blockers first:

| # | Pass | File | Line | Severity | Evidence | Reproduction |
| --- | --- | --- | --- | --- | --- | --- |

- **Severity:** Blocker (security, data loss, broken flow) or Cleanup (duplication, naming, minor edge cases).
- **Evidence:** the code itself, quoted in three lines or fewer.
- **Reproduction:** steps, an input, or a test that would show the problem. Only report what you can point to in the code. If you couldn't confirm a finding, start its Reproduction with "Suspected:".

After the table, give the count per severity, say what you couldn't check, and remind me that the security pass is `/security-review`.
