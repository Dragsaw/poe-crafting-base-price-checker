---
title: 'Run the NFR-6 timed cases alone on CI'
type: bugfix
ticket: ''
created: '2026-12-07'
status: in-progress
baseline_revision: 'cb587daaa503ad30a1c03760343cc4de359476cf'
route: oneshot
route_source: auto
risk: low
review: ''
review_source: ''
lenses_ran: []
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
- Agent browser checks: exempt. The diff touches only a test comment under `packages/core/`, CI config and docs, so the page cannot change.

## Verification

**Commands:**
- `RANK_BUDGET_TIMING=off pnpm test:data` -- expected: pass, timed cases skipped.
- `pnpm test:budget` 30 times while every core runs a busy loop -- expected: 30 passes.
- `pnpm check` -- expected: pass.
- CI: `test.yml` green on 3 consecutive runs of the PR; each log lists the timed cases as passed.
