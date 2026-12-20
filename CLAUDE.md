# CLAUDE.md

Working rules for Claude Code in this repo. Keep this file under 200 lines. Multi-step procedures live in `.claude/skills/`.

## Commands

Use these exact commands. Don't substitute others or invent workarounds. If one is missing, or fails for a reason unrelated to your change, stop and tell me.

| Purpose | Command |
| --- | --- |
| Install | none: there are no npm dependencies, and three.js is vendored in `vendor/three/` |
| Build | none: no build step, the browser loads `src/` as plain ES modules |
| Run locally | `npm run dev`, then open http://localhost:5173 |
| Format check | not set up yet |
| Lint (zero warnings) | not set up yet |
| Typecheck (whole repo) | not set up yet |
| Full test suite | not set up yet |
| One test file | not set up yet |
| Migrations | none |
| Every deterministic check | `node scripts/verify.mjs` |

Format, lint, typecheck and tests aren't set up yet. Say so in reports instead of skipping them silently.

## How to work

### Think before coding
- Before writing code, state your assumptions and how you read the request.
- If there's more than one reasonable reading, list them and ask. Don't pick one silently.
- If something is unclear, stop and say exactly what's unclear.
- If there's a simpler approach than the one I asked for, say so before building mine.

### Simplicity first
- Write the minimum code that meets the request. No extra features, options, layers or abstractions.
- Don't add error handling for cases that can't happen, or configuration nobody asked for.
- If the change could be half as long, make it half as long.

### Surgical changes
- Touch only what the task needs. Every changed line should trace back to the request.
- Don't reformat, rename, re-comment or "improve" code you weren't asked to change. Match the existing style.
- Remove imports, variables and functions that your change made unused. Leave dead code that was already there, and mention it.

### Goal-driven execution
- Turn each task into a goal you can check: "fix the bug" becomes "a test reproduces the bug, then passes".
- For work with several steps, write a short plan first with one check per step: `1. step → verify: check`.
- Keep going until every check passes. Never call something done that you haven't run.

## TDD

When I ask for TDD, or run `/tdd`, work through these gates in order and show the command output at each one:

1. **Criteria:** restate the spec as numbered, testable behaviours, including failure and edge cases. Ask if anything is ambiguous.
2. **Failing tests:** write tests for every criterion. No implementation code yet.
3. **Verify they fail:** run them. Each must fail on an assertion about the missing behaviour, not on a syntax, import or setup error.
4. **Implement:** write the minimum code that makes them pass. Don't edit the tests. If a test looks wrong, stop and ask.
5. **Verify they pass:** run the new tests until all of them pass.
6. **Verify everything:** run lint, typecheck and the full test suite. All must pass with zero warnings.

Tests check real behaviour: never mock the code under test, and never copy expected values out of the implementation.

## Hard stops

Stop and ask me instead of doing any of these:
- Silencing a type or lint error: `@ts-ignore`, `@ts-expect-error`, `any`, `# type: ignore`, `# noqa`, `eslint-disable`
- Skipping, focusing, deleting or weakening a test (`.skip`, `.only`, `xit`, `@pytest.mark.skip`, looser assertions), or editing a test just so it passes
- Getting around a check: `--no-verify`, turning off a hook, loosening lint, type or test settings, removing a CI step
- Fixing a security finding before I've confirmed the fix
- Adding a dependency, changing a database schema or migration, or touching auth, payments or secrets without telling me first

`.claude/hooks/guard.mjs` catches the common cases of the first three: suppression comments, skipped tests, edits to lint, type, test, CI and guardrail config, and `--no-verify`. When it stops you, tell me the exact error you were trying to get past.

## Definition of done

A change is done when all of these hold. Adjust them per feature.
1. Served by `npm run dev`, the site shows no console errors or failed requests from first load, through raising a piece and opening a project, and back home.
2. Screenshots at 1600×900, 1440×900 at 2× pixel ratio, 390×844 (portrait phone) and 2560×1080 show every project on its own piece, with no clipped or overlapping text.
3. Every piece can be reached and opened with the keyboard alone (Tab, Enter, Escape), and `prefers-reduced-motion` is honoured: shorter animations, and no lifting during the idle step-through.
4. A missing or slow photo degrades gracefully (the preview first, then a clear message, never a blank page), and `renderer.info` geometry and texture counts return to their home values after a project round trip.

And `node scripts/verify.mjs` passes.

## Audits and fixes

- Audits (`/security-review`, `/audit`, `/ship-check`) are read-only. Don't edit anything until I say so.
- Findings go in one table: `File | Line | Severity | Evidence | Reproduction`. Severity is **Blocker** (security, data loss, broken flow) or **Cleanup** (duplication, naming, minor edge cases).
- Fix Blockers first, one at a time, each with a failing test that reproduces it before the patch. Then re-run `node scripts/verify.mjs`.

## Reporting

End every task with the files you changed, the commands you ran and their results, and anything you skipped or aren't sure about.

## Project notes

- Stack: plain JavaScript ES modules and no build step. three.js r187 is vendored in `vendor/three/` and mapped by the import map in `index.html`. `scripts/serve.mjs` is the dev server (port 5173; `PORT` and `HOST` override it).
- Site text, photo locations and puzzle settings live in `src/config.js`. `docs/ARCHITECTURE.md` explains how the modules fit together; keep it current.
- No automated tests yet: changes are checked in a real browser. `window.__portfolio` exposes `ready`, `level`, `view`, `project`, `photo`, `open(slug)` and `home()` for scripted checks.
- Node can't import a module that imports `three`, because the bare name only resolves through the browser's import map. Tests can cover only modules that don't import it.
- The guard hook only sees the Edit and Write tools. A file changed through Bash or PowerShell (sed, redirects, scripts) skips its checks, so change repo files with Edit or Write.
