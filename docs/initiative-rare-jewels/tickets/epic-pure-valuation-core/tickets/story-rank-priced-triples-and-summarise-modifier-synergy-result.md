---
title: 'Rank priced triples and summarise modifier synergy'
type: feature
ticket: '1'
created: '2026-12-31'
status: built
baseline_revision: '1fe175b78a6e1588606aba3a54f0fc64740f43fa'
route: full
route_source: auto
risk: medium
review: thorough
review_source: auto
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment, deferred-ledger-audit, ocr-delegate]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - docs/initiative-rare-jewels/tickets/epic-pure-valuation-core/tickets/story-rank-priced-triples-and-summarise-modifier-synergy.md
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md
  - packages/core/src/index.ts
  - packages/core/src/price-trust.ts
  - packages/core/src/price-trust.test.ts
  - packages/core/src/rank-order.ts
  - packages/contracts/src/dataset.ts
warnings: [oversized]
deferred:
  - summary: >-
      Amend AD-9 and the description in dataset.ts, which say that core never reads the search fields.
    evidence: |-
      AD-49 needs lastSearchLeague in core. The ledger holds a note for the architect.
    location: >-
      packages/contracts/src/dataset.ts:57
    severity: low
  - summary: >-
      A failed fetch after a league change keeps an old no-listings under the new lastSearchLeague.
    evidence: |-
      runSearch stamps the league before the fetch. AD-9 keeps the price state after a failed fetch, so the architect decides. See the ledger.
    location: >-
      packages/sync/src/pricing/price-entry.ts:213
    severity: medium
  - summary: >-
      The Crafting Bases ranking reads an old no-listings of another league as current.
    evidence: |-
      resolvedPrice checks the league of a priced observation only. The story forbids a change to it. See the ledger.
    location: >-
      packages/core/src/price-trust.ts
    severity: low
---

<intent-contract>

## Intent

**Traces:** E04-REQ-01, E04-REQ-02, E04-REQ-03, E04-REQ-04, E04-REQ-09, INV-8, INV-9, INV-11, INV-12, INV-18, INV-19, OKR-3

**Problem:** The published triple prices do not tell the player which triples pay most, or which one or two modifiers make a jewel worth finishing.

**Approach:** Add two pure functions in `packages/core/src/rare-jewels/`: `rankRareJewels` for the 3-Mod Leaderboard, and `summariseModSynergy` for the synergy anchors. The PRD's *Price and view rules* own the formulas and AD-49 owns the keys, the orders and the empty cases.

## Boundaries & Constraints

**Always:**

- INV-8: an entry without a price has no price field, and an absent figure is an absent key. INV-9: nothing is stored. INV-11: no code reads `ModifierWeight.weight`. INV-12: only the active league counts. INV-18: trust is data with reasons. INV-19: a pruned entry is in no row, group, count or anchor.
- The functions import only `@poe/contracts` and `core` modules. The clock is input.
- The filter table of the PRD is the meaning of each filter (PA-6, a working default). An absent jewel type, or an empty list, filters nothing.
- A price of 0 Divine is a price. Compare with `>=`, and test absence with `undefined`, never with truthiness.

**Never:**

- No edit to `price-trust.test.ts`, `rank.ts` or its helpers, `counts/counts.ts`, any existing `core` test, `packages/contracts`, `packages/sync`, `packages/web` or `data/`.
- No jackpot, no timed gate (story 4.2), no text or colour for the page (story 5.2), no stored result.
- No change to the behaviour of `resolvedPrice` or `entryTrust`. Only the parameter type of `entryTrust` widens.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E04-REQ-03, E04-REQ-04 | PRD example | Threshold 2. A: 40 priced, 2 qualify. B: 40 priced, 30 qualify | Hit rates 0.05 and 0.75, medians 10 and 5. `median` puts A first, `count` puts B first | None |
| E04-REQ-01 | Row ties | Equal prices, different `sampleSize`. Then both equal | The larger sample first. Then the entry key by code unit | None |
| E04-REQ-01, INV-9 | Shuffled input | `entries` and `dataset` in another order | Equal results from both functions | None |
| E04-REQ-01 | Filters | Two archetypes, two modifiers, one jewel type | Any archetype, both modifiers, that type | None |
| E04-REQ-02, INV-8 | Price states | Each unpriced state, and an entry that the dataset does not hold | Each in its group, no price field | None |
| E04-REQ-02, INV-12 | Price of another league | `observation.league` is not active | Reason `league-mismatch`. In no row and in no anchor count | None |
| E04-REQ-02, INV-12 | Old empty search | `no-listings`, `lastSearchLeague` is another league, or absent | Reason `league-mismatch`, also in its trust result. Counts as not yet searched | None |
| E04-REQ-02 | Counts | One `unresolvable`, one active-league `no-listings`, one priced | `notYetSearched` is 0 | None |
| E04-REQ-02 | Filter with only unpriced matches | One unpriced triple matches | No row, the filtered group, unfiltered counts | None |
| E04-REQ-02 | Group and threshold | A high threshold | The no-price group does not change | None |
| E04-REQ-03 | One modifier, two jewel types | No type filter | Two anchors | None |
| E04-REQ-01, INV-19 | Pruned entry with a price | | Absent everywhere | None |
| E04-REQ-03 | Empty figures | No priced triple. Then prices only below the threshold | No `hitRate`, median or maximum. Then `hitRate` 0, no median, no maximum | None |
| E04-REQ-03 | Price 0 | Threshold 0, then 0.25 | Priced in both. Qualifies only at 0 | None |
| E04-REQ-03 | Completions | A pair with five qualifying triples and one below | Three, by price and then stat id | None |
| E04-REQ-04 | Support | Anchors with one, two and no qualifying triples | The anchor with two leads `median`. Ties end in the anchor key | None |
| E04-REQ-02, INV-18 | Trust | An old price, and a small sample | `old` and `thin` reasons as data | None |
| INV-11 | Weights | Two Weights Files that differ only in `weight`, and none | Equal results | None |

</intent-contract>

## Code Map

- `packages/core/src/price-trust.ts` -- `entryTrust(entry: TrackedEntry, …)` reads only `status`. Widen it to `Pick<TrackedEntry, 'status'>`. `resolvedPrice` maps a priced observation of another league to `league-mismatch`, but passes an old `no-listings` through. `assertClock` refuses a bad clock.
- `packages/core/src/rare-jewels/legality.ts` -- existing neighbour. Style reference. Do not change it.
- `packages/core/src/counts/counts.ts` -- `priceCounting` has the same gap as `resolvedPrice` and a crafting-base shape. Do not use or change it.
- `packages/core/src/rank-raw-groups.ts` -- the crafting-base names for the groups (`noListings`, `notYetSynced` with `reason`, `unresolvable`) and for `lastAttemptedAt`. Follow these names.
- `packages/contracts` -- reuse `rareJewelCanonicalKey` (also the dataset key), `compareByCodeUnit` (slow: call it only on ties), `RareJewelTrackedFile`, `RareJewelTrackedEntry`, `RareJewelType`, `DatasetEntry`.
- `packages/core/src/index.ts` -- named exports with a one-line comment that cites the AD.
- `packages/core/src/rank/test-support.ts` -- `LEAGUE`, `OLD_LEAGUE`, `NOW`, `priced`, `observation`. `packages/core/src/cross-file/test-support.ts` -- `tier`, `line`, `pools`, `weightsOf`. Import them. Do not change them.
- Story 5.2 may not change `core`, and story 4.2 reuses the input, the filter and the price lookup. Story 4.2 filters four-modifier sets, so the archetype and modifier tests must be reusable on tags and stat ids, not only on an entry.

## Tasks & Acceptance

**Execution:**
- [x] `packages/core/src/price-trust.ts` -- widen the `entry` type of `entryTrust` -- jewel entries are not `TrackedEntry`
- [x] `packages/core/src/rare-jewels/priced-triples.ts` -- the shared input, filter, price resolution and active-entry lookup -- one reading for this story and 4.2
- [x] `packages/core/src/rare-jewels/leaderboard.ts` -- `rankRareJewels` and its row types
- [x] `packages/core/src/rare-jewels/synergy.ts` -- `MIN_SYNERGY_SUPPORT`, `summariseModSynergy` and its anchor types
- [x] `packages/core/src/index.ts` -- export both functions, the constant and the types
- [x] `packages/core/src/rare-jewels/*.test.ts` and one `test-support.ts` -- a test for each matrix row
- [x] `docs/stories/deferred-work.md` -- append the two entries of Design Notes under `## Deferred from: rare jewels story 4.1 (2026-12-31)`, in the form of its neighbours

**Acceptance Criteria:**
- E04-REQ-02: The `entryTrust` function shall accept a jewel entry with no cast, and `price-trust.test.ts` shall pass unchanged.
- E04-REQ-09: `pnpm depcruise` shall report no new edge from `core`.
- E04-REQ-04: The bound of 2 shall appear once in the code, as `MIN_SYNERGY_SUPPORT`.
- E04-REQ-01, E04-REQ-03: Each function shall visit the entries in one pass and build each key once.

## Implementation Notes

- The page is unchanged. The production JavaScript of `packages/web` has the same SHA-256 before and after the change, also after the review fixes: `6351cb78f293…`.
- `unicorn/name-replacements` refuses the name `summariseModSynergy`, which AD-49 fixes. Two inline disables with that reason stand at the definition and at the test import. Stories 4.2 and 5.2 need the same at each import.
- Time on 3,600 synthetic priced triples, by hand after warm-up: 7 to 14 ms for `rankRareJewels` and 15 to 16 ms for `summariseModSynergy`. The first cold run took 16 ms and 30 ms. The gate of AD-49 belongs to story 4.2.
- `DivineAmountSchema` refuses a price of 0, so a published file cannot hold one. The functions accept it, as the story and AD-49 state.
- `no-listings` with no `lastSearchLeague` reads `league-mismatch`. The story names only another league. Sync always writes the field after an answered search, so the case has no present source.
- A note in the file of story 4.2 names the shared helpers.
- The parent session applied the review patches itself, not the implementing subagent. The host resumes a subagent only in the background, and the workflow forbids that.
- Story acceptance does not apply: the `4-1-` key of `sprint-status.yaml` belongs to an older crafting-base story.
- Each guard was disabled once: threshold, clock and old empty search. The pair order and the archetype filter were broken once. A test failed each time, and every change was restored.

## Plan Change Log

## Review Triage Log

### 2026-12-31 — Review pass
- verdicts: 24 findings — high 0, medium 3, low 9, false 12, maybe-false 0
- findings:
  - `[false]` `[reject]` Blind: anchors split on unsorted `statIds` — `RareJewelTrackedEntrySchema` refuses an unsorted triple, and a comment in `addTriple` cites AD-47
  - `[low]` `[reject]` Blind: an old `no-exchange-rate` keeps its reason after a league change — group and count are the same. The state needs a missing Divine rate, which `sync` always writes, and the story names only two cases
  - `[low]` `[patch]` Blind: the threshold has no guard — `rank` refuses the same values. `activeTriples` now refuses a threshold that is not finite or is negative, with tests
  - `[low]` `[reject]` Blind: the clock error names `rank` — only a developer sees it, it names the bad value, and the fix needs a new parameter on a shared function
  - `[false]` `[reject]` Blind: a median of 0 against an absent median is untested in the order — the claimed regression changes no order, because an absent median always has a lower qualifying count. A test was added anyway
  - `[low]` `[patch]` Blind: no order test has an anchor with no priced triple — added
  - `[false]` `[reject]` Blind: `publishedAs` hides an absent `lastSearchLeague` — the leaderboard test covers the absent field, and both functions use one resolver
  - `[false]` `[reject]` Blind: no evidence for the time budget — measured, see Implementation Notes. The gate is story 4.2
  - `[low]` `[reject]` Blind: `trustOfTriple` could get another input than its triple — both callers pass the same input, and the fix adds state to each triple
  - `[low]` `[reject]` Blind: `RareJewelRow extends RareJewelUnpriced` — a new base name changes nothing, because TypeScript compares structure and a row has every field of it
  - `[low]` `[defer]` Blind: `dataset.ts` contradicts the new read — the architect owns AD-9, and the ledger holds the note
  - `[medium]` `[defer]` Blind: the ledger entry misses the crafting-base gap and names no fix — both added to the ledger
  - `[false]` `[reject]` Blind: the plan is not finished — a finding about the plan file during review, not about the code
  - `[false]` `[reject]` Blind: verification has no recorded result — recorded in this file at the end of the run
  - `[low]` `[patch]` Edge case: a `NaN`, infinite or negative threshold — the same defect and fix as the blind finding
  - `[medium]` `[patch]` Verification gap: no test checks the order of the pairs — added for both orders
  - `[medium]` `[patch]` Verification gap: the jewel type and archetype filters of the no-price group are untested — added, with unchanged counts
  - `[false]` `[reject]` Intent: the player surface is not reached — the story gives it to story 5.2
  - `[false]` `[reject]` Intent: no test uses the exports of `index.ts` — the type check covers them, and the time measurement imported from there
  - `[false]` `[reject]` Intent: no test uses real data — the conventions of the spine keep `data/` out of these tests. The builder ran both functions on the real list once
  - `[false]` `[reject]` Intent: some requirements have no runtime assertion — the type check and `pnpm depcruise` hold them, as the story states
  - `[false]` `[reject]` Intent: fields beyond the text of the story — AD-51 needs the search fields, and AD-49 lists the weights
  - `[low]` `[defer]` Intent: `dataset.ts` and the story disagree — the same entry as the blind finding
  - `[false]` `[reject]` Intent: the league check cannot see the failed-fetch case — a statement of the limit that the ledger already records
- The deferred ledger audit and the OCR review reported no finding. The audit named one uncertain match, and the third ledger entry now settles it.

## Design Notes

**Shapes.** Optional keys are absent, never `undefined`.

```ts
interface RareJewelFilter { jewelType?: RareJewelType; archetypeTags: readonly string[]; statIds: readonly string[]; threshold: number }
interface RareJewelInput { tracked: Pick<RareJewelTrackedFile, 'archetypes' | 'entries'>; dataset: readonly DatasetEntry[]; activeLeague: string; now: string; filter: RareJewelFilter; weights?: WeightsFile }
// row: entry, entryKey, observation, trust, lastAttemptedAt?, lastSearchId?, lastSearchLeague?
// rankRareJewels(input): { rows, noListings, notYetSynced (each with reason), unresolvable, counts: { active, priced, notYetSearched } }
// anchor: anchorKey, jewelType, statIds, pricedCount, qualifyingCount, hitRate?, medianDivine?, maxDivine?
// pair anchor: also topCompletions: { statId, entryKey, priceDivine, trust }[]
// summariseModSynergy(input, order: 'median' | 'count' = 'median'): { singles, pairs }
```

- `weights` is in the shared input because AD-49 lists it. Both functions of this story ignore it, and only story 4.2 reads it. Say so in its comment.
- Rows and unpriced entries carry the search fields, because the link rule of AD-51 needs them and the page may not derive rows.
- A completion carries `trust` because it shows one observed price (AD-10).
- Unpriced groups are ordered by entry key. The two synergy lists are separate, and each has its own order.
- `anchorKey` is `JSON.stringify([jewelType, ...statIds])`, with the stat ids sorted by code unit.
- **Synergy filters:** jewel type and archetype select the triples that feed the anchors. The modifier filter selects anchors that hold every chosen modifier. It never narrows the triples of an anchor. Three chosen modifiers give no anchor.
- The median of an even count is the mean of the two middle prices.
- **Price state:** `no-listings` holds only when `lastSearchLeague` equals the active league, as AD-49 states for a scarce row. An absent field proves nothing about the active league, so it reads `league-mismatch` too. Give `entryTrust` the resolved state, so that trust and group never disagree.
- **Not yet searched** means the state `not-yet-synced` with any reason, as the assumption of the story states.

**Deferred entries to append:**
1. Note for the architect: AD-9 of the price checker spine and the description in `packages/contracts/src/dataset.ts` say that `core` never reads `lastSearchId` or `lastSearchLeague`. AD-49 needs `lastSearchLeague` in `core`, and its rows carry both fields. Amend AD-9 and the description. `retry_when: never — needs a human`.
2. After a league change, `packages/sync/src/pricing/price-entry.ts` stamps `lastSearchLeague` when the search is answered. When the fetch then fails, the entry keeps the old `no-listings` with the new league. `core` then reads an empty search in the active league that never happened, and story 4.2 can make a scarce row from it. The next successful search of the entry repairs it. The crafting-base ranking shows the same old state.

## Verification

**Commands:**
- `pnpm exec vitest run --project core` -- expected: all pass
- `pnpm depcruise` -- expected: no violation
- `pnpm check` -- expected: all steps pass

**Manual checks (if no CLI):**
- No agent browser list: the page cannot change. No page imports the new functions before story 5.2, and the type change of `entryTrust` has no runtime effect. Prove it: the JavaScript of a production build of `packages/web` is byte-identical before and after the change.

## Auto Run Result

Status: built

- **Summary:** `rankRareJewels` and `summariseModSynergy` turn the published triple prices into the 3-Mod Leaderboard, the no-price groups and the synergy anchors.
- **Files changed:**
  - `packages/core/src/rare-jewels/priced-triples.ts`: the shared input, filters and price state
  - `packages/core/src/rare-jewels/leaderboard.ts` and `synergy.ts`: the two functions
  - `packages/core/src/rare-jewels/leaderboard.test.ts`, `synergy.test.ts` and `test-support.ts`: the tests
  - `packages/core/src/price-trust.ts`: the parameter type of `entryTrust` only
  - `packages/core/src/index.ts`: the exports
  - `docs/stories/deferred-work.md`: three entries
  - `docs/initiative-rare-jewels/tickets/epic-pure-valuation-core/tickets/story-infer-four-modifier-jackpots-from-triple-prices.md`: a note with the names of this story
- **Review:** 4 entries patched (2 medium, 2 low), 2 findings groups deferred in 3 ledger entries. The triage log holds each rejected finding with its reason.
- **Follow-up review:** not recommended. The two medium patches add tests only, and no unverified risk remains from them.
- **Verification:** `pnpm check` 8 of 8 passed. `pnpm exec vitest run --project core` passed 541 tests in 45 files. `pnpm depcruise` found no violation.
- **Residual risks:** PA-5 and PA-6 are working defaults that the owner has not approved. The failed-fetch case in the ledger can show an old empty search as current until the next successful search.
