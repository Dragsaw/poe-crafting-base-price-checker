---
title: 'ADV-13: one active-recipe narrowing for the pick-up filter and the ranked list'
type: refactor
ticket: ''
created: '2026-11-30'
status: built
baseline_revision: 'f6dff3e6aed8a40889e8984577a972af1ab31241'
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

**Problem:** The active-recipe narrowing of ranked rows is written twice: `classValuesOf` in `packages/core/src/pick-up/pick-up.ts` tests `row.recipeId !== recipeId`, and `forRecipe` in `packages/web/src/list/active-ranking.ts` tests `row.kind === 'raw' || row.recipeId === id` for `ordering` and `unpricedCrafted`. If the two drift, the Pick-up Filter and the ranked list judge a recipe's rows differently, which FR-35 forbids (`docs/reviews/review-epic-6-diff.md` ADV-13, deferred from `docs/stories/epic-6-retro-2026-11-01.md`).

**Approach:** Export one `core` predicate, `isUnderRecipe(row, recipeId)` (a raw row always, a crafted row when its `recipeId` is the active one), and use it in `classValuesOf` and in the `ordering` and `unpricedCrafted` filters of `forRecipe`. Add a web test that runs both callers on one ranking with rows under two recipes and shows that the classes the filter names for a recipe equal the crafted classes `forRecipe` keeps for it. The `unrankable` filter (class-wide items kept) and the `uncostableRecipes` lookup are a different rule on different records and stay as they are. Behaviour does not change.

</intent-contract>

## Implementation Notes

Oneshot route: about 50 changed lines in four files, one new predicate and one test, no behaviour change.

Agent browser checks: exempt by rule 1 of `_bmad/custom/prompts/agent-browser-checks.md`. The page cannot change: the new predicate is the same boolean expression that both callers already evaluate, so every ranking narrows to the same rows as before. Existing web and core tests cover both callers' output.

Files touched:
- `packages/core/src/rank-order.ts` -- adds `isUnderRecipe`.
- `packages/core/src/index.ts` -- exports `isUnderRecipe`.
- `packages/core/src/pick-up/pick-up.ts` -- `classValuesOf` uses `isUnderRecipe`.
- `packages/web/src/list/active-ranking.ts` -- `forRecipe` uses `isUnderRecipe` for `ordering` and `unpricedCrafted`.
- `packages/web/src/pick-up-filter/active-recipe.test.ts` -- new cross-caller test, 3 cases after review.

Surprise: the first layout put the predicate in a new `packages/core/src/active-recipe.ts` and the test in `packages/web/src/list/`. `test/directory-structure.test.ts` then failed: both directories went to 26 TypeScript files, above the cap of 25. The predicate moved into `rank-order.ts`, which already holds the row comparators, and the test moved to `pick-up-filter/` (9 files). A later lint run rejected a `flatMap` that wrapped each value in an array (`unicorn/no-unnecessary-array-flat-map`). The test now uses a type-guard `filter` and a `map`.

## Plan Change Log

## Review Triage Log

### 2026-11-30 — Review pass
- verdicts: 4 findings — high 0, medium 0, low 3, false 1, maybe-false 0
- lenses with no findings: deferred-ledger-audit, must-discharge-audit, impeccable-design-review, ocr-delegate
- findings:
  - `[false]` `[reject]` quick: the diff does not remove the ADV-13 entry from `docs/stories/deferred-work.md` — the intent forbids this run to edit the ledger. The caller (`deferred-work-sweep`) removes the entry in the last commit of the branch.
  - `[low]` `[patch]` quick: the cross-caller test proves equality only for positive-EV rows, but its name claims every crafted class the list keeps — added a `Rings` row with EV 0 under `greater`. The equality case now compares the filter with the list's worth-crafting classes (EV above 0). The second case asserts that the list keeps `Rings` under `greater` and the filter drops it.
  - `[low]` `[patch]` quick: the `undefined` recipe case is vacuous, because both sides are empty whatever the callers do — deleted that case.
  - `[low]` `[patch]` quick: the JSDoc of the `index.ts` re-export repeats the JSDoc of the definition in `rank-order.ts` — shortened the barrel label to `The active-recipe narrowing (FR-35).`

## Verification

**Commands:**
- `pnpm vitest run packages/core/src/pick-up packages/web/src/list packages/web/src/pick-up-filter` -- expected: all pass, including the 3 tests of `packages/web/src/pick-up-filter/active-recipe.test.ts`.
- `pnpm check` -- expected: 8 passed, 0 failed.

## Auto Run Result

Status: built

**Summary:** `isUnderRecipe(row, recipeId)` in `packages/core/src/rank-order.ts`, which `@poe/core` exports, is now the one active-recipe narrowing of ranked rows. `classValuesOf` (Pick-up Filter) and `forRecipe` (`ordering` and `unpricedCrafted` of the ranked list) both call it. Behaviour does not change. A web test runs both callers on one ranking with rows under two recipes. It shows that the filter's classes for a recipe equal the worth-crafting classes that `forRecipe` keeps for it.

**Files changed:**
- `packages/core/src/rank-order.ts` -- the predicate.
- `packages/core/src/index.ts` -- its export.
- `packages/core/src/pick-up/pick-up.ts` -- `classValuesOf` calls it.
- `packages/web/src/list/active-ranking.ts` -- `forRecipe` calls it.
- `packages/web/src/pick-up-filter/active-recipe.test.ts` -- the cross-caller test (3 cases).

**Review:** quick set, 5 lenses, 4 findings. 3 low findings were patched (the test's EV scope, the vacuous `undefined` case, the duplicated barrel JSDoc). 1 finding was rejected as false (the ledger removal belongs to the caller). Nothing was deferred.

**Follow-up review recommended:** false. Patched: high 0, medium 0, low 3.

**Verification:** after the patches, `pnpm vitest run packages/core/src/pick-up packages/web/src/list packages/web/src/pick-up-filter` passed: 32 files, 354 tests. `pnpm check` passed: 8 passed, 0 failed. Agent browser checks are exempt (see Implementation Notes): the page cannot change.

**Residual risks:** none known. The `unrankable` filter and the `uncostableRecipes` lookup in `forRecipe` keep their own recipe tests by design (see Intent).
