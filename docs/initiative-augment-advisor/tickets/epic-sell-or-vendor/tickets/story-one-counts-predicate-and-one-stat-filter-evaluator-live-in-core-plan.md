---
title: 'One counts predicate and one stat-filter evaluator live in core'
type: refactor
ticket: '3'
created: '2026-12-06'
status: built
baseline_revision: '23448cbfcace6594df70c45fa5a4e66e3a46df9a'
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
  - packages/core/src/rank.ts
  - packages/core/src/pick-up/pick-up.ts
  - packages/core/src/index.ts
  - packages/sync/src/pricing/search-body.ts
warnings: []
deferred:
  - summary: >-
      pickUpPurposes keeps its own pruned and Crafting Item Level test for its raw list instead of the core structuralCounting step.
    evidence: |-
      packages/core/src/pick-up/pick-up.ts:140 filters raws with withinCraftingItemLevel(...) and entry.status !== 'pruned'. The story's Notes scope pickUpPurposes' adoption to the threshold through rank (FR-35). Behaviour is identical today. Recorded in docs/stories/deferred-work.md.
    location: >-
      packages/core/src/pick-up/pick-up.ts:140
    severity: medium
  - summary: >-
      The core evaluator does not apply category condition filters (map.tablet uses remaining), which stay in sync.
    evidence: |-
      Category condition filters are under the advisor spine's Explicitly deferred decisions (owner E02) and out of scope for story 2.3. Recorded in docs/stories/deferred-work.md so the sweep tracks it.
    location: >-
      packages/sync/src/pricing/condition-filters.ts
    severity: medium
---

<intent-contract>

## Intent

**Traces:** E02-REQ-14, E02-REQ-15; INV-12, INV-13; OKR-3

**Problem:** The rule "a Combination counts" is spread over `rank`'s pre-filters, its crafted scan and its raw grouping, and the stat-filter derivation lives in `sync`. The Advisor (story 2.5) needs both from `core`, and they must agree with the price checker by construction (AD-39).

**Approach:** Add one `counts` module in `core` built from a structural step (pruned, over the cap) and a price step (league, threshold), and make `rank` decide only through those steps. Move `statFiltersOf` and its filter types down to `core`, have `sync` import it, and add a rolled-value evaluator beside it.

## Boundaries & Constraints

**Always:** INV-12 (the item is read as the trade site reads it: GM-31 average, GM-33 sum, inclusive edges). INV-13 (one "counts" definition). Price checker AD-4, AD-16 and AD-17 unchanged: every ranked order, Pick-up Filter text and search body stays byte-identical, and no existing test expectation changes. `core` stays pure (AD-1). New `core` files go in subfolders: `packages/core/src` is at its cap of 25 files (`test/directory-structure.test.ts`).

**Never:** change `pickUpPurposes` (it adopts through `rank`, FR-35; the threshold reaches it only through the ranking); move the reach (`unreached`) check, `hasPricedInLeague` or the recipeless branch into the predicate; move `conditionFiltersOf` or `filtersOf` out of `sync` (category condition filters are deferred); build the useful-transmute test (story 3.1), the per-class indices or anything in `packages/advisor` (stories 2.1, 2.5); edit the ticket file or `sprint-status.yaml`.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E02-REQ-14 | counts | not pruned, `priced` in the league, price at the threshold and over it | counts, with the observation | none |
| E02-REQ-14 | pruned | pruned entry, any price | not counted, `pruned` | value |
| E02-REQ-14 | under | `priced` in the league below the threshold | not counted, `under-threshold`, with the observation | value |
| E02-REQ-14 | no price | no dataset entry; `not-yet-synced`; `no-listings`; `unresolvable` | not counted, `no-price` | value |
| E02-REQ-14 | other league | `priced` with another league's observation | not counted, `other-league` | value |
| E02-REQ-14 | cap | floor 82, Crafting Item Level 79, priced over the threshold | counts without the cap option; `over-cap` with it | value |
| E02-REQ-14 | precedence | pruned and over the cap; over the cap and unpriced | `pruned`; `over-cap` | value |
| E02-REQ-15 | same body | every entry of the frozen tracked list | the `JSON.stringify` of each body equals the snapshot taken before the move | test fails |
| E02-REQ-15 | average | two-number line 1–3 and 31–43 rolled 3 and 36 (average 19.5), band min 19.5 | satisfied | none |
| E02-REQ-15 | sum | one stat id on two modifiers, 16 + 15, summed band 31–37 | satisfied | none |
| E02-REQ-15 | outside | the same items one step under the min, or one step over the max | not satisfied | none |
| E02-REQ-15 | unbanded | `{}` filter; the item carries the stat id / does not | satisfied / not satisfied | none |
| INV-12 | inclusive | value equal to the min and equal to the max | satisfied | none |

</intent-contract>

## Code Map

- `packages/core/src/rank.ts` -- `rank()` drops pruned and over-cap entries before grouping, through the structural step with the cap option; `rankCraftedClass`, `hasPricedInLeague` (leave), recipeless branch (leave).
- `packages/core/src/rank-crafted-row.ts` -- `scanSummands`: after `countedProbability` (reach, leave first), `resolvedPrice` then `priceDivine < threshold` decide summand / below-threshold / unpriced. Replace that decision with the price step.
- `packages/core/src/rank-raw-groups.ts` -- `isLiveRaw` (pruned) and `groupRawEntry` (price state, then threshold). A Raw Base is a Combination (PRD §3 *Combination*), so it adopts too.
- `packages/core/src/crafted-classes.ts` -- `craftedClassesOf` drops pruned entries with its own plain check. It stays off the predicate, because curation also groups with it (`coverage.ts`, `cross-file.ts`, `sync/src/curation/check.ts`); `rank`'s pre-filter already decides pruned through the structural step.
- `packages/core/src/crafting-item-level.ts` -- `withinCraftingItemLevel`; its comparison becomes the cap test the predicate also uses.
- `packages/core/src/price-trust.ts` -- `resolvedPrice` (other league → `not-yet-synced`/`league-mismatch`); reuse, do not change.
- `packages/sync/src/pricing/search-body.ts` -- `statFiltersOf`, `statFilterOfLine` move to core; `filtersOf`, `buildSearchBody` stay.
- `packages/sync/src/pricing/condition-filters.ts` -- owns `StatFilter`, `FilterEdge` today; import them from `@poe/core` and keep re-exporting nothing new.
- `packages/core/src/index.ts` -- export the new functions and types.
- `test/fixtures/frozen-data/tracked.json` (205 entries), `catalogue/items.json` -- the frozen inputs of the snapshot test; `rank/crafted-branch.test.ts:266` shows how a test loads them.

## Tasks & Acceptance

**Execution:**
- [x] `packages/sync/src/pricing/search-body.frozen.test.ts` -- before any move, snapshot `JSON.stringify(buildSearchBody(entry, itemTypes))` for every frozen entry, keyed by canonical key; commit the snapshot from the unmodified code -- pins byte identity.
- [x] `packages/core/src/counts/counts.ts` + `counts.test.ts` -- the predicate, its two steps and the reason type; tests for the E02-REQ-14 matrix rows -- AD-39.
- [x] `packages/core/src/rank.ts`, `crafting-item-level.ts`, `rank-raw-groups.ts`, `rank-crafted-row.ts` -- route pruned, cap, league and threshold decisions through the steps; `crafted-classes.ts` keeps its plain pruned check (reverted) -- INV-13 by construction.
- [x] `packages/core/src/stat-filters/stat-filters.ts` + `stat-filters.test.ts` -- `StatFilter`, `FilterEdge`, `statFiltersOf` (moved verbatim, error text included) and the evaluator; tests for the E02-REQ-15 rows -- AD-39, GM-31, GM-33.
- [x] `packages/sync/src/pricing/search-body.ts`, `condition-filters.ts` -- import from `@poe/core`.
- [x] `packages/core/src/index.ts` -- export both modules.

**Acceptance Criteria:**
- E02-REQ-14: The existing `rank/`, `pick-up/`, `rank.test.ts` and budget suites shall pass with no change to any test file.
- E02-REQ-15: The search body that `sync` builds for each entry of the live `data/tracked.json` shall be byte-identical before and after the move (one-off comparison, recorded in Implementation Notes).
- E02-REQ-15: WHEN `pnpm check` runs, the frozen snapshot test shall pass with the snapshot taken at the baseline.

## Implementation Notes

- The frozen snapshot (`search-body.frozen.snapshot.json`, 205 keys, no entry throws) was written from the unmodified builder and committed alone in `312b025`, before any move.
- `counts/counts.ts` exports `counts`, `structuralCounting` (pruned, then the optional cap) and `priceCounting` (over the caller's `published` lookup). The cap test is `isWithinCraftingItemLevel` in `crafting-item-level.ts`. `rank` drops pruned and over-cap entries through `structuralCounting(entry, { craftingItemLevel })` (commit `6303938`); `withinCraftingItemLevel` filters with the same cap test for `pick-up.ts` (unchanged). `craftedClassesOf` keeps its plain pruned check, because curation shares it. `isLiveRaw` calls the structural step without the cap; `groupRawEntry` and `scanSummands` route league, no-price and threshold through the price step. The recipeless branch, `hasPricedInLeague` and the reach check are untouched.
- E02-REQ-15 live comparison, 2026-12-06: a scratchpad script ran `buildSearchBody` over every entry of the live `data/tracked.json` (3,466 entries) with the live `data/catalogue/items.json`, at the baseline and after the move. The two outputs are byte-identical (`cmp`). The same script over the frozen list is also identical.
- Verification: `pnpm vitest run packages/core/src/counts packages/core/src/stat-filters packages/sync/src/pricing`: 13 files, 128 tests pass. The `git diff` of existing test files against the baseline is empty. `pnpm check`: 8 of 8 steps pass.
- Agent browser checks: session `poe-53c0c0015773`, `pnpm dev` on port 5173, `localStorage` cleared before each run. The download Blob was captured by wrapping `URL.createObjectURL`.
  - `ranking-unchanged`: PASS. The first 20 visible rows have the same names and EVs at the baseline and on the branch. The top three are Pearl Ring 2.00, Amethyst Ring 1.00 and Ancestral Tiara 1.00.
  - `filter-unchanged`: PASS. The filter text at the defaults (`threshold=0.25 recipe=perfect ilvl=82`, file name `My.filter`) is 17,978 bytes, and it is byte-identical at the baseline and on the branch.
- Note for story 2.5, added with `tickets.py note` on entry 5: the evaluator is named `areStatFiltersSatisfied`. It gives true for an empty filter list, which is what a raw entry derives, so the sell rule must evaluate only the crafted entries of the item's class.

### Agent browser checks (after review)

- Session `poe-53c0c0015773`, `pnpm dev` on port 5173, run 2026-12-06 23:15 +0100 against `50d2d64e8033fd9d42520de135c72226dc0ee639`. The tree was dirty only in docs: this plan was untracked and `docs/stories/deferred-work.md` was modified. `localStorage` was cleared before each run. For the baseline run, `packages/core/src` and `packages/sync/src` were checked out from `23448cb` on the same server, then restored to HEAD.
- The download Blob was captured by wrapping `URL.createObjectURL` and clicking `[data-filter-download]` with the file name `My`.
- `ranking-unchanged`: PASS. The first 20 rows (names, EVs, chase lines) are identical at the baseline and on the branch. Rows 1 to 3 are Pearl Ring 2.00, Amethyst Ring 1.00 and Ancestral Tiara 1.00. Screenshot: `C:/Users/ilyal/AppData/Local/Temp/claude/6c9e8004abd717f8/23c7aff9-86bd-4eb0-b28d-36a273f43050/scratchpad/after-review-branch.png`.
- `filter-unchanged`: PASS. The filter text at the defaults (`threshold=0.25 recipe=perfect ilvl=82`) is 16,287 bytes, and the two captures are byte-identical (`cmp`). The pre-review figure of 17,978 is the same text measured as a JSON-escaped string. Screenshots: `C:/Users/ilyal/AppData/Local/Temp/claude/6c9e8004abd717f8/23c7aff9-86bd-4eb0-b28d-36a273f43050/scratchpad/after-review-branch-filter.png` and `C:/Users/ilyal/AppData/Local/Temp/claude/6c9e8004abd717f8/23c7aff9-86bd-4eb0-b28d-36a273f43050/scratchpad/after-review-baseline-filter.png`.
- `pnpm dev:stop`: port 5173 is free and the browser session is closed.

## Plan Change Log

- The evaluator is `areStatFiltersSatisfied`, not `satisfiesStatFilters`. The lint rule `unicorn/consistent-boolean-name` refuses a boolean function name that does not start with `is`, `are` or `has`. The signature and behaviour are as planned.

## Review Triage Log

### 2026-12-06 — Review pass
- verdicts: 26 findings — high 0, medium 4, low 16, false 6, maybe-false 0
- findings:
  - `[low]` `[patch]` edge: float sum one ULP outside an inclusive edge — added a 1e-9 edge tolerance on both edges and decimal-sum edge tests (50d2d64).
  - `[low]` `[reject]` edge: no NaN/negative threshold guard in the exported `priceCounting`/`counts` — `rank` guards it, and the Advisor reads the threshold from the Settings Line codec, which validates it; a guard adds a branch for an input no caller produces.
  - `[false]` `[reject]` edge: an empty or non-finite `values` array gives a silent NaN — `RolledLine.values` is typed as a one- or two-number tuple.
  - `[false]` `[reject]` edge: the recipeless branch calls `resolvedPrice` itself — it shows prices of a class with no recipe and decides no count; it has no threshold.
  - `[false]` `[reject]` edge: `hasPricedInLeague` repeats the pruned/league rule — it is a "some price in the league" flag, not a counts decision, and its uncapped read is the baseline's behaviour.
  - `[low]` `[reject]` verification-gap other: the durable snapshot reads the frozen 205-entry list, not the live `data/tracked.json` — the live 3,466 entries were compared byte for byte at the baseline and after every fix (one-off script, Implementation Notes); a durable live snapshot would fail on every curation edit with no behavioural signal, and the frozen snapshot is the durable guard.
  - `[medium]` `[defer]` verification-gap other: `pickUpPurposes` keeps its own pruned/cap test — the story scopes its adoption to the threshold through `rank`; recorded in `deferred-work.md` and frontmatter `deferred`.
  - `[low]` `[reject]` intent 1: search-body identity checked on the frozen list — same as the verification-gap row above.
  - `[low]` `[patch]` intent 2: no test shows `rank` and `counts()` agree — added `counts/counts-rank.test.ts` over the frozen data, with non-empty groups asserted (50d2d64).
  - `[medium]` `[defer]` intent 3: the Pick-up Filter's pruned/cap test is not the predicate — same root as the deferred `pickUpPurposes` row.
  - `[false]` `[reject]` intent 4: a stored `league-mismatch` state gives `no-price` — it holds no price that could support a pair (OQ-45); `other-league` is a priced observation from another league; tests pin both.
  - `[low]` `[patch]` intent 5: the sum of two averaged two-number lines is untested — test added (50d2d64).
  - `[low]` `[patch]` blind 1: decimal inclusive edges — same root as the edge-tolerance row; same fix.
  - `[low]` `[patch]` blind 2: an empty filter list satisfies every item, untested — test added (50d2d64).
  - `[low]` `[reject]` blind 3: the moved error text says "no request was issued" — the tracked schema refuses a valueless summed operand, so the throw is unreachable for a core caller; the text stays verbatim for the existing sync test.
  - `[medium]` `[defer]` blind 4: INV-13 holds in part (pick-up, `hasPricedInLeague`) — pick-up deferred as above; `hasPricedInLeague` is not a counts decision (see the edge row).
  - `[low]` `[patch]` blind 5: no rank-versus-`counts()` test — same root as intent 2; same fix.
  - `[low]` `[patch]` blind 6: `other-league` was inferred from a side effect of `resolvedPrice` — now requires a stored `priced` state and a resolved `league-mismatch` (50d2d64).
  - `[low]` `[patch]` blind 7: missing precedence and step-level tests — added other-league-under-threshold, `structuralCounting` without options, and direct `priceCounting` tests (50d2d64).
  - `[low]` `[patch]` blind 8: `craftedClassesOf` coupled curation grouping to the predicate — reverted to the plain pruned check; `rank` drops pruned entries in its `structuralCounting` pre-filter (50d2d64).
  - `[low]` `[reject]` blind 9: `rank` filters pruned twice and the cap has two entry points — redundant but harmless; the second entry point is pick-up's, which the deferred item unifies.
  - `[low]` `[reject]` blind 10: Implementation Notes contradict the code — plan-only; notes corrected anyway.
  - `[low]` `[reject]` blind 11: Design Notes used the old evaluator name — plan-only; corrected anyway.
  - `[false]` `[reject]` blind 12: the plan is uncommitted and its review fields empty — plan-only; Finalize commits it with the review fields set.
  - `[false]` `[reject]` blind 13: the frozen snapshot test is brittle — the 205 length and key equality fail on a fixture edit by design, and a throwing entry changes its snapshot string, which fails the test.
  - `[medium]` `[defer]` deferred-ledger: category condition filters carved out with no ledger entry — entry added to `docs/stories/deferred-work.md` and frontmatter `deferred`.

## Design Notes

- **Two steps, one predicate.** `rank` filters pruned and over-cap entries before it groups classes, and moving those into the per-entry scan would change `lowestFloorOf`, the unrankable set and the recipeless rows. So the module exports a structural step and a price step, and `counts` composes them in this order: `pruned`, `over-cap` (only with the option), `other-league`, `no-price`, `under-threshold`. `rank` calls each step where it decides today.

```ts
type Counting =
  | { counts: true; observation: PriceObservation }
  | { counts: false; reason: 'pruned' | 'over-cap' }
  | { counts: false; reason: 'other-league' | 'no-price'; price: Exclude<PriceState, { state: 'priced' }> }
  | { counts: false; reason: 'under-threshold'; observation: PriceObservation };
counts(entry, published: DatasetEntry | undefined, { activeLeague, threshold, craftingItemLevel? })
```

- `other-league` is a `priced` dataset entry whose observation's league differs. A stored `not-yet-synced` state is `no-price` whatever its reason: it holds no price that could support a pair (OQ-45).
- The price step takes the `published` entry that the caller has already looked up. It does not look the key up again, so the NFR-6 budget stays the same.
- **Evaluator.** `areStatFiltersSatisfied(filters, lines)`. `lines` holds the item's explicit stat lines as `{ statId, values: [n] | [n, m] }`, which is AD-38's parser output flattened. For each filter: take each line with that stat id at its value, or at the average of its two values, and sum them. With no such line the filter is not satisfied. A `{}` filter needs only the line. Otherwise the check is `min <= sum <= max` on the edges that are present, with no rounding and a fixed 1e-9 tolerance on each edge, so a float sum of decimal rolls that lands one ULP past an edge still counts (INV-12). The function takes filters rather than an entry so that story 2.5 can derive them once at swap time.
- **Snapshot source.** The durable test uses the frozen tracked list, because a snapshot of the live list would break on every curation edit. The live list is compared once, by a script in the scratchpad.

## Verification

**Commands:**
- `pnpm vitest run packages/core/src/counts packages/core/src/stat-filters packages/sync/src/pricing` -- expected: green.
- `git diff 23448cbfcace6594df70c45fa5a4e66e3a46df9a --stat -- '*.test.ts' ':!packages/core/src/counts' ':!packages/core/src/stat-filters' ':!packages/sync/src/pricing/search-body.frozen.test.ts'` -- expected: empty (no existing test changed).
- `pnpm check` -- expected: exit 0.

**Agent browser checks:**
- `ranking-unchanged`: on `pnpm dev` at the baseline and then on the branch, the top ten ranked rows at the default settings carry the same names and EVs.
- `filter-unchanged`: the downloaded Pick-up Filter text at the default settings is identical at the baseline and on the branch.

## Auto Run Result

Status: built

- **Summary.** `core` exports one "counts" predicate, `counts`, built from `structuralCounting` (pruned, then the optional Crafting Item Level cap) and `priceCounting` (other league, no price, under the threshold). Each reason is named. `rank` decides pruned, cap, league and threshold only through these steps. `statFiltersOf`, `StatFilter` and `FilterEdge` moved from `sync` to `core`, beside the new rolled-value evaluator `areStatFiltersSatisfied`, which uses GM-31 averages, GM-33 sums and inclusive edges. `sync` imports them.
- **Files.**
  - `core/src/counts/counts.ts` (+ tests, + `counts-rank.test.ts`): the predicate and its steps, and a test that `rank` and `counts` agree.
  - `core/src/stat-filters/stat-filters.ts` (+ tests): the derivation and the evaluator.
  - `core/src/rank.ts`: the structural pre-filter.
  - `rank-crafted-row.ts`, `rank-raw-groups.ts`: the price step.
  - `crafting-item-level.ts`: `isWithinCraftingItemLevel`.
  - `core/src/index.ts`: the exports.
  - `sync/src/pricing/search-body.ts`, `condition-filters.ts`: import from `core`.
  - `sync/src/pricing/search-body.frozen.test.ts` (+ snapshot): the bodies of the 205 frozen entries, pinned at the baseline.
  - `docs/stories/deferred-work.md`: two entries.
- **Review.**
  - 26 findings. 9 patches, all low.
  - Two items deferred (four medium rows): `pickUpPurposes`' own pruned and cap test, and category condition filters.
  - 15 rejected, each with its reason in the Review Triage Log.
- **Follow-up review recommendation:** false. The pass patched 0 high and 0 medium entries.
- **Verification.**
  - `pnpm check` passed 8 of 8 after the fixes.
  - The `git diff` of existing test files against the baseline is empty.
  - The search bodies of all 3,466 live entries are byte-identical to the baseline (`cmp`).
  - The after-review agent browser checks passed.
- **Residual risks.**
  - The evaluator has no consumer yet; story 2.5 is the first.
  - `pickUpPurposes` and category condition filters are deferred (see `deferred-work.md`).
  - The renderer reported that the `method` module scripts in `_bmad/method/scripts/` may be out of date. `tickets.py` worked.
