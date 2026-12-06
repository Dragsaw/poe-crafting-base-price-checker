---
title: 'The useful-transmute test lives in core'
type: feature
ticket: '1'
created: '2026-12-06'
status: built
baseline_revision: '75ff6bf6a7ec64e8bb21a6f9d51145f59afd75a3'
route: full
route_source: auto
risk: medium
review: thorough
review_source: auto
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment, deferred-ledger-audit, must-discharge-audit, ocr-delegate]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md
  - docs/prds/prd-poe-crafting-base-price-checker-2026-09-12/prd.md
  - docs/domain/game-mechanics.md
  - packages/core/src/probability.ts
  - packages/core/src/probability/test-support.ts
  - packages/core/src/probability/wand-test-support.ts
warnings: []
deferred:
  - summary: >-
      Owner decision: whether a jewel's augment takes no Minimum Modifier Level (GM-9, GM-7) instead of the recipe floor that rank applies.
    evidence: |-
      isUsefulTransmute applies recipe.modifierLevelMin to every class, as rank-crafted-row.ts:131 does. Every jewel tier in data/weights.json is level 75, so both readings agree today. Recorded in docs/stories/deferred-work.md.
    location: >-
      packages/core/src/useful-transmute/useful-transmute.ts
    severity: medium
---

<intent-contract>

## Intent

**Traces:** E03-REQ-01, INV-11, INV-13, OKR-3

**Problem:** The augment rule of the Advisor (AD-39) needs a pure `core` test that says whether one first modifier already on a magic item is a useful transmute (FR-26). `core` has only `combinationSplit`'s `useful` list, which floors both slots and scopes both to the Crafting Item Level.

**Approach:** Add one new `core` module beside `probability.ts` that composes `eligible`, `secondDraw` and `isContaining` over the caller's counting Combinations, and export it from `index.ts`. Change no existing function or test.

## Boundaries & Constraints

**Always:** INV-11: the Matched Tier is whole-tier contained in its slot's reference, and one tier of the other slot completes the **same** Combination: eligible at the item's own item level and the recipe's floor, not excluded by the Matched Tier (GM-15, GM-16), contained in the other reference. INV-13: the counting set is the caller's, built with the story 2.3 `counts` predicate under FR-38's cap. The floor applies to the augment's slot only (GM-5 to GM-8).

**Never:** change `eligible`, `secondDraw`, `isContaining`, `combinationSplit`, `rank`, Craft Cost or any existing test; use `combinationSplit(...).useful`; add a recipe-reach check at the Crafting Item Level; read prices or call `counts` inside the test; add a jewel floor-0 branch (Design Notes); parse Item Text or find the Matched Tier (story 3.2); touch `packages/advisor` (story 2.1 and 3.2).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E03-REQ-01 | GM-42 same tier number | Wand pools plus a prefix T4 % spell damage tier (65–74) and a T4 spell damage and mana hybrid; one counting Combination on spell damage 65–74 | yes for the single-line T4; no for the hybrid T4 | No error expected |
| E03-REQ-01 | Floor skips the first modifier | Matched Tier `itemLevelMin` below the perfect floor 70 (its modifier has a higher tier); other slot reachable | yes | No error expected |
| E03-REQ-01 | GM-8 on the augment | Other slot's only containing tier below the floor; a variant with a higher tier of the same modifier | yes when it is its modifier's top tier at the item's level, no when a higher tier exists; equals membership in `eligible` | No error expected |
| E03-REQ-01 | Item's own level | Other slot's only containing tier above the item's level (still within the Crafting Item Level) | no | No error expected |
| E03-REQ-01 | Exclusion | Other slot's containing tier shares the Matched Tier's `modGroup`, or its `blockedByTags` meet the Matched Tier's `addsTags` | no | No error expected |
| E03-REQ-01 | Same Combination | Matched Tier contained in A only; the augment can complete only B | no | No error expected |
| INV-13 | Counting set from `counts` | Combinations above and below the threshold, and one with `itemLevelMin` over the cap; list built with `counts(..., { craftingItemLevel })` | yes only through the counting one | No error expected |
| E03-REQ-01 | Jewel | Matched Tier `MaximumLifeOnKillPercent` T1 1–2 (level 75) on a literal Sapphire-like pool | yes with a counting suffix-first Combination and a reachable prefix; no at item level 74 for the augment, and no when the only Combination needs `ManaGainedOnKillPercentage` | No error expected |
| E03-REQ-01 | Agreement with the split | Tiers at or above the floor, item level equal to the Crafting Item Level | the test equals membership in `combinationSplit(...).useful` for each contained tier | No error expected |
| E03-REQ-01 | Empty counting set | no Combinations | no | No error expected |

</intent-contract>

## Code Map

- `packages/core/src/probability.ts` -- read only. Reuse `eligible(pool, itemLevel, modifierLevelMin)` (scope then GM-8 floor), `secondDraw(first, entries)` (GM-15, GM-16) and `isContaining(reference, entry, pool)` (whole-tier, unscoped `pool` for own intervals; default `summed`). Types `Slot`, `CombinationInput`.
- `packages/core/src/counts/counts.ts` -- read only. `counts(entry, published, options)`; tests use it to build the counting list.
- `packages/core/src/index.ts` -- add one export block for the new function and its input type, under the probability term block.
- `packages/core/src/probability/test-support.ts`, `wand-test-support.ts` -- read only; reuse `tier`, `line`, `pools`, `band`, `wandPools`, `entryOn`, stat constants. Build any new tiers inside the new test file.
- `packages/core/src/craft-cost.ts` -- `isJewelCategory` only changes Craft Cost; `rank-crafted-row.ts:131` passes `recipe.modifierLevelMin` for every class, jewels included.

## Tasks & Acceptance

**Execution:**
- [x] `packages/core/src/useful-transmute/useful-transmute.ts` -- add `isUsefulTransmute(input): boolean` with `UsefulTransmuteInput { pools: WeightsClassPools; matched: ModifierWeight; slot: Slot; itemLevel: number; recipe: Pick<CraftRecipe, 'modifierLevelMin'>; counting: readonly CombinationInput[] }` -- the AD-39 test, one JSDoc line citing AD-39 and FR-26.
- [x] `packages/core/src/index.ts` -- export `isUsefulTransmute` and `UsefulTransmuteInput` -- Contract index, `core/index.ts`.
- [x] `packages/core/src/useful-transmute/useful-transmute.test.ts` -- one test per I/O matrix row, literal pools only, the counting list through `counts` -- E03-REQ-01 verification table.

**Acceptance Criteria:**
- E03-REQ-01: WHEN a caller imports `@poe/core`, the package shall export `isUsefulTransmute` taking pools, a Matched Tier and its slot, the item level, a recipe and the counting Combinations.
- E03-REQ-01: WHEN `pnpm check` runs, the existing `probability/`, `rank/`, `counts/` and `pick-up/` suites shall pass with no edited test file.

## Implementation Notes

- Files: `packages/core/src/useful-transmute/useful-transmute.ts` (new), `packages/core/src/useful-transmute/useful-transmute.test.ts` (new, 17 tests), `packages/core/src/index.ts` (one export block). No existing source or test file changed.
- The module sits in its own folder because `test/directory-structure.test.ts` caps `packages/core/src` at 25 TypeScript files (Plan Change Log).
- The GM-42 tiers carry `tierLabel: 'T4'`; the test tells them apart by containment, as the Matched Tier lookup of story 3.2 will.
- Jewels: no branch, the recipe's floor applies as in `rank` (Design Notes). Owner decision surfaced in the PR.
- Verified: the new suite passes, `pnpm check` passes 8 of 8, the existing-test diff-stat is empty, `packages/web` does not reference the module. The implementer broke the function four ways (no exclusions, level 82 for the augment, no floor, no Matched Tier containment) and the suite failed each time.
- After review: the `counting` JSDoc says "of this class", and a ticket note on entry 2 (story 3.2) names the class-scoped counting list, the `pools[slot]` precondition and the open jewel decision.

## Plan Change Log

- The module and its test live in `packages/core/src/useful-transmute/` (`useful-transmute.ts`, `useful-transmute.test.ts`), not beside `probability.ts`: two new files put `packages/core/src` at 27 TypeScript files, above the cap of 25 in `test/directory-structure.test.ts`. The `counts/` module has the same layout. The verification command becomes `pnpm --filter @poe/core exec vitest run src/useful-transmute/`, and the diff-stat exclusion becomes `':!packages/core/src/useful-transmute/useful-transmute.test.ts'`.

## Review Triage Log

### 2026-12-06 — Review pass
- verdicts: 19 findings — high 0, medium 4, low 9, false 6, maybe-false 0
- findings:
  - `[false]` `[reject]` blind-hunter: a weight-0 Matched Tier is never useful — every weight-0 tier in data/weights.json is `weightSource: not-in-game` (8 jewel tiers), so no item carries one; `isContaining`'s weight-0 rule is the model's own (AD-11).
  - `[low]` `[reject]` blind-hunter: Tasks and Approach name paths beside probability.ts — plan text only, no code defect; the task paths were corrected anyway and the Plan Change Log records the move.
  - `[medium]` `[defer]` blind-hunter: the jewel floor decision has no durable owner — grouped with the jewel rows below; deferred-work.md entry and frontmatter `deferred` item added.
  - `[false]` `[reject]` blind-hunter: lenses listed without a triage record — this entry is that record; it was written after the lenses ran.
  - `[low]` `[patch]` blind-hunter: the mod-group and same-Combination tests assert only false — positive controls added.
  - `[low]` `[patch]` blind-hunter: GM-42 test separates the T4 tiers only by range; no hybrid reference case — a hybrid-reference Combination case added (true for the hybrid T4, false for the single-line T4). A hybrid line inside a single-line band is `isContaining`'s unchanged behaviour, guarded by the line-set completeness check (AD-17).
  - `[false]` `[reject]` blind-hunter: the exclusion direction is untested — `secondDraw`/`isExcludedBy` are reused unchanged, and their one-way semantics (the augment's `blockedByTags` against the first's `addsTags`, GM-16) are pinned by probability/blocking-tags.test.ts.
  - `[low]` `[patch]` blind-hunter: nothing checks that `matched` belongs to `pools[slot]` — the input JSDoc states the precondition; a runtime guard would add surface for a caller (story 3.2) that takes the tier from that pool.
  - `[low]` `[patch]` blind-hunter: `Case.recipe` restates the recipe type — now `Pick<CraftRecipe, 'modifierLevelMin'>`.
  - `[false]` `[reject]` blind-hunter: no test shows divergence when the item level is below the Crafting Item Level — "reads the item's own level" (79 against 80, cap 82) shows it.
  - `[false]` `[reject]` edge-case-hunter: weight-0 Matched Tier — same refutation as above.
  - `[low]` `[patch]` edge-case-hunter: slot and pool mismatch — same row as the JSDoc precondition patch.
  - `[low]` `[reject]` edge-case-hunter: NaN or non-integer item level — the parser of story 3.2 supplies an integer; a guard adds branches for a state no caller produces.
  - `[low]` `[reject]` edge-case-hunter (claim): task paths — plan text, corrected.
  - `[low]` `[reject]` edge-case-hunter (claim): "counting list through `counts`" overstated — the raw list is a deliberate assertion that the function trusts its caller (story: "The caller shall pass").
  - `[medium]` `[patch]` verification-gap: no fixture pins the unscoped pools for own intervals (AD-11) — overlapping-tier cases added for the Matched Tier's slot and the augment's slot.
  - `[medium]` `[defer]` intent-alignment: jewel reading R2a against R2b — deferred with the jewel group.
  - `[false]` `[reject]` intent-alignment: counting set enforced by the caller, not the test — matches the story's "The caller shall pass" requirement.
  - `[medium]` `[defer]` deferred-ledger-audit: the jewel carve-out needs a ledger entry — entry appended to docs/stories/deferred-work.md.
  - must-discharge-audit and ocr-delegate: no findings.

## Design Notes

The other slot is `slot === 'prefix' ? 'suffix' : 'prefix'`. Compute the augment candidates once, then test each Combination:

```ts
const augments = secondDraw(matched, eligible(pools[other], itemLevel, recipe.modifierLevelMin));
return counting.some((c) => isContaining(c[slot], matched, pools[slot]) && augments.some((e) => isContaining(c[other], e, pools[other])));
```

The Matched Tier is not passed through `eligible` and its level is not checked: it is on the item already, from any source (AD-39). The Crafting Item Level enters only through the caller's counting list.

Jewels: the story asks for the recipe "the way `core` already applies it to jewels". `core` applies the recipe's floor to jewel probabilities like any class and zeroes only the Craft Cost (`rank-crafted-row.ts:131`, `craft-cost.ts:42`). So the test has no jewel branch. Every jewel tier in `data/weights.json` is level 75, above both floors, so the GM-9 reading (basic augment, no floor) gives the same answers on today's data. Reported in the PR for the owner.

No memo here: story 3.2 owns the memo (E03-REQ-05).

## Verification

**Commands:**
- `pnpm --filter @poe/core exec vitest run src/useful-transmute/` -- expected: all pass.
- `pnpm check` -- expected: pass.
- `git diff --stat 75ff6bf6a7ec64e8bb21a6f9d51145f59afd75a3 -- '*.test.ts' ':!packages/core/src/useful-transmute/useful-transmute.test.ts'` -- expected: empty.

**Agent browser checks:** not required. The page cannot change: no file under `packages/web/` imports the new module (`grep -rn "isUsefulTransmute\|useful-transmute" packages/web` is empty), and no existing `core` function changes, so `rank` and `pickUpPurposes` return what they returned.

## Auto Run Result

Status: built

- **Change:** `core` exports `isUsefulTransmute` (AD-39, FR-26): the Matched Tier is whole-tier contained in a counting Combination, and one tier of the other slot completes that same Combination, eligible at the item's own item level and the recipe's floor, after the Matched Tier's exclusions. The floor applies to the augment only.
- **Files:** `packages/core/src/useful-transmute/useful-transmute.ts` (new, the test), `packages/core/src/useful-transmute/useful-transmute.test.ts` (new, 19 tests), `packages/core/src/index.ts` (one export block), `docs/stories/deferred-work.md` (the jewel decision), this plan.
- **Review:** 19 findings. Patched 6 rows (1 medium: own-interval overlap tests; 5 low: positive controls, hybrid reference case, `matched` precondition, recipe contract type). Deferred 1 group (the jewel floor decision, 3 medium rows). Rejected 12 rows with the reasons in the triage log (6 false, 6 low or descriptive).
- **Follow-up review recommended:** false (patched: 0 high, 1 medium, 5 low).
- **Verification:** `pnpm --filter @poe/core exec vitest run src/useful-transmute/` passes 19 of 19. `pnpm check` passes 8 of 8. The diff-stat of existing test files since the baseline is empty. `packages/web` does not reference the module, so the agent browser check list does not apply (Verification).
- **Residual risks:** the jewel floor reading (deferred-work.md); A-4, tier containment against a rolled-value test on a two-number line (accepted).
