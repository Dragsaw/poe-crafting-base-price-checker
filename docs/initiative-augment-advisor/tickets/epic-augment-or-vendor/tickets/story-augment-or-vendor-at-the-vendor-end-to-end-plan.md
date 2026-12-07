---
title: 'Augment or vendor at the vendor, end to end'
type: feature
ticket: 2
created: '2026-12-07'
status: built
baseline_revision: 'a8a14997ee7c086af104b3b6bacf5e1d3563d476'
route: full
route_source: auto
risk: medium
review: thorough
review_source: auto
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment, deferred-ledger-audit, must-discharge-audit, ocr-delegate]
review_loop_iteration: 0
followup_review_recommended: true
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
- [x] `packages/advisor/src/domain/no-verdict-cause.ts`, `verdict.ts`, `badge-content.ts`, `badge-copy.ts` (+ test), `src/badge/badge.css` -- causes `unrankable-class`, `no-weights-file`, `no-matching-tier`, `several-tiers` replace `one-modifier`; Verdict `augment`; `shouldKeepItemText(outcome)` -- AD-40, AD-42.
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
- After review: `augment-budget.data.test.ts` skips, not fails, when the committed data stops the jewel capture short of the rule, because `deploy.yml` runs `pnpm check` and a curation change must not block a price deploy (AD-24). Preview over the committed data: each of 5,987 labelled tiers of the tracked classes matches only itself, and 1 tier has a null stat id.
- Merge of origin/master (story 4.1): `badgeContentOf` takes the stale flag and keeps `isVerdict`; `tap-handler.ts` keeps 4.1's stale lines with `shouldKeepItemText`. `domain/` passed its 25-file cap, so `matched-tier`, `augment-index` and the budget data test moved to `packages/advisor/src/domain/augment/`.

## Plan Change Log

## Review Triage Log

### 2026-12-07 — Review pass
- verdicts: 27 findings — high 0, medium 6, low 9, false 9, maybe-false 0, plus 3 descriptive divergences (intent-alignment)
- findings:
  - `[medium]` `[patch]` blind-hunter + edge-case-hunter: a shared text narrowed to one tracked id ignored its other catalogue ids in `isPair` — `isPair` now matches on `statIds` always; tests for the other-id and twin cases.
  - `[medium]` `[patch]` blind-hunter + edge-case-hunter: the budget gate took the fastest of five samples and did not prove a memo fill — median gate; each sample asserts `useful.size === 1`.
  - `[medium]` `[defer]` blind-hunter: `crossFileChecks` at swap blocks the main process for about 0.5 s over the committed data — AD-36 and AD-39 place it at swap; deferred-work entry for the architect.
  - `[medium]` `[patch]` verification-gap: `statIds` not asserted where `resolveLine` fills it — the shared Spirit cases assert both ids.
  - `[medium]` `[patch]` verification-gap: the memo key's class and slot parts were not pinned — two-class and suffix-then-prefix fill tests.
  - `[medium]` `[patch]` verification-gap: the recipe floor reaching `isUsefulTransmute` was not pinned — the last call carries 44 then 70.
  - `[low]` `[patch]` blind-hunter: no test where the item's own level flips the outcome — augment at 75, vendor at 74.
  - `[low]` `[patch]` blind-hunter: no prefix tap and no `reduced` line through the tier match — a prefix jewel tap through `decideTap`, a negated-range `matchTier` case.
  - `[low]` `[patch]` blind-hunter: `matched-tier.test.ts` cited E02-REQ-02 — now E03-REQ-02.
  - `[low]` `[patch]` blind-hunter: `several-tiers` showed "many tiers" — now "several tiers".
  - `[low]` `[patch]` blind-hunter: the plan named `keepsItemText` in the task and the AD-41 note — plan text now names `shouldKeepItemText`.
  - `[low]` `[patch]` deferred-ledger-audit: the owner live gate had no ledger entry — appended to `docs/stories/deferred-work.md`.
  - `[low]` `[reject]` blind-hunter: `ITEM_TEXT_KEPT` is a set, not a `Record` over every cause — a later cause is rare and the fix adds structure for no shown harm.
  - `[low]` `[reject]` blind-hunter: a recipe change also rebuilds the counting map — a few ms on the first tap after a settings change; splitting adds state.
  - `[low]` `[reject]` blind-hunter: two or more tracked ids of a shared text give *Item Text not parsed* before the tier match — story 2.5's resolver rule, a No-Verdict, never a wrong Verdict.
  - `[false]` `[reject]` blind-hunter: the browser-check exemption is wrong because `badge.css` changed — the rule's trigger paths are `packages/web/`, `core`, `contracts` and `data/`; the Badge is the Advisor's Electron page.
  - `[false]` `[reject]` blind-hunter: no test parses an old `one-modifier` line — `scripts/latency.test.ts` feeds it through `TapRecordSchema.parse` (`scripts/latency.ts:65`).
  - `[false]` `[reject]` blind-hunter, ocr-delegate, verification-gap (other): the second `poolOf` failure branch in `augmentOrVendor` — it narrows the type for `pools`; `unrankableOf` makes it unreachable, which is the intent.
  - `[false]` `[reject]` ocr-delegate: memo alternation rebuilds — correct by AD-39, tested.
  - `[false]` `[reject]` ocr-delegate: the missing-recipe throw — step 5 refuses an unknown `recipeId` first.
  - `[false]` `[reject]` ocr-delegate: `isOneForOne` is exponential — a modifier has at most three lines.
  - `[false]` `[reject]` must-discharge-audit: none (no epic context file for this initiative).
  - `[false]` `[reject]` edge-case-hunter (checked): `reduced` signs, `tierLabel` form, callee signatures — reported handled.
  - `[false]` `[reject]` intent-alignment divergence: lazy augment index build in the tap vs AD-39's rebuild at the change — a Settings Line change is only seen on a tap (AD-37), the build is per-class counts only (cold tap 1–3 ms), and the Unrankable set is built at swap.
  - `[false]` `[reject]` intent-alignment divergence: the 0.2 s Badge and the in-game sample are not exercised — the story's Verification table gives them to the owner in game; deferred-work entry added.
  - `[false]` `[reject]` intent-alignment divergence: Unrankable applies only to one-modifier items — AD-40 lists it under step 6, "One modifier only", and the sell path must not change.

## Design Notes

- **Unrankable** (advisor-side, from `core` exports, no new `core` code): computed only when a Weights File is present, for a class with crafted tracked entries: `poolOf` fails, either slot `partial`, either slot `isEmptyPool`, or a `crossFileChecks` failure names the class. Without a Weights File the cause is *no Weights File* (else every tap would be Unrankable). A per-recipe pair failure is not Unrankable here: an augment slot with nothing eligible makes `isUsefulTransmute` false, which is a grounded vendor.
- **Untracked class:** a one-modifier item of a class with no crafted tracked entry gives vendor before the step-6 causes, as the two-modifier path does (INV-15 "not a cause"). Without weights such a class cannot even resolve, so this never hides *no Weights File*.
- **Tier match:** `tierLabel === 'T' + tier`, same line count, each item line paired with a distinct tier line by stat id (the item line's `statId` when set, else any of its `statIds`), and the line's ordered signed ranges equal the tier's `ranges` exactly. A weights line with `statId: null` never matches.
- **Memo:** a `WeakMap<LocalData, …>` like `sellIndexOf`, holding `{ threshold, recipeId, craftingItemLevel }` compared by value, the per-class counting `CombinationInput[]` (`counts` with the cap), and a `Map` keyed by class, item level, slot and tier index. A tap fills at most one key.
- **AD-41:** `tap-handler.ts` changes only `outcome === 'item-text-not-parsed'` to `shouldKeepItemText(outcome)` plus its import; the owner reviews it before merge.

## Verification

**Commands:**
- `pnpm --filter @poe/advisor exec vitest run` -- expected: all advisor tests pass.
- `pnpm test:data` -- expected: the augment budget test passes.
- `pnpm check` -- expected: exit 0.

**Agent browser checks:** exempt: the change touches only `packages/advisor/`, never `packages/web/`, `core`, `contracts` or `data/`, so no page of the web app can change; the Badge renderer is an Electron page outside the rule's paths.

## Auto Run Result

Status: built

- **Change:** a one-modifier magic item gets augment, vendor, or one of AD-40's step-6 causes (unrankable class, no Weights File, modifier matches no tier, several tiers) in place of story 2.5's provisional cause. The Matched Tier follows AD-38; the useful test is `core`'s `isUsefulTransmute` through a memo per Local Data and Settings Line; the tap log keeps the Item Text of a tier cause.
- **Files:** `packages/advisor/src/domain/` (`matched-tier.ts`, `augment-index.ts` new; `verdict-assembly.ts`, `sell-index.ts`, `item-resolve.ts`, `verdict.ts`, `no-verdict-cause.ts`, `badge-content.ts`, `badge-copy.ts`), `src/badge/badge.css`, `src/shell/tap-record.ts`, `src/shell/tap-handler.ts` (one line, AD-41), fixtures and tests, `docs/stories/deferred-work.md` (two entries).
- **Review:** 11 patches applied (6 medium, 5 low including plan text and the ledger), 1 deferred (swap-time cross-file cost), 3 low rejected and 9 false rejected with reasons in the triage log.
- **Follow-up review recommended:** true. Two or more medium entries were patched; the named risk is the shared-text tier match, now covered only by literal tests, because no capture has a shared text.
- **Verification:** `pnpm check` exit 0 (8/8 stages, `test:data` included) after the last fix.
- **Residual risks:** the swap blocks the main process about 0.5 s (deferred); E03-REQ-07 and OKR-2 are the owner's live check after merge; the jewel floor stays the deferred GM-9 decision.
