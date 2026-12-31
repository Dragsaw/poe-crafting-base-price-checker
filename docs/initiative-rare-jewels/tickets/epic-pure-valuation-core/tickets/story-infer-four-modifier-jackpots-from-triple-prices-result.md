---
title: 'Infer four-modifier jackpots from triple prices'
type: feature
ticket: '2'
created: '2026-12-31'
status: built
baseline_revision: 'bcd161bf984db63120566c47e06ea206cb835060'
route: full
route_source: auto
risk: high
review: 'thorough'
review_source: auto
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment, deferred-ledger-audit, ocr-delegate]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - docs/initiative-rare-jewels/tickets/epic-pure-valuation-core/tickets/story-infer-four-modifier-jackpots-from-triple-prices.md
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/AGENT-WORKFLOW.md
  - docs/domain/game-mechanics.md
  - packages/core/src/index.ts
  - packages/core/src/price-trust.ts
  - packages/core/src/rank/budget.data.test.ts
  - vitest.config.ts
warnings: [oversized]
deferred:
  - summary: >-
      A cycle of one-way tag blocks over three modifiers passes the pair check of GM-16.
    evidence: |-
      Each pair of the cycle has a legal draw order, and the three together have none. No jewel modifier in the present Weights File is blocked by a tag. See the ledger.
    location: >-
      packages/core/src/rare-jewels/jackpots.ts
    severity: low
  - summary: >-
      Two private copies of getOrAdd in the rare-jewels core.
    evidence: |-
      The story forbids a change to the code of story 4.1, so the helper has no shared home. See the ledger.
    location: >-
      packages/core/src/rare-jewels/synergy.ts
    severity: low
  - summary: >-
      A search that finds jewels can still leave no-listings, with no league change.
    evidence: |-
      No readable listing stores no-listings. A failed fetch keeps an older no-listings of the same league. See the ledger.
    location: >-
      packages/sync/src/pricing/price-entry.ts
    severity: medium
  - summary: >-
      A triple priced from listings with no rate publishes 0.0001, so the rule for a price of 0 does not act.
    evidence: |-
      The owner decides. See the ledger.
    location: >-
      packages/sync/src/pricing/normalise.ts
    severity: medium
  - summary: >-
      The planned warning at a lift below 1 marks every set with unequal prices.
    evidence: |-
      The four lifts multiply to 1. The owner decides before story 5.3. See the ledger.
    location: >-
      docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md (PA-7)
    severity: medium
  - summary: >-
      The timed gate can fail at random in the pre-push hook.
    evidence: |-
      One run took 266 ms against 250 ms. For the retrospective of epic 4. See the ledger.
    location: >-
      packages/core/src/rare-jewels/budget.data.test.ts
    severity: medium
  - summary: >-
      AGENT-WORKFLOW.md does not name the new timed case.
    evidence: |-
      For the retrospective of epic 4. See the ledger.
    location: >-
      docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/AGENT-WORKFLOW.md:35
    severity: low
  - summary: >-
      A set with no common archetype matches archetypes that cannot use the whole jewel.
    evidence: |-
      The owner decides. See the ledger.
    location: >-
      packages/core/src/rare-jewels/jackpots.ts
    severity: low
---

<intent-contract>

## Intent

**Traces:** E04-REQ-05, E04-REQ-06, E04-REQ-07, E04-REQ-08, INV-2, INV-8, INV-9, INV-10, INV-11, INV-12, INV-19, INV-20, OKR-3

**Problem:** No search prices a jewel with four modifiers, so the player cannot see which four-modifier sets hold value together and which hold a dead modifier.

**Approach:** Add the pure function `inferFourModJackpots` in `packages/core/src/rare-jewels/`. It forms each set of two prefixes and two suffixes from the active triples, and values it from the four triple prices. The PRD's *Price and view rules* own the formulas and AD-49 owns the key, the order and the row rules.

## Boundaries & Constraints

**Always:**

- INV-2: with a Weights File, no row breaks GM-15 or GM-16. INV-8: a constituent without a price has no figure. INV-9: nothing is stored. INV-10: each row holds `inferred: true` and `coverage`. INV-11: no code reads `ModifierWeight.weight`. INV-12: only the active league counts. INV-19 and INV-20: all four triples are active on the list, with scarce rows on and off.
- Sets form from all active triples. Filters apply to the formed sets after that.
- A row needs a price above 0 in each priced constituent. Any fourth state other than a price or a proven empty search gives no row.
- The functions import only `@poe/contracts` and `core` modules. The clock is input.

**Never:**

- No edit to the functions of story 4.1, `packages/core/src/rank/budget.data.test.ts`, `package.json`, `packages/contracts`, `packages/sync`, `packages/web`, `data/` or `docs/stories/sprint-status.yaml`.
- No four-modifier search, no expected value, no text or warning for the page (story 5.3), no stored result.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E04-REQ-06 | Equal prices | 4, 4, 4, 4 | Score 4, ratio 1, each lift 1 | None |
| E04-REQ-06 | Dead modifier | 10, 1, 1, 1 | Score 1.33, ratio 0.10. Lift 0.10 for the modifier that the 10 Divine triple leaves out, 2.15 for each other | None |
| E04-REQ-06 | Rounding | Four prices of 2.95, and of 3.05 | Each lift is exactly 1, and the score passes a threshold equal to the price | None |
| E04-REQ-06, E04-REQ-07 | Scarce figures | 4, 4, 4, and 8, 1, 1, with one proven empty search | Score 4, then 1.41. Ratio 1, then 0.125. No lift | None |
| E04-REQ-05 | Filters | One modifier, one archetype, one jewel type | Each set that holds it, with all four triples | None |
| E04-REQ-05, INV-2 | Weights | A pair of one mod group, and a pair that tags block in both orders | No row. The same input without a Weights File gives the row | None |
| E04-REQ-05 | Unlisted stat | A `partial` pool without one stat, and a Weights File without the jewel type | The row stays | None |
| E04-REQ-05 | Weights on and off | A legal input | Equal rows | None |
| E04-REQ-05 | Tags | A common archetype, then none | `intersection`, then `union`, with sorted tags | None |
| E04-REQ-05, INV-19, INV-20 | Untracked fourth triple | Pruned with a price or an empty search, or never on the list | No row, scarce on and off | None |
| E04-REQ-07, INV-10 | Proven empty search | `no-listings`, `lastSearchLeague` active | No row by default. With scarce on, one row with `coverage` 3 and no `lift` key | None |
| E04-REQ-07, INV-8, INV-12 | No proof | `no-listings` with another league or no league, no dataset entry, each `not-yet-synced` reason, `unresolvable` | No row, scarce on and off | None |
| E04-REQ-07 | Two empty searches | Two priced, two `no-listings` | No row | None |
| E04-REQ-06 | A price of 0 | In a full set, and in a scarce set | No row | None |
| E04-REQ-06, INV-12 | A price of another league | One of four | No row, scarce on and off | None |
| E04-REQ-07 | Constituents | One old price. A scarce row | The trust of that triple, the price state and the search fields of each | None |
| E04-REQ-06 | Threshold | Scores just below and at it | Out, then in | None |
| E04-REQ-06, E04-REQ-07 | Order | Full and scarce rows, equal scores, equal scores and ratios | Full rows first, then score, ratio, key | None |
| E04-REQ-06, INV-9 | Shuffled input | `entries` and `dataset` in another order | An equal result | None |
| INV-11 | Weights that differ only in `weight` | Two Weights Files | Equal results | None |
| E04-REQ-08 | Budget | 3,600 active triples, at least 3,600 sets | All three derivations under 250 ms | None |

</intent-contract>

## Code Map

- `packages/core/src/rare-jewels/priced-triples.ts` -- reuse `RareJewelInput`, `activeTriples`, `trustOfTriple`, `searchFieldsOf`, `isOfChosenType`, `hasChosenArchetype`, `hasChosenModifiers`. `activeTriples` already turns `no-listings` of another league, or of no league, into `league-mismatch`. Do not change it.
- `packages/core/src/rare-jewels/leaderboard.ts` -- style reference, and `RareJewelUnpriced` holds `entry`, `entryKey`, `trust` and the search fields. Do not change it.
- `packages/core/src/rare-jewels/legality.ts` -- `rareJewelPairLegality(pools, left, right)` with `RareJewelModifier` (`slot`, `statId`). Keep a pair on `legal` or `unknown`. It scans the pools on each call, so memoise it.
- `packages/core/src/probability.ts` -- `poolOf(weights, 'jewel', jewelType)` returns `{ ok, pools }`. Keep the set when it is not `ok`.
- `packages/contracts` -- `rareJewelStatSlots(archetypes)` gives `(jewelType, statId) => slot | undefined`, the only source of a slot. `compareByCodeUnit` is slow: call it on ties and small lists only. `statIds` of an entry are sorted by code unit (AD-47).
- `packages/core/src/index.ts` -- named exports with a one-line comment that cites the AD.
- `packages/core/src/rare-jewels/test-support.ts` -- `stat`, `triple`, `pruned`, `keyOf`, `publishedAs`, `inputOf`, `pricedInput`. `inputOf` passes no archetypes and `triple` fixes the split at `2P+1S`. Add jackpot helpers. Do not change these.
- `packages/core/src/rank/test-support.ts` -- `LEAGUE`, `OLD_LEAGUE`, `NOW`, `priced`, `observation`, `permute`. `packages/core/src/cross-file/test-support.ts` -- `tier`, `line`, `pools`, `weightsOf`.
- `packages/core/src/rank/budget.data.test.ts` -- the pattern of the timed gate: `RANK_BUDGET_TIMING`, the fastest of five samples, `annotate`. `test:budget` picks up a file by the name `budget.data`.

## Tasks & Acceptance

**Execution:**
- [x] `packages/core/src/rare-jewels/jackpots.ts` -- `inferFourModJackpots` and its row types -- the story
- [x] `packages/core/src/index.ts` -- export the function and its types -- AD-44
- [x] `packages/core/src/rare-jewels/test-support.ts` or a new `jackpot-test-support.ts` -- helpers for a four-modifier set with archetype pools -- the present helpers have none
- [x] `packages/core/src/rare-jewels/jackpots.test.ts` -- a test for each matrix row except the budget -- split by subject if a lint limit asks for it
- [x] `packages/core/src/rare-jewels/budget.data.test.ts` -- the timed gate, and cases that always run and assert the size of the input and of the result -- a gate on a small result proves nothing

**Acceptance Criteria:**
- E04-REQ-05: `inferFourModJackpots` shall find each set once and build each key once.
- E04-REQ-08: WHILE `RANK_BUDGET_TIMING` is `off`, the timed case shall skip and the size cases shall run.
- E04-REQ-05: `pnpm depcruise` shall report no new edge from `core`.

## Implementation Notes

- **Name:** the second argument is `shouldIncludeScarce`. The lint rule `unicorn/consistent-boolean-name` refuses `includeScarce`. Callers pass it by position.
- **Files:** `jackpots.ts`, `jackpot-test-support.ts`, `jackpots.test.ts` (figures, price states, order), `jackpot-sets.test.ts` (sets, tags, filters, Weights File) and `budget.data.test.ts`.
- **Copy:** `getOrAdd` repeats the private helper of `synergy.ts`, because this story does not edit story 4.1 code.
- **Budget input:** 12 groups of 5 prefixes and 5 suffixes for each jewel type give 3,600 active triples and 3,600 sets, near the ratio of the approved list. The Weights File lists every stat.
- **Budget figure (E04-REQ-08):** all three derivations, fastest pass: 72 ms in plain Node (median 98 ms of 40) and 94 ms in Vitest. Other programs loaded the machine at about 96%. At 100% load the fastest passes were 104 ms and 112 ms in Node, and 206 ms in `pnpm test:budget`. No idle-machine figure exists. A denser input of 8,910 sets took 105 ms at best.
- **Committed list by hand:** 2,982 active triples with an invented price each give 3,628 rows, with and without `data/weights.json`. The two results are equal. A second calculation with logarithms agrees with each figure.
- **Guards broken once, first pass:** 24 changes to `jackpots.ts`, one at a time. They cover the price, state, scarce, legality, filter, threshold, rounding, set-forming and order rules. A test failed for each one. The file is restored. Three rules were not in that list, and no test covered them. See *Fixes after the extra review*.
- **Page unchanged:** the JavaScript of the production build of `packages/web` is byte-identical before and after the change.
- **Gate:** `pnpm check` failed three times on tests that start a process while other programs held the CPU, and in one of those runs the timed case took 266 ms against 250 ms. It failed once on the `retry_when` form of a new ledger entry, which was corrected. The last run passed 8 of 8 with the default limits.
- **Budget by hand, final (E04-REQ-08):** the 100 ms target is met on warm passes only. The synthetic 3,600 triples with a Weights File take 58 ms at best and 64 ms at the median of 30 passes, after warm-up, for all three derivations. The first cold pass took 123 ms. The five samples of `pnpm test:budget` took 105 to 120 ms on the same machine. A game was running.
- **Budget on the committed list:** 2,982 active triples and 3,628 sets take 60 ms at best and 69 ms at the median of 30 passes for all three derivations, with a game running on the machine.
- **Patches after review:** the parent session applied them, because the host resumes a subagent only in the background. Two more guards were broken once: the rounding of the threshold, and the left-out modifier of a shared triple. A test failed each time.
- **Independent review:** one fresh agent compared 58,900 rows with its own brute-force version and found no correctness defect. It noted the budget margin above, and that the timed case has no scarce row.
- **Fixes after the extra review of PR #316:** three tests were added. They cover the threshold against the score, scarce rows off by default, and a modifier of weight 0 in the legality check. The code was broken once for each rule, and twice for the threshold (highest price, lowest price). The new test failed each time, and no other test did. One wrong comment was corrected and four that only narrate were deleted.

## Plan Change Log

- The second argument `includeScarce` became `shouldIncludeScarce`, for the lint rule on boolean names.
- The budget input changed after the first measurement, from one block with 8,910 sets to 36 groups with 3,600 sets. The first shape held about 2.5 times more sets than the approved list.

## Review Triage Log

### 2026-12-31 — Review pass
- verdicts: 24 findings — high 0, medium 3, low 12, false 9, maybe-false 0 (three verdicts corrected after the extra review)
- findings:
  - `[low]` `[patch]` Blind: a threshold with more than 12 digits drops an equal score — the threshold now has the same rounding, with a test at 10/3
  - `[low]` `[defer]` Blind: pair checks do not prove the whole set — the story names the pair check, each jewel stat has one tier (GM-66), and only a tag cycle remains. In the ledger
  - `[low]` `[defer]` Blind: nothing guards the premise that no jewel modifier is blocked — the same ledger entry
  - `[low]` `[patch]` Blind: the INV-11 test never changes the weight of `a` — it now changes each weight
  - `[false]` `[reject]` Blind: the gate has not passed — a finding about the state of the run. See Auto Run Result
  - `[low]` `[reject]` Blind: the 100 ms target is not met — true in part: warm passes take 58 to 64 ms, but the first cold pass took 123 ms. Corrected after the extra review
  - `[low]` `[reject]` Blind: the timed case has no scarce row — a scarce row does less work than a full row, because it has no lift
  - `[low]` `[reject]` Blind: legality runs before the cheap filters — each pair is judged once, and the whole Weights File costs about 4 ms
  - `[false]` `[reject]` Blind: the plan shows the old argument name — about the plan file. Corrected
  - `[false]` `[reject]` Blind: the review fields are empty — the review was in progress
  - `[low]` `[defer]` Blind: `getOrAdd` is a copy — in the ledger
  - `[low]` `[reject]` Blind: the check on the committed list is by hand — each pair of a set is in one of its active triples, and `pnpm test:data` already checks those triples against the Weights File. The count is not a lasting rule
  - `[low]` `[defer]` Edge case: a cycle of one-way tag blocks — the same ledger entry
  - `[medium]` `[patch]` Verification gap: no test reads the constituents of sets that share a triple — added, with a different price for each triple
  - `[medium]` `[defer]` Verification gap: the timed case can fail under load — true: one run took 266 ms against 250 ms. Corrected after the extra review. In the ledger
  - `[false]` `[reject]` Intent: joint legality has no test — a description of the ledger entry
  - `[false]` `[reject]` Intent: the archetype filter reads the tags of the row — AD-49 defines those tags as the archetypes of a jackpot
  - `[false]` `[reject]` Intent: a `complete` pool without the stat keeps the set — the requirement says so with no condition on coverage
  - `[medium]` `[defer]` Intent: an old empty search can read as proof — true, and wider than the entry of story 4.1. Corrected after the extra review. In the ledger
  - `[false]` `[reject]` Intent: the old price is tested in a scarce row only — both kinds of row use the same code for a constituent
  - `[false]` `[reject]` Ledger audit: no entry for an idle-machine run — the target is met on warm passes, and AD-49 names no cold pass, so no run is owed
  - `[false]` `[reject]` Ledger audit: no entry for the green gate — it is part of this run
  - `[low]` `[defer]` Ledger audit: no entry for `getOrAdd` — added
  - `[low]` `[defer]` Ledger audit: no entry for the tag cycle — added
- The OCR review reported no finding.

### 2026-12-31 — Extra review of PR #316
- verdicts: 11 findings — high 0, medium 7, low 4, false 0, maybe-false 0
- findings:
  - `[medium]` `[patch]` F1: no test compares the threshold with the score of a set with unequal prices — added
  - `[medium]` `[patch]` F2: no test proves that scarce rows are off by default — added
  - `[medium]` `[patch]` F3: no test sees a weight of 0 change the legality — added
  - `[medium]` `[defer]` F4: a false scarce row has two more causes — in the ledger. A separate PR changes `price-entry.ts`
  - `[low]` `[patch]` F5: one wrong comment and four that narrate — corrected and deleted
  - `[medium]` `[defer]` F6: the rule for a price of 0 does not act on 0.0001 — in the ledger, waiting for the owner
  - `[medium]` `[defer]` F7: the warning marks every set with unequal prices — in the ledger, waiting for the owner
  - `[medium]` `[defer]` F8: the timed gate can fail at random in the pre-push hook — in the ledger, for the retrospective of epic 4
  - `[low]` `[defer]` F9: `AGENT-WORKFLOW.md` does not name the new timed case — in the ledger, for the retrospective of epic 4
  - `[low]` `[patch]` F10: the 100 ms target is met on warm passes only — stated in Implementation Notes
  - `[low]` `[defer]` Answer 4: the union tags match archetypes that cannot use the whole jewel — in the ledger, waiting for the owner. One set today

## Design Notes

**Shape.** Optional keys are absent, never `undefined`.

```ts
inferFourModJackpots(input: RareJewelInput, shouldIncludeScarce = false): readonly RareJewelJackpot[]
// jackpotKey, jewelType, prefixStatIds [p1, p2], suffixStatIds [s1, s2], archetypeTags, archetypeTagSource,
// inferred: true, coverage: 3 | 4, jackpotScoreDivine, coherenceRatio,
// constituents: four of { leftOutStatId, entry, entryKey, price: PriceState, trust, ...search fields },
// lift?: four of { statId, lift }, in the order p1, p2, s1, s2
```

- **Scarce switch:** a second argument that is off by default, as `order` is in `summariseModSynergy`. Do not widen the shared input or filter.
- **Forming:** per jewel type, group the 2P+1S triples by prefix pair and the 1P+2S triples by suffix pair. For each prefix pair, take each pair of its suffixes, and look up the two triples that hold the suffix pair. Each set forms once.
- **Constituent order:** the triple that leaves out p1, p2, s1, then s2. Every product runs in this order, so input order cannot change a float.
- **Rounding:** give each figure 12 significant digits (`Number(x.toPrecision(12))`) in one helper. It makes a lift of 1 exact. It also keeps a score at the threshold in, and sets with equal prices tied.
- **Archetype filter:** it reads the `archetypeTags` of the row, as AD-49 defines them. A set with a common archetype therefore does not match an archetype that only one of its triples has.
- **Pairs are enough for GM-15 and GM-16.** The story keeps a set when each pair is `legal` or `unknown`. A cycle of one-way blocks over three modifiers would escape, but no jewel modifier in the present Weights File is blocked by a tag.
- **No warning field:** a lift below 1 is data. The words belong to story 5.3 (PA-7).
- PA-3, PA-6 and PA-7 are working defaults that the owner has not approved.

**Assumption on `no-listings`.** `core` trusts a `no-listings` whose `lastSearchLeague` is the active league. A failed fetch after an answered search can leave an old `no-listings` under that league, and the dataset entry then looks the same as a true empty search. `core` cannot detect it. The ledger entry of story 4.1 records the case of a league change. Two cases need no league change: a search finds jewels but the fetch gives no readable listing, or the fetch fails and an older `no-listings` of the same league stays. The ledger of this story records them. The repair belongs to `packages/sync` in separate work. Until then, such an entry can make a false scarce row, which shows only when the player turns scarce rows on.

## Verification

**Commands:**
- `pnpm exec vitest run --project core` -- expected: all pass
- `pnpm test:budget` -- expected: all pass, the new timed case included
- `pnpm check` -- expected: all steps pass

**Manual checks (if no CLI):**
- By hand: all three derivations under 100 ms on the 3,600 synthetic triples. Record the figure.
- By hand: on the committed `data/rare-jewels/tracked.json` with an invented price for each active triple, 3,628 rows (PRD), with and without `data/weights.json`.
- Disable each new guard once and confirm that a test fails (AGENT-WORKFLOW.md, Review brief 4).
- No agent browser list: the page cannot change, because no page imports the function before story 5.3. Prove it: the JavaScript of a production build of `packages/web` is byte-identical before and after the change.

## Auto Run Result

Status: built

- **Summary:** `inferFourModJackpots` forms each legal four-modifier set whose four triples are active, and returns the Jackpot Score, the Coherence Ratio, the lifts and the four triples. Scarce rows need `shouldIncludeScarce`.
- **Files changed:**
  - `packages/core/src/rare-jewels/jackpots.ts`: the function and its types
  - `packages/core/src/index.ts`: the exports
  - `packages/core/src/rare-jewels/jackpots.test.ts`, `jackpot-sets.test.ts` and `jackpot-test-support.ts`: the tests
  - `packages/core/src/rare-jewels/budget.data.test.ts`: the timed gate of the three derivations
  - `docs/stories/deferred-work.md`: eight entries
- **Review:** 3 entries patched (1 medium, 2 low), 2 deferred to the ledger. The extra review of the PR gave 5 more patches (3 medium, 2 low) and 6 more ledger entries. The triage log holds each rejected finding with its reason.
- **Follow-up review:** not recommended by the rule of the workflow. The story has high risk, so the coordinator runs a separate review before the merge.
- **Verification:** `pnpm check` passed 8 of 8. `pnpm exec vitest run --project core rare-jewels` passed 107 tests. `pnpm test:budget` passed, with samples of 105 to 120 ms for the new case. The committed list gives 3,628 rows with invented prices, as the PRD states.
- **Residual risks:**
  - An old `no-listings` under the active league can make a false scarce row until `packages/sync` is repaired. A league change is not needed. See the assumption in Design Notes.
  - The timed case can fail in a local `pnpm check` on a machine at full load.
  - PA-3, PA-6 and PA-7 are working defaults that the owner has not approved.
