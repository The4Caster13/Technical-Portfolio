---
name: ship-check
description: Prepares your manual review of the final diff (auth, idempotency, secrets and logging, rollback) and writes the staging launch gate for this repo. Read-only; it points you at the lines to check yourself.
disable-model-invocation: true
context: fork
background: false
disallowed-tools: Edit, Write, NotebookEdit
---

This is read-only: don't create, edit or delete files. The user will do this review themselves. Your job is to point them at the right lines and give them exact steps.

Get the final diff: find the base with `git merge-base HEAD origin/HEAD` (use `main` or `master` if `origin/HEAD` doesn't exist), then read `git diff <base>` plus any new untracked files from `git status --porcelain`. Read CLAUDE.md for the repo's commands.

## Part 1: high-risk review map

For each area, list every changed line that touches it (`file:line` and a one-line summary) and the question the user needs to answer. If nothing touches an area, write "nothing found" and say what you searched for.

1. **Auth and permissions:** can user A reach user B's data by changing an ID, parameter or route?
2. **State and money:** are webhooks, background jobs, retries, and payment or credit updates safe if they run twice?
3. **Secrets and logging:** can tokens, passwords or personal data end up in logs, error responses or the client bundle?
4. **Rollback:** if this deploy breaks in production, can the code be reverted without corrupting data? Flag migrations that can't be reversed.

## Part 2: staging launch gate

Return this checklist. Under each item, give the exact command, request or steps to try it in this repo, or say why it doesn't apply.

- [ ] Deployed to staging with production-like environment variables
- [ ] Migrations run against a copy of production data in staging
- [ ] An invalid payload gets a clean error
- [ ] An expired auth token gets a clean error
- [ ] A simulated third-party timeout gets a clean error
- [ ] Errors reach monitoring (such as Sentry or Datadog), and latency and error alerts are on

End with the areas you're least sure about, so the user knows where to look hardest.
