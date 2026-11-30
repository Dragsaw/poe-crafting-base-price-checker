---
title: 'VG-2: test that the pick-up filter download never calls the File System Access API'
type: chore
ticket: ''
created: '2026-11-30'
status: built
baseline_revision: '28569374d70ce9713548de43421f3a0d768d1711'
route: 'oneshot'
route_source: 'auto'
risk: 'low'
review: 'quick'
review_source: 'auto'
lenses_ran: [quick, deferred-ledger-audit, must-discharge-audit, impeccable-design-review, ocr-delegate]
review_loop_iteration: 0
followup_review_recommended: false
context: []
warnings: []
deferred: []
---

<intent-contract>

## Intent

**Problem:** `saveFilter` in `packages/web/src/pick-up-filter/PickUpFilter.tsx` saves through a `Blob` behind `<a download>` (AD-15, AD-24), but jsdom defines no `showSaveFilePicker`, so a feature-detected save-picker branch would pass every test (`docs/reviews/review-epic-6-diff.md` VG-2, deferred from `docs/stories/epic-6-retro-2026-11-01.md`).

**Approach:** Add one web test to `packages/web/src/App/pick-up-filter-download.test.tsx` that stubs `showSaveFilePicker` on the global as a spy, downloads the filter through the modal, and asserts the spy was never called while the `Blob` download still happened as `crafting-bases.filter`. Test-only: no production code changes.

</intent-contract>

## Implementation Notes

Oneshot: one test added to an existing file (about 20 lines), reusing `captureDownloads`, `ready`, `openFilterModal`, `enterName` and `downloadAction` from `pick-up-filter-support.tsx`. The global stub uses `vi.stubGlobal` and is undone with `vi.unstubAllGlobals` in `onTestFinished`, as `chase-and-rules.test.tsx` does in its `afterEach`.

Agent browser checks: exempt. The change adds a test file case only; no file the page bundles changes, so the page cannot change.

Files touched: `packages/web/src/App/pick-up-filter-download.test.tsx` (one test, `onTestFinished` import). Mutation checks: a synchronous feature-detected picker call at the top of `saveFilter`, and (after review) one inside its deferred `setTimeout`, each made the new test fail; both reverted.

## Review Triage Log

### 2026-11-30 — Review pass
- verdicts: 3 findings — high 0, medium 1, low 1, false 1, maybe-false 0
- findings:
  - `[medium]` `[patch]` The no-picker assertion ran before `await flush()`, so a picker call deferred to a timer or promise would pass. — Moved `expect(picker).not.toHaveBeenCalled()` after `await flush()`; a mutation calling the picker inside the deferred `setTimeout` now fails the test.
  - `[low]` `[patch]` The test comment cited AD-24, which is dataset delivery, not the save path. — Spine confirms AD-15 (line 920) and AD-31 (line 1998) own the File System Access ban; comment now cites AD-15, AD-31.
  - `[false]` `[reject]` The VG-2 ledger entry stays in `docs/stories/deferred-work.md`. — The intent forbids this build to edit the ledger; the calling sweep removes the entry in the last commit of the branch.

Lenses deferred-ledger-audit, must-discharge-audit, impeccable-design-review and ocr-delegate reported no findings.

## Auto Run Result

Status: built

- Summary: added a web test that stubs `showSaveFilePicker` as a spy, downloads the Pick-up Filter through the modal, and asserts one Blob download named `crafting-bases.filter` and no picker call after pending work settles.
- Files changed: `packages/web/src/App/pick-up-filter-download.test.tsx` — new VG-2 test; this plan file.
- Review: 2 patches applied (1 medium, 1 low), 0 deferred, 1 rejected (ledger edit belongs to the caller).
- Follow-up review recommended: false (no high patched, one medium patched).
- Verification: `vitest run src/App/pick-up-filter-download.test.tsx` 7 passed; both mutations failed the new test and were reverted. `pnpm check` runs in the caller's done gate after the rebase.
- Residual risks: a picker call made later than five macrotask turns after the click would not be seen; no such code path exists.

## Verification

**Commands:**
- `pnpm --filter @poe/web exec vitest run src/App/pick-up-filter-download.test.tsx` -- expected: all tests pass, including the new VG-2 test.
- Mutation check: temporarily add a feature-detected `showSaveFilePicker` call to `saveFilter`; the new test must fail; then revert. -- expected: the test fails under the mutation and passes after revert.
- `pnpm check` -- expected: 8 passed, 0 failed.
