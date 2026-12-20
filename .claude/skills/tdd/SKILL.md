---
name: tdd
description: Build or change behaviour test-first from a spec. Writes failing tests, confirms they fail, implements the minimum code, confirms they pass, then runs lint, typecheck and the full test suite. Use when asked for TDD or test-first work.
argument-hint: <spec, or a path to a spec file>
---

Spec: $ARGUMENTS

Follow the TDD gates in CLAUDE.md, and show the command output at each gate.

1. **Criteria.** Read the spec (if it's a file path, open the file). Restate it as numbered, testable behaviours covering the happy path, failure cases and edge cases. If anything is ambiguous, ask before writing tests.
2. **Failing tests.** Write tests for every criterion, following the repo's existing test layout and style. No implementation code yet.
3. **Verify they fail.** Run only the new tests, with the "One test file" command in CLAUDE.md. Each must fail on an assertion about the missing behaviour. If one fails on a syntax, import or setup error, fix the test setup and run them again. Then stage the test files with `git add` so any later edit to them shows up in `git diff`.
4. **Implement.** Write the minimum code that makes the tests pass. Don't touch the test files. If a test seems wrong, stop and ask me.
5. **Verify they pass.** Run the new tests until every one passes.
6. **Verify everything.** Run lint, typecheck and the full test suite with the commands in CLAUDE.md. All must pass with zero warnings. Then run `git diff --stat -- <the test files>`: it must be empty, which shows the tests didn't change after step 3.
7. **Report.** Give a table of criterion → test name → result, the final command outputs (trimmed), the files you changed, and anything you weren't sure about.
