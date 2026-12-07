---
title: 'Augment or vendor at the vendor, end to end'
type: feature
ticket: 2
created: '2026-12-07'
status: in-review
baseline_revision: 'a8a14997ee7c086af104b3b6bacf5e1d3563d476'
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
  - docs/initiative-augment-advisor/arch-spine-2026-12-06/captures/magic-body-armour.txt
  - docs/initiative-augment-advisor/arch-spine-2026-12-06/captures/magic-jewel.txt
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/WEIGHTS-FILE-SCHEMA.md
  - docs/domain/game-mechanics.md
warnings: [oversized]
deferred: []
---

<intent-contract>

## Intent

**Traces:** E03-REQ-02, E03-REQ-03, E03-REQ-04, E03-REQ-05, E03-REQ-06, E03-REQ-07; INV-7, INV-11, INV-15; OKR-1, OKR-3

**Problem:** A one-modifier magic item ends in story 2.5's provisional `one-modifier` No-Verdict. The Advisor cannot yet say augment or vendor.

**Approach:** In `advisor/domain/`, find the Matched Tier (AD-38), add AD-40's step-6 causes in place of `one-modifier`, and decide augment or vendor with `core`'s `isUsefulTransmute` through a memo per Local Data and Settings Line (AD-39). The tap log keeps the Item Text of a tier cause (AD-42).

## Boundaries & Constraints

**Always:** INV-11: augment iff the Matched Tier is a useful transmute at the item's own item level, the recipe's floor and the counting Combinations under the Settings Line's Crafting Item Level cap (OQ-31); else vendor. INV-15: a class with no tracked crafted Combination gives vendor; every other missing ground is a named cause, never vendor. INV-7: a tap does at most one memo fill and no work over every class beyond the lazy index build after a settings change. AD-40's order: steps 1 to 5 unchanged, then Unrankable, no Weights File, tier cause, then the rule.

**Never:** change `core` (no new exports, no edit to `isUsefulTransmute`, `rank` or the counts predicate); change the sell path's outcomes for two-modifier items (story 2.5) or the tap path (story 2.1) beyond the one tap-handler line below; add the *other league* guard (story 4.2); add a jewel floor-0 branch (deferred GM-9 decision); read a corruption mark (OQ-40); show odds on the Badge.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E03-REQ-02 | body armour capture | suffix T5 `14.6(13.1-18)` vs the `Body_Armours_dex_int` suffix pool | the one `LifeRegeneration` T5 tier | — |
| E03-REQ-02 | jewel capture | suffix T1 `1(1-2)%` vs `Sapphire` suffix pool | the one `MaximumLifeOnKillPercent` T1 tier | — |
| E03-REQ-02 | exact ranges | range `13.1-18` vs a tier `13-18` | no match | *modifier matches no tier* |
| E03-REQ-03 | several tiers | a literal pool with two tiers of one label, stat and range in one slot | *several tiers* | — |
| E03-REQ-03 | no tier | a range no tier has; a weights line with `statId: null` | *modifier matches no tier* | — |
| E03-REQ-03 | no Weights File | tracked class, one modifier, `weights.json` absent | *no Weights File* | — |
| E03-REQ-03 | Unrankable | tracked class whose pool is absent, `partial`, has an empty slot, or fails a cross-file check | *Unrankable class* | — |
| E03-REQ-03 | order | Unrankable class and absent Settings Line | *no Settings Line* | — |
| E03-REQ-04 | augment / vendor | jewel capture with a counting Combination it completes; then threshold above its price | augment; vendor | — |
| E03-REQ-04 | no tracked class | one modifier, class has no crafted tracked entry | vendor | — |
| E03-REQ-05 | memo | 1,000 taps, one class, item level, tier | one fill; a swap or a change of threshold, recipe or Crafting Item Level refills | — |
| E03-REQ-06 | tier cause log | a tap ending *several tiers* or *modifier matches no tier* | its AD-42 line keeps the Item Text | — |

</intent-contract>

## Code Map

- `packages/advisor/src/domain/verdict-assembly.ts` -- `decideTap`; replace the `one-modifier` return with the step-6 path; `readLines` must hand back the resolved modifiers, not only rolled lines.
- `packages/advisor/src/domain/item-resolve.ts` -- `resolveLine` knows every catalogue id of a text; add them to `ResolvedLine` (`statIds`) so the tier match can use a shared text's ids.
- `packages/advisor/src/domain/sell-index.ts` -- `buildAdvisorIndices` (swap time) gains the Unrankable class keys; `sellIndexOf`'s WeakMap memo is the pattern for the augment index.
- `packages/advisor/src/domain/no-verdict-cause.ts`, `verdict.ts`, `badge-content.ts`, `badge-copy.ts`, `src/badge/badge.css` -- the closed unions, Badge words (provisional, OQ-35) and the augment style.
- `packages/advisor/src/shell/tap-record.ts` -- outcome enum; keep `one-modifier` as a legacy literal like `empty`; JSDoc of `itemText`.
- `packages/advisor/src/shell/tap-handler.ts:153` -- AD-41-gated file: one line changes to call a domain predicate.
- `packages/advisor/scripts/latency.test.ts` -- uses `one-modifier`.
- `packages/advisor/src/shell/test-support/verdict-fixtures.ts`, `fixtures/weights.extract.json` -- the extract's `Sapphire` and `Body_Armours_dex_int` prefix pools are trimmed to empty; grow them from `data/weights.json`.
- `@poe/core` exports to reuse: `isUsefulTransmute`, `counts`, `poolOf`, `isEmptyPool`, `crossFileChecks`, `CombinationInput`, `Slot`.

## Tasks & Acceptance

**Execution:**
- [x] `packages/advisor/fixtures/weights.extract.json` -- copy the real prefix pools of `jewel/Sapphire` and `armour.chest/Body_Armours_dex_int` from `data/weights.json` -- the captures' classes must be rankable in tests.
- [x] `packages/advisor/src/domain/item-resolve.ts` -- add `statIds` (all catalogue ids of the matched text) to `ResolvedLine` -- shared-text tier match.
- [x] `packages/advisor/src/domain/matched-tier.ts` (+ `.test.ts`) -- `matchTier(pool, modifier)` returns the tier, `no-matching-tier` or `several-tiers` -- AD-38.
- [x] `packages/advisor/src/domain/sell-index.ts` -- `unrankable: ReadonlySet<string>` in `AdvisorIndices`, built at swap from the Weights File and `crossFileChecks` -- FR-4, OQ-42.
- [x] `packages/advisor/src/domain/augment-index.ts` (+ `.test.ts`) -- `augmentIndexOf(localData, settings)` and the memoised useful test -- AD-39, E03-REQ-05.
- [x] `packages/advisor/src/domain/no-verdict-cause.ts`, `verdict.ts`, `badge-content.ts`, `badge-copy.ts` (+ test), `src/badge/badge.css` -- causes `unrankable-class`, `no-weights-file`, `no-matching-tier`, `several-tiers` replace `one-modifier`; Verdict `augment`; `keepsItemText(outcome)` -- AD-40, AD-42.
- [x] `packages/advisor/src/domain/verdict-assembly.ts` (+ `verdict-causes.test.ts`, `verdict-assembly.test.ts`) -- the one-modifier path -- E03-REQ-02..04.
- [x] `packages/advisor/src/shell/tap-record.ts`, `tap-handler.ts` (+ `tap-handler.test.ts`), `scripts/latency.test.ts` -- legacy literal, the Item Text kept for tier causes -- E03-REQ-06.
- [x] `packages/advisor/src/domain/augment-budget.data.test.ts` -- a cold first tap over the real `data/` files stays inside a gross budget -- E03-REQ-05 (OKR-2).

**Acceptance Criteria:**
- E03-REQ-04, INV-11: WHEN a one-modifier tap reaches step 7 and the Matched Tier is a useful transmute, the Badge shall show augment; otherwise vendor.
- INV-7, E03-REQ-05: WHEN `pnpm test:data` runs, a cold one-modifier `decideTap` over the committed data shall finish within the gate.
- E03-REQ-07, OKR-2: WHEN the owner taps ten or more one-modifier magic items in the live game, each Badge shall match the owner's hand check, and `latency.ts`'s p95 shall be at or under 0.2 s (owner, after merge).

## Implementation Notes

- The predicate is `shouldKeepItemText(outcome)`, not `keepsItemText`: the lint rule `unicorn/consistent-boolean-name` refuses the planned name.
- `buildAdvisorIndices` over the committed `data/` takes about 240-280 ms at swap time (measured with the new `crossFileChecks` pass; not split further). A cold one-modifier `decideTap` takes about 1-3 ms; the gate is 50 ms.

## Plan Change Log

## Review Triage Log

## Design Notes

- **Unrankable** (advisor-side, from `core` exports, no new `core` code): computed only when a Weights File is present, for a class with crafted tracked entries: `poolOf` fails, either slot `partial`, either slot `isEmptyPool`, or a `crossFileChecks` failure names the class. Without a Weights File the cause is *no Weights File* (else every tap would be Unrankable). A per-recipe pair failure is not Unrankable here: an augment slot with nothing eligible makes `isUsefulTransmute` false, which is a grounded vendor.
- **Untracked class:** a one-modifier item of a class with no crafted tracked entry gives vendor before the step-6 causes, as the two-modifier path does (INV-15 "not a cause"). Without weights such a class cannot even resolve, so this never hides *no Weights File*.
- **Tier match:** `tierLabel === 'T' + tier`, same line count, each item line paired with a distinct tier line by stat id (the item line's `statId` when set, else any of its `statIds`), and the line's ordered signed ranges equal the tier's `ranges` exactly. A weights line with `statId: null` never matches.
- **Memo:** a `WeakMap<LocalData, …>` like `sellIndexOf`, holding `{ threshold, recipeId, craftingItemLevel }` compared by value, the per-class counting `CombinationInput[]` (`counts` with the cap), and a `Map` keyed by class, item level, slot and tier index. A tap fills at most one key.
- **AD-41:** `tap-handler.ts` changes only `outcome === 'item-text-not-parsed'` to `keepsItemText(outcome)` plus its import; the owner reviews it before merge.

## Verification

**Commands:**
- `pnpm --filter @poe/advisor exec vitest run` -- expected: all advisor tests pass.
- `pnpm test:data` -- expected: the augment budget test passes.
- `pnpm check` -- expected: exit 0.

**Agent browser checks:** exempt: the change touches only `packages/advisor/`, never `packages/web/`, `core`, `contracts` or `data/`, so no page can change.
