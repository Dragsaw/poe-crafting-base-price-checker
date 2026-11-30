---
title: 'Test a level-toggle click during the cold load'
type: chore
ticket: ''
created: '2026-11-30'
status: built
baseline_revision: 'dd9e4b19e93c3aa43f35ce5339f7b0787781f2b8'
route: oneshot
route_source: auto
risk: low
review: quick
review_source: auto
lenses_ran: [quick, deferred-ledger-audit, must-discharge-audit, impeccable-design-review, ocr-delegate]
review_loop_iteration: 0
followup_review_recommended: false
context: []
warnings: []
deferred: []
---

<intent-contract>

## Intent

**Problem:** During the cold load (state 22) `pendingControls` renders a live level toggle, but no test clicks it before the artifacts arrive. A no-op `onLevelChange` in `renderPending` (`packages/web/src/App.tsx`) would pass every test (deferred-work.md entry from the spec-7-4 review).

**Approach:** Add one test to `packages/web/src/level/level-toggle.test.tsx` that holds the artifacts behind a gate, clicks `79` while the frame is busy, checks the stored level, then opens the gate and checks that the first ready render ranks at 79. Let the craft-recipe `serveWorld` test helper take an optional gate so the level world can be held.

</intent-contract>

## Implementation Notes

Oneshot: a test-only change of about 30 lines in two test files. No product code changes, so the page cannot change; the agent browser checks rule exempts this plan (rule 1: the change touches only test files and test support under `packages/web/`, which the built page never loads).

- `serveWorld` (`packages/web/src/recipe/craft-recipe/test-support.tsx`) takes an optional `held` promise and wraps each answer it builds as a `gated` answer. Keys it does not override still answer at once with the valid bodies; one held artifact keeps the frame pending.
- The new test sits in `packages/web/src/level/level-toggle.test.tsx` beside the other level-toggle tests and reuses `levelWorld()` and the "Switch to 79" expectations.
- Surprise: Serena `replace_content` wrote CRLF line endings; the lint-on-edit hook caught it and the files were converted back to LF.

## Review Triage Log

### 2026-11-30 — Review pass
- verdicts: 2 findings — high 0, medium 0, low 1, false 1, maybe-false 0
- findings:
  - `[low]` `[reject]` New test: a failed assertion before `held.open()` leaves the gate shut, so the held requests could leak into later tests — the harm only follows a test that already fails, `afterEach` unmounts the app, and a never-settled promise does not hang Vitest; the fix adds a `try`/`finally` guard, more than a direct correction.
  - `[false]` `[reject]` `serveWorld` duplicates `gatedArtifacts()` and leaves keys it does not override ungated — `gatedArtifacts()` gates every key behind its own gate with the valid bodies after, a different job; the ungated keys answer valid bodies as before, and one held artifact keeps the load pending, so no test reads a wrong state.

## Verification

**Commands:**
- `pnpm vitest run packages/web/src/level/level-toggle.test.tsx` -- expected: all tests pass, including the new cold-load test.
- Mutation check: make `onLevelChange` in `renderPending` a no-op, run the new test, see it fail, then revert -- expected: the test fails on the mutation.
- `pnpm check` -- expected: passes.

## Auto Run Result

Status: built

- **Summary:** a new web test clicks the level toggle during the cold load (state 22). It checks that `79` is active and stored while the frame is busy, and that the first ready render ranks at 79.
- **Files changed:**
  - `packages/web/src/level/level-toggle.test.tsx`: the new cold-load test.
  - `packages/web/src/recipe/craft-recipe/test-support.tsx`: `serveWorld` takes an optional gate that holds the world's artifacts.
- **Review findings:** 2 (OCR lens), both rejected (see the Review Triage Log). No patches applied, nothing deferred. The other four lenses found nothing.
- **Follow-up review:** false. No patched entries (high 0, medium 0, low 0).
- **Verification:**
  - `pnpm vitest run packages/web/src/level/level-toggle.test.tsx`: 13 passed.
  - Mutation check: a no-op pending `onLevelChange` fails the new test (`expected [ '82' ] to deeply equal [ '79' ]`). The mutation was reverted.
  - `pnpm check`: 8 passed, 0 failed.
- **Residual risks:** none known.
