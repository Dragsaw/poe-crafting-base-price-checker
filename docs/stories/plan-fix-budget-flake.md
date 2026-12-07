---
title: 'Run the NFR-6 timed cases alone on CI'
type: bugfix
ticket: ''
created: '2026-12-07'
status: built
baseline_revision: 'cb587daaa503ad30a1c03760343cc4de359476cf'
route: oneshot
route_source: auto
risk: low
review: quick
review_source: auto
lenses_ran: [quick, deferred-ledger-audit, must-discharge-audit, ocr-delegate]
review_loop_iteration: 0
context:
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/AGENT-WORKFLOW.md
  - docs/stories/spec-epic-7-retro-item-5-nfr-6-guard-for-the-crafted-path.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The timed cases of `packages/core/src/rank/budget.data.test.ts` (the NFR-6 gross-regression gate, AD-24) fail on the `test.yml` runner. Both failures of 2026-12-07 had all five samples over 250 ms (283–489 ms at L 82, memo empty), while the same case alone takes about 75 ms on a dev machine. The runner measures stage B contention (`test`, `test:data` and `build` in parallel, plus the advisor's `augment-budget.data.test.ts` in a sibling worker), not `rank`.

**Approach:** On `test.yml`, run `pnpm check` with `RANK_BUDGET_TIMING=off`, then a separate step that runs only the timed `*budget.data.test.ts` files, one file at a time, with timing on. The budget, the statistic (fastest of 5) and `pnpm check`'s stages stay as they are (spec-epic-7-retro-item-5, human decision 2026-11-15). AD-24's 100 ms binds "a mid-range machine", so the gate measures `rank` without sibling load and does not claim the 100 ms bound.

**Success signal:** three consecutive green `test.yml` runs on the PR, each log showing the timed cases ran (not skipped); 30 local runs of the new step under full-core load pass.

</frozen-after-approval>

## Implementation Notes

Oneshot: a workflow step, one package script and three doc sentences, about 30 lines.

- `RANK_BUDGET_TIMING` gates both budget files (core and advisor), so both move to the isolated step. The advisor gate (50 ms) has the same exposure.
- Agent browser checks: exempt. The diff touches only the two budget test files (comments and a sample annotation), CI config, `package.json` scripts and docs, so the page cannot change.
- The coordinator chose the local proof (2026-12-07): 30 runs of `pnpm test:budget` on a normal machine with no artificial load, plus the CI probe samples, and 5 consecutive green CI runs with their samples in the PR description. A first try under 12 busy loops on 12 logical cores gave 21/30. A saturated machine uses up the gate's headroom, and the fix works by removing load.
- Each timed case now calls `annotate` with its samples, so a passing CI run prints them (the coordinator asked for the samples in the PR).

## Review Triage Log

Pass 1 (quick, deferred-ledger, must-discharge, OCR). Deferred-ledger, must-discharge and OCR: no findings. Quick: 9 findings, verdicts high 0, medium 1, low 6, false 2.

- false -- the branch head is the 1 ms probe: the probe commit was temporary by design, and the revert is committed with these fixes.
- medium, patch -- the `budget.data` filter is the only link between a timed file and CI: `AGENT-WORKFLOW.md` now states that a test that reads `RANK_BUDGET_TIMING` goes in a `*budget.data.test.ts` file.
- low, patch -- a green `test:budget` cannot show its timed cases ran: each timed case now annotates its samples, so the log shows them. Skips through an env or `isRuleReached` were rejected as unreachable on the `test.yml` step.
- low, patch -- the `deploy.yml` header named only the core file: it now names the `*budget.data.test.ts` files.
- low, patch -- the memlog said "fastest of 5" for both files, and the advisor file uses the median: it now says "each file's statistic".
- low, patch -- the memlog entry copied the commit's rationale and rejected options: cut to the decision.
- low, patch -- the plan's exemption note left out the advisor file: corrected.
- low, patch -- the new test comments dropped the deploy reason: restored, with the `test.yml` step after it.
- false -- `test:budget` re-runs the non-timed cases first: the CI probe alone gave 39-86 ms with that order, so warm-up state does not threaten the bound.

## Verification

**Commands:**
- `RANK_BUDGET_TIMING=off pnpm test:data` -- expected: pass, timed cases skipped.
- `pnpm test:budget` 30 times on a normal machine, no artificial load -- expected: 30 passes.
- `pnpm check` -- expected: pass.
- CI: `test.yml` green on 5 consecutive runs of the PR (the coordinator raised 3 to 5); each log lists the timed cases as passed, with their samples.
