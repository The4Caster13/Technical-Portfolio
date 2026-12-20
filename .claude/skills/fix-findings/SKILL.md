---
name: fix-findings
description: Fix audit findings one severity tier at a time. Triage first, then give each Blocker a failing regression test before the smallest patch, then re-run the deterministic checks.
argument-hint: "[finding numbers, e.g. 1 3]"
disable-model-invocation: true
---

Use the findings table from `/audit` or `/security-review` earlier in this conversation, or the one I paste. Arguments: "$ARGUMENTS" (the finding numbers to fix; if empty, all Blockers).

1. **Triage.** Mark each finding Valid or False positive, with one line of reasoning. Group the valid ones into Blockers and Cleanup. Show me the triage and wait for my OK before changing anything.
2. **Fix Blockers one at a time.** For each one:
   1. Write a failing test that reproduces it. Run it and show it failing for the right reason.
   2. Apply the smallest patch that makes it pass. Surgical changes only.
   3. Run the test again and show it passing.

   For a security finding, describe the fix and wait for my confirmation before you apply it.
3. **Re-verify.** Run `node scripts/verify.mjs`. Fix any regression your patches caused, and report anything else that fails.
4. **Report.** For each finding, give the test, the patch (files and lines) and the result. Then ask whether to do the Cleanup tier.
