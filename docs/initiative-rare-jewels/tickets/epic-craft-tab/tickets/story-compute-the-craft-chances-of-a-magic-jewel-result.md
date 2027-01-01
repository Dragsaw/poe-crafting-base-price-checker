---
title: 'Compute the craft chances of a magic jewel'
type: feature
ticket: '1'
created: '2027-01-01'
status: built
baseline_revision: '192aceb50c7d79235504a8774e812ac9522101f9'
route: full
route_source: auto
risk: medium
review: 'thorough'
review_source: 'auto'
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment, deferred-ledger-audit, ocr-delegate]
review_loop_iteration: 0
followup_review_recommended: true
context:
  - docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/domain/game-mechanics.md
  - packages/core/src/rare-jewels/jewel-pool.ts
  - packages/core/src/rare-jewels/priced-triples.ts
  - packages/core/src/rare-jewels/stash-search.ts
warnings: [oversized]
deferred: []
---

<intent-contract>

## Intent

**Traces:** E07-REQ-01, E07-REQ-02, E07-REQ-03, E07-REQ-04, E07-REQ-05, INV-8, INV-12, INV-19, INV-25

**Problem:** No code can say how often a magic jewel ends as a valuable one, so the player cannot see which one to buy.

**Approach:** Two pure functions in `packages/core/src/rare-jewels/`. `craftChances` gives the exact chances of each magic jewel of one Jewel Type. `craftBoard` turns them into the filtered, ranked list. Nothing changes on screen.

## Boundaries & Constraints

**Always:**

- INV-8, INV-12, INV-19 and INV-25 hold.
- The PRD's *Craft tab* owns the rule of a craft, a hit, the order and the filters. `AD-54` owns the two halves.
- The legality comes from `canHold` of `legalKinds`, which reads `excludedPairs` of the pool.
- The same input gives the same output. No random number, no clock.

**Never:**

- A change to `packages/web`, `packages/sync`, `packages/advisor` or `data/`.
- The removal of the synergy summary. Story 7.2 does that together with its view.
- A second rule for the legality, or a new reading of a price state.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E07-REQ-01 | Worked example | 3 prefixes, 3 suffixes, hit `P1+P2+S1`, jewel `P1+S1` | share 0.5 | none |
| E07-REQ-01 | Worked example with an excluded pair `P2`, `S2` | as above | share 0.375 | none |
| E07-REQ-01 | The triple costs exactly the limit | price 1 at threshold 1, price 10 | a hit, and a jackpot | none |
| E07-REQ-01 | Jackpot below the threshold | threshold 20, price 12 | no hit, but a jackpot | none |
| E07-REQ-01 | Bad threshold | `NaN` or below 0 | none | `RangeError` of `assertThreshold` |
| E07-REQ-02 | Excluded pair of one prefix and one suffix | pool with that pair | no row for the pair | none |
| E07-REQ-02 | A pair with no hit | no triple near it | a row with share 0 | none |
| E07-REQ-02 | Small pool | 1 prefix, 2 suffixes | the jewel is finished with three modifiers | none |
| E07-REQ-02 | A triple with a stat outside the pool | priced | it changes no chance | none |
| INV-8, INV-25 | Triple without a price | on a finished jewel with no hit | share without it, `atMost` with it | none |
| INV-25 | Triple without a price beside a hit on each finished jewel | both on the same jewels | `atMost` equals share | none |
| E07-REQ-04 | Equal chance of a hit | two rows | the higher chance of a jackpot first, then the key | none |
| E07-REQ-04 | Row with share 0 | any | not on the board | none |
| E07-REQ-04 | Archetype chosen | pair in no active triple of that Archetype, each single in one | the pair goes, the singles stay, no share changes | none |
| E07-REQ-04 | Best third modifiers | five hits with the jewel | the three dearest, each with its trust | none |
| E07-REQ-04 | 1 of 20 and 2 of 20 triples not yet searched | one type each | first in the ranked list, second apart | none |
| E07-REQ-04 | Searched, no listings | each triple answered, none priced | the type stands apart with 0 priced | none |
| INV-12 | Price of the old league | dataset | counts as no price | none |
| INV-19 | Pruned triple with a price | tracked list | it is no hit | none |

</intent-contract>

## Code Map

- `packages/core/src/rare-jewels/stash-search.ts` -- `JACKPOT_LIMIT_DIVINE`, `StashSearchTriple`, `stashSearchTriples`. Reuse, do not change.
- `packages/core/src/rare-jewels/stash-search/legal-kinds.ts` -- `legalKinds(pool).canHold(indexes)`: no excluded pair, at most two in a slot. Reuse.
- `packages/core/src/rare-jewels/priced-triples.ts` -- `activeTriples`, `trustOfTriple`, `isOfChosenType`, `hasChosenArchetype`, `hasChosenModifiers`, `assertThreshold`. Reuse.
- `packages/core/src/rare-jewels/leaderboard.ts` -- the rule of `counts.notYetSearched`. Share it, do not copy it: move the predicate to `priced-triples.ts`.
- `packages/core/src/rare-jewels/synergy.ts` -- leave it. 7.2 deletes it, so do not import from it.
- `packages/core/src/rare-jewels/test-support.ts`, `stash-search/stash-test-support.ts` -- `triple`, `inputOf`, `publishedAs`, `pricedInput`; `smallPool`, `tripleAt`, `committed`, `committedPool`, `inventedTriples`, `JEWEL_TYPES`; `stash-search/seeded-random.ts`.
- `packages/core/src/rare-jewels/stash-search-budget.data.test.ts` -- the pattern of a timed test under `RANK_BUDGET_TIMING`.
- `packages/core/src/index.ts` -- exports, near the AD-53 block.
- `data/weights.json` -- `blockedByTags` of the jewel tiers, for the one-way data test.

## Tasks & Acceptance

**Execution:**
- [x] `packages/core/src/rare-jewels/craft-chances.ts` -- `craftChances(pool, triples, threshold)` -- the half that needs the pool
- [x] `packages/core/src/rare-jewels/craft-chances.test.ts` -- the matrix, and a naive second calculation on random small pools with exclusions, seeded
- [x] `packages/core/src/rare-jewels/craft-board.ts` -- `craftBoard(input, chances)` and the named bound of PA-15 -- the half that needs the filters and the clock
- [x] `packages/core/src/rare-jewels/craft-board.test.ts` -- the matrix
- [x] `packages/core/src/rare-jewels/craft-budget.data.test.ts` -- the timed gate of `AD-54` (1 s for three types), the row counts of each type, and the test that no jewel modifier blocks another in one order only
- [x] `packages/core/src/rare-jewels/priced-triples.ts`, `leaderboard.ts` -- one shared predicate for a triple that is not yet searched
- [x] `packages/core/src/index.ts` -- exports

**Acceptance Criteria:**
- E07-REQ-01: The calculation shall give the chances of the naive second calculation on each random pool, to 1e-12.
- E07-REQ-02: The committed pools shall give one row for each modifier and for each pair of two slots that is not excluded (2027-01-01: 696 Ruby, 1,427 Emerald and 883 Sapphire pairs).
- E07-REQ-02: IF a tier of a jewel pool blocks another one in one order only, THEN a data test shall fail (GM-16).
- E07-REQ-05: The calculation for the three types together shall take less than 1 s.

## Implementation Notes

- The built function against the Python prototype, with the prices of 2027-01-01 19:20 at 1 Divine: all 749 Ruby, 1,503 Emerald and 943 Sapphire rows, four figures each. The largest gap is 4e-16.
- Against the rough random script of the coordinator, Emerald:

  | Magic jewel | Rough script | Exact | Difference in points |
  | --- | --- | --- | --- |
  | Magnitude of Ailments + Damaging Ailments faster | 50.33% | 50.36% | 0.03 |
  | Magnitude of Ailments + Movement Speed | 41.61% | 41.63% | 0.02 |
  | Impale Magnitude alone | 1.97% | 1.98% | 0.01 |
  | The pair with the largest difference of all 1,427 | Damage with Bows + Movement Speed | | 0.53 |

  No difference is above 1 point. The rough script does not know the exclusions between modifiers, and it draws at random. Both effects are small here.
- Rows with no third modifier that is enough alone: 884 of the 995 Emerald pairs, the best one at rank 76. Their hits need both added modifiers and leave one of the two bought ones out. `EXPERIENCE.md` gives the words for story 7.2.
- The row counts in the data test come from the pool and not from fixed numbers, so a new weights file does not break the test.

## Plan Change Log

- 2027-01-01: `craft-chances.ts`, `craft-board.ts` and their tests are in `packages/core/src/rare-jewels/craft/`. `rare-jewels/` held 24 TypeScript files, and `test/directory-structure.test.ts` allows 25. `craft-budget.data.test.ts` keeps the path that `AD-54` names.

## Review Triage Log

### 2027-01-01 — Review pass
- verdicts: 24 findings — high 0, medium 4, low 12, false 8, maybe-false 0
- findings:
  - `[false]` `[reject]` (blind) The board can name a third modifier that the chances treat as impossible — the sync refuses an illegal tracked triple at its start, `tracked.data.test.ts` checks the committed list, and the pool takes each tracked stat (A-4).
  - `[medium]` `[patch]` (blind) The PRD still says that nobody confirmed the trade link — line removed.
  - `[low]` `[reject]` (blind) The link is tested for one case only — the epic names the cases that nobody tested. The coordinator decided to ship the column.
  - `[low]` `[reject]` (blind) The sample address is not in the repository — story 7.2 puts it into its test.
  - `[low]` `[reject]` (blind) The board does not return its threshold — the page holds the chances, which carry it.
  - `[low]` `[reject]` (blind) Types with different thresholds rank together — the page gives the chances of one threshold at a time. Story 7.2 tests that.
  - `[low]` `[patch]` (blind) Missing chances look like an impossible choice — the page builds no board before all chances are in. The comment of `holdsChosen` now says what it means.
  - `[low]` `[patch]` (blind) `holdsChosen` is narrower than its comment — comment changed.
  - `[low]` `[patch]` (blind) The comparison with a tolerance is not transitive — shares are compared in steps of 1e-12.
  - `[low]` `[reject]` (blind) No timed test for the board — measured: 14 ms for the three types against 50 ms.
  - `[medium]` `[patch]` (blind) The new string has no trigger and is wrong for single modifiers — `EXPERIENCE.md` now has the rule and two strings.
  - `[low]` `[reject]` (blind) `unresolvable` is untested on the board — the leaderboard tests hold the shared predicate.
  - `[low]` `[patch]` (blind) Unclear sentence in AD-54 — rewritten.
  - `[false]` `[reject]` (edge) Impossible third modifier — as the first row.
  - `[false]` `[reject]` (edge) The Archetype filter keeps a jewel because of an impossible triple — as the first row.
  - `[low]` `[patch]` (edge) Comparator — as above.
  - `[false]` `[reject]` (edge) `holdsChosen` without chances — the page builds no board then.
  - `[false]` `[reject]` (edge) `holdsChosen` with a type without active triples — each type has hundreds. The statement of state 55 would show.
  - `[false]` `[reject]` (edge) `holdsChosen` for a modifier that excludes the whole other slot — no such modifier exists, and the comment now limits it to pairs.
  - `[false]` `[reject]` (edge) The file paths differ from the plan — the change log says why.
  - `[medium]` `[patch]` (gap) The order of the ranked single modifiers is not pinned — two tests now pin it.
  - `[medium]` `[patch]` (gap) The order and the counts of an unfinished section are not pinned — two new tests.
  - `[false]` `[reject]` (OCR) The string for single modifiers — same defect as the blind finding, fixed there.
  - `[low]` `[patch]` (OCR) PRD line on the link — same defect, fixed there.
- The intent audit found no divergence that needs work. The ledger audit found no open item.
- The patches were applied in the main session, because a message to the finished subagent runs detached.

### Guards broken once (review brief, rule 4)

25 breaks, each one made a test fail: both limits with `>` for `>=`, a jackpot only when it is a hit, a missing price as a hit and as nothing, the bound without the hits, legality read from one triple only, the held triple left out, no threshold check, the PA-15 bound with `>=`, a type without prices in the ranked list, share 0 kept and read from the bound, the second key dropped and read from the bound, no rounding step, third modifiers below the limit, cheapest first and only two, the Archetype filter always on and always off, the modifier filter off, singles unsorted, a section unsorted, and `holdsChosen` always true.

## Design Notes

Shapes. Plain data, because the first one travels from a worker:

```ts
interface CraftChance { share: number; atMost: number }           // 0 to 1
interface CraftChanceRow { statIds: readonly string[]; hit: CraftChance; jackpot: CraftChance } // one id, or [prefix, suffix]
interface CraftChances { jewelType: RareJewelType; threshold: number; singles: CraftChanceRow[]; pairs: CraftChanceRow[] }
```

- `threshold` travels with the chances. The board reads it from there and not from `filter.threshold`, because the page can hold the last answer while a new threshold is calculated (`AD-54`).
- The sum: `finish(held)` is the average of `finish(held + m)` over each `m` that `canHold` allows, and the outcome of the jewel when none can join. Keep the result of each set of two and three, because many orders lead to the same set. An outcome is one of a few shared constants, so the 2 million last steps allocate nothing. Mark the tracked triples in a typed array by modifier index with bits for hit, jackpot and no price. A test of excluded pairs in a typed array is fine if `canHold` in the inner loop is too slow, but it must come from the same `legalKinds`.
- Compare shares at 1e-12, so that a rounding error in the last digit never hides the second key of the order.
- `CraftBoard`: `ranked: { singles, pairs }` for the complete types together, `unfinished` with one section for each other type in the order Ruby, Emerald, Sapphire: `{ jewelType, active, priced, singles, pairs }`. A type with no price is a section with `priced: 0`. A type with no active triple is in neither. The Jewel Type filter applies to the sections too. Each row adds `jewelType`, a stable `rowKey`, and `completions: { statIds, entryKey, priceDivine, trust }[]`, at most three.
- `holdsChosen`: true when a magic jewel with the chosen modifiers can exist at all, for pairs of the chosen type, also at share 0. The page needs it for state 75.

## Verification

**Commands:**
- `pnpm vitest run packages/core/src/rare-jewels` -- expected: all pass
- `pnpm typecheck` -- expected: clean
- `pnpm eslint packages/core/src/rare-jewels packages/core/src/index.ts` -- expected: clean

**Agent browser checks:** none. No file of `packages/web` changes, and no view imports the new functions, so the page cannot change. Story 7.2 holds the list.

## Auto Run Result

Status: built

- **Change:** `craftChances` and `craftBoard` in `packages/core/src/rare-jewels/craft/`, with their tests and a data test for the budget, the rows and one-way blocks. `isNotYetSearched` is now shared with the leaderboard.
- **Review:** 24 findings, 10 patched (4 medium, 6 low), 0 deferred, the others rejected with the reasons above.
- **Follow-up review:** yes. The coordinator asked for one at high depth, because the whole tab rests on this calculation.
- **Verification:** the rare-jewels tests, the typecheck and the lint of the changed files pass. The three types take 173 ms against the limit of 1 s.
- **Residual risk:** `mode-states.test.tsx` fails until story 7.2, because it reads the synergy strings from `EXPERIENCE.md`. So this story cannot be a pull request of its own.

## Code Review

### 2027-01-01

Extra review at high depth that the coordinator asked for. Lenses: enclosing flow, cross-file and claims, verification gap, intent alignment, standards, OCR delegate, and one gap sweep after the fixes. Skipped: security and concurrency (no trust boundary, no shared state), design (no web file).

> **Code review complete.** 0 `decision-needed`, 6 `patch`, 0 `defer`, 2 rejected.

- [x] [Review][Patch] A row without best third modifiers can still wait for a price, so "no single modifier is enough" is not known. 68 Ruby pairs today. New field `openCompletions`, and its own words in `EXPERIENCE.md` [craft-board.ts]
- [x] [Review][Patch] No test for a completion at exactly the limit [craft-board.test.ts]
- [x] [Review][Patch] No test that completions come from every build while an Archetype is chosen [craft-board.test.ts]
- [x] [Review][Patch] No test that an Archetype triple without a price, or with a low one, keeps its magic jewel [craft-board.test.ts]
- [x] [Review][Patch] The comment on one-way blocks said the opposite of the effect [craft-budget.data.test.ts]
- [x] [Review][Patch] The comment on the comparison step promised too much [craft-board.ts]
- Rejected: completions can name an illegal triple — no active triple of the committed list is illegal or outside its pool (two reviewers measured it), and the sync refuses such a list.
- Rejected: two equal shares can fall on two sides of a step — no case at 11 thresholds on the committed data, and both rows print the same percent.

The sum, the legality and the order had no finding. Five more breaks of the new guards each made a test fail.
