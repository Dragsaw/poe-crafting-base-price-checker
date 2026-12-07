---
title: 'A league change gives the other-league No-Verdict, never vendor'
type: feature
ticket: 2
created: '2026-12-07'
status: built
baseline_revision: '525a5638ac5d42c6c0ab12f926959178d665c9bd'
route: full
route_source: auto
risk: medium
review: thorough
review_source: auto
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment, deferred-ledger-audit, must-discharge-audit, ocr-delegate]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - docs/initiative-augment-advisor/tickets/epic-stays-current/tickets/story-a-league-change-gives-the-other-league-no-verdict-never-vendor.md
  - docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md
  - docs/domain/game-mechanics.md
warnings: [oversized]
deferred: []
---

<intent-contract>

## Intent

**Traces:** E04-REQ-05, E04-REQ-06; INV-15; OKR-3

**Problem:** After a league start the price checker re-syncs over days (price checker AD-7, GM-38). Until then every price in Local Data is from the last league, and the Verdict assembly gives vendor for every pair and transmute (story 2.5's residual risk).

**Approach:** Add the *other league* member to the closed `NoVerdictCause` union at AD-40's step 4, decided once per Local Data swap from the dataset. Then guard both Verdict rules: when no counting entry supports sell or augment, but an entry that `core`'s `counts` excludes with reason `other-league` would, the tap gives *other league* instead of vendor (OQ-45).

## Boundaries & Constraints

**Always:** INV-15 — a No-Verdict, never a guess. The reference league is `config.json`'s `league` only (AD-40, price checker AD-19). Causes 1 to 3 and 5 to 6 keep their order. A resolve failure (cause 2) still wins over step 4. When every price is in the reference league, every Verdict stays as it is. A counting entry that supports sell or augment always wins. `no-price` (`not-yet-synced` with no observation, or a stored `not-yet-synced` of any reason), `unresolvable`, `pruned`, `over-cap` and `under-threshold` never block vendor (OQ-33). Step 4's flag is built once per swap in `buildAdvisorIndices`, not per tap (INV-7). The augment guard adds at most one more `isUsefulTransmute` fill per memo key.

**Never:** Edit `packages/core`, `packages/contracts`, `packages/web`, `packages/sync` or `data/`. Edit `copy-key.ts`, `keyboard-hook-uiohook.ts` or `tap-handler.ts` (AD-41 review gate). Detect the game's own league (A-6). Re-check the threshold on a last-league price. Change the stale mark or the refresh (story 4.1).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E04-REQ-05 | all last league | every observation `priced` in another league; hybrid pair, jewel transmute, untracked class | `other-league` | — |
| E04-REQ-05 | empty dataset | no `priced` observation at all | `other-league` | — |
| E04-REQ-05 | step 4 before step 5 | all last league, Settings Line absent or unreadable | `other-league` | — |
| E04-REQ-05 | cause 2 first | all last league, a resolve failure | `item-text-not-parsed` | — |
| E04-REQ-06 | sell guard | mixed: the pair's only satisfied entry priced last league | `other-league` | — |
| E04-REQ-06 | not a block | the same entry `not-yet-synced` (`never-synced`, `league-mismatch` stored) or absent, or `unresolvable` | `vendor` | — |
| E04-REQ-06 | other exclusions | the last-league entry is pruned, or a roll is outside its band | `vendor` | — |
| E04-REQ-06 | augment guard | mixed: the transmute useful only through a last-league entry | `other-league` | — |
| E04-REQ-06 | augment over cap | the only useful entry is last league and over the Crafting Item Level cap | `vendor` | — |
| E04-REQ-06 | support wins | one counting satisfied entry and one last-league one, for sell and for augment | `sell`, `augment` | — |
| INV-15 | step 6 first | mixed data, an Unrankable class | `unrankable-class` | — |

</intent-contract>

## Code Map

- `packages/advisor/src/domain/no-verdict-cause.ts` -- `NO_VERDICT_CAUSES`; add `'other-league'` right after `'no-local-data'`. `tap-record.ts` reads the array for `TapRecordSchema`, so the log accepts it with no other change.
- `packages/advisor/src/domain/badge-copy.ts` -- `CAUSE_WORDS` is a total `Record`; add the provisional words `other league` (OQ-35).
- `packages/advisor/src/domain/sell-index.ts` -- `AdvisorIndices` (built per swap by `buildAdvisorIndices`); add `hasReferenceLeaguePrice: boolean` from `set.dataset.entries` and `set.config.league`. `SellCandidate.counting` already holds `counts`' reason; drop the "story 4.2" note on it.
- `packages/advisor/src/domain/verdict-assembly.ts` -- `decideTap`: insert step 4 after `readLines` and before `readSettings`. `sellOrVendor`: sell, then the `other-league` guard, then vendor. `augmentOrVendor`: take the three-way outcome from the augment index.
- `packages/advisor/src/domain/augment/augment-index.ts` -- `heldIndexOf` builds `counting` per class; add an `otherLeague` per-class list (entries whose `counts(...)` with the same options gives `{ counts: false, reason: 'other-league' }`). `isUsefulAugment` becomes a function giving `'augment' | 'vendor' | 'other-league'`, memoised under the same key.
- `packages/core/src/counts/counts.ts` -- read only: `counts` gives `other-league` only for a stored `priced` observation from another league, after the structural step.
- `packages/advisor/src/shell/test-support/verdict-fixtures.ts` -- `localDataWith`; add a reference-league anchor entry by default, so existing fixtures with an empty dataset still pass step 4.
- `packages/advisor/src/domain/verdict-assembly.test.ts` -- line 52 pins vendor for a last-league entry "until story 4.2"; flip it.
- `packages/advisor/src/domain/verdict-causes.test.ts`, `augment/augment-index.test.ts`, `badge-copy.test.ts` -- cause-order and memo tests to extend.

## Tasks & Acceptance

**Execution:**
- [x] `packages/advisor/src/domain/no-verdict-cause.ts`, `badge-copy.ts` -- add the cause and its words -- AD-40's closed union.
- [x] `packages/advisor/src/domain/sell-index.ts` -- add `hasReferenceLeaguePrice` to `AdvisorIndices` -- step 4 per swap.
- [x] `packages/advisor/src/domain/augment/augment-index.ts` -- the `otherLeague` list and the three-way outcome -- the augment guard.
- [x] `packages/advisor/src/domain/verdict-assembly.ts` -- step 4, the sell guard, the augment outcome -- E04-REQ-05, E04-REQ-06.
- [x] `packages/advisor/src/shell/test-support/verdict-fixtures.ts` -- a default reference-league anchor entry for an untracked key, with an opt-out -- keeps the existing fixtures on their Verdicts.
- [x] `packages/advisor/src/domain/verdict-league.test.ts` (new) -- every row of the I/O matrix over a last-league and a mixed Local Data fixture -- the story's Verification.
- [x] `packages/advisor/src/domain/verdict-assembly.test.ts`, `augment/augment-index.test.ts`, `badge-copy.test.ts` -- flip the line-52 case; one memo test that a guarded key fills at most twice and then hits the memo; the cause's words -- regression.

**Acceptance Criteria:**
- E04-REQ-05: WHEN Local Data holds no `priced` observation in `config.json`'s league, the Badge shall show *other league* for any parsed magic item, before any Settings Line cause.
- E04-REQ-06: IF no counting entry supports sell or augment and an entry excluded only by another league's price would, THEN the Badge shall show *other league*, not vendor.
- E04-REQ-06: WHEN no supporting entry is excluded by another league's price, the Badge shall show vendor as before.
- INV-15: WHEN every price is in the reference league, the Badge shall show the same Verdict or cause as before this change.

## Implementation Notes

- `isUsefulAugment` became `augmentOutcomeOf`, giving `'augment' | 'vendor' | 'other-league'`; one `counts` call per entry sorts it into `counting` or `otherLeague`, so an over-cap entry never reaches the guard. A guarded memo key fills twice, then hits the memo.
- Step 4 lives in `readLinesInLeague` beside `readLines`, because a check inline in `decideTap` broke the lint complexity limit.
- `shell/test-support/local-data-fixtures.ts` (not in the Code Map) also needed a reference-league price: its empty dataset failed 13 shell tests in `tap-handler.test.ts` and `tap-inputs.test.ts` once step 4 landed. No production shell code changed.
- The cause-order cases are in the new `verdict-league.test.ts`, not `verdict-causes.test.ts`.
- `copy-key.ts`, `keyboard-hook-uiohook.ts` and `tap-handler.ts` are unchanged (AD-41).
- Verified: `pnpm exec vitest run --project advisor` 29 files, 374 tests pass; `pnpm check` exit 0.

## Plan Change Log

## Review Triage Log

### 2026-12-07 — Review pass
- verdicts: 23 findings — high 0, medium 2, low 12, false 9, maybe-false 0
- findings:
  - `[medium]` `[patch]` verification-gap: no test isolates the reference league from `config.json` (fixtures set `dataset.league` = `config.league`) — added a config-league override and two cases.
  - `[medium]` `[patch]` verification-gap: the augment guard's not-a-block rule is untested (no-price and unresolvable jewel entries) — added an it.each giving vendor.
  - `[false]` `[reject]` verification-gap other: a last-league price under the threshold gives *other league* — intended: `counts` gives `other-league` before the threshold, and a last-league price says nothing about this league (GM-38, AD-40); the plan's Never forbids a threshold re-check. A test now pins it.
  - `[low]` `[patch]` blind 1: the sub-threshold last-league case is not pinned — the same tests as above, for sell and augment.
  - `[low]` `[reject]` blind 2: `hasReferenceLeaguePrice` repeats AD-19's league comparison instead of `resolvedPrice` — `resolvedPrice` is not exported from `core`, and this story may not change `core`; the comparison is one line, against `config.league` as AD-40 states.
  - `[low]` `[reject]` blind 3: no shell-level test of the new cause — the tap record's enum spreads `NO_VERDICT_CAUSES` and the copy test covers the words; a shell round trip adds a test for no changed shell code.
  - `[low]` `[patch]` blind 4: the ticket's verify asks for a current-league vendor control — added: the same entry under the threshold in the reference league gives vendor.
  - `[low]` `[patch]` blind 5: only cause 2 is shown before step 4 — added causes 1, 2 (not magic, unidentified) and 3 over last-league data.
  - `[low]` `[reject]` blind 6: the two fixture anchors differ and rest on "a key no test tracks" — no index reads an untracked dataset key (`craftedOf` walks tracked entries); a shared builder fixes no observed harm.
  - `[low]` `[patch]` blind 7: the memo test title says "at most twice" but asserts exactly 2 — renamed.
  - `[low]` `[reject]` blind 8: a last-league price on an untracked class after step 4 passes is unpinned — the existing untracked-class vendor test runs with the anchor in place; a new case guards no changed branch.
  - `[low]` `[patch]` blind 9: the memo field `useful` holds an outcome, and the split fill's precondition is unstated — renamed to `outcomes`, and one line states the any-of precondition.
  - `[low]` `[patch]` ocr 1: the over-cap test title names only its last assertion — split or renamed.
  - `[low]` `[patch]` ocr 2: the sell support-wins test title hides its control — split or renamed.
  - `[low]` `[patch]` ocr 3: the augment support-wins test title hides its control — split or renamed.
  - `[false]` `[reject]` intent 2: shell fixtures gained an anchor without shell tests of the cause — the anchor keeps the shell tests on their pre-story Verdicts, which is the "must not change" rule; step 4 is tested at the assembly.
  - `[false]` `[reject]` intent 3: step 4 runs after the stat resolve — the stat resolve's failures are cause 2 (*Item Text not parsed*), which AD-40 orders first.
  - `[false]` `[reject]` intent 4: the augment guard fills over the other-league entries alone, not the union — `isUsefulTransmute` is `counting.some(...)`, so the union is useful iff either part is, and the counting part was already false.
  - `[false]` `[reject]` intent 5: "only another league" is left to `core` — that is the plan's design: story 2.3's predicate owns the reason order, and the pruned, band and over-cap cases test it from outside.
  - `[false]` `[reject]` intent 6: config-only league untested — duplicate of the first row, patched there.
  - `[false]` `[reject]` intent 7: fixtures are built in code, not on disk — `localDataWith` validates through AD-36's schemas as on-disk files would; the story's "fixture" names no format.
  - `[false]` `[reject]` intent 8: two fills per memo key changes INV-7's contract — the plan's Always allows at most one more fill per key, and the memo still fills one key per tap.
  - `[false]` `[reject]` intent 9: an untracked class gives *other league* at league start — the story asks *other league* "for any parsed magic item", and step 4 precedes step 7's vendor.
  - edge-case-hunter, deferred-ledger-audit, must-discharge-audit: no findings.

## Design Notes

- **Step 4 reads AD-40 literally.** No `priced` observation in the reference league gives *other league*, also for an empty dataset or one of only `not-yet-synced` states. The narrower reading ("and some price is from another league") would give vendor for every item of a league-start set whose sync stored `league-mismatch` states, which is what AD-40 *Prevents* names.
- **Fixtures.** `localDataWith` appends one `priced` entry in the reference league for a crafted key that no test tracks (`referenceLeague: false` omits it). A dataset entry with no tracked entry is valid and no index reads it.
- **Sell guard.**
  ```ts
  const satisfied = candidates.filter(({ filters }) => areStatFiltersSatisfied(filters, lines));
  if (satisfied.some(({ counting }) => counting.counts)) return 'sell';
  return satisfied.some(({ counting }) => !counting.counts && counting.reason === 'other-league') ? 'other-league' : 'vendor';
  ```
- **Augment guard.** Fill `isUsefulTransmute` over `counting` first; only when that is false and the class's `otherLeague` list is not empty, fill again over `otherLeague`. Memoise the outcome, not the boolean.

## Verification

**Commands:**
- `pnpm exec vitest run --project advisor` -- expected: all pass, including `verdict-league.test.ts` (the package is `@poe/advisor` and has no `test` script, so `pnpm --filter advisor test` runs nothing).
- `pnpm check` -- expected: exit 0.

No agent browser checks: the change touches only `packages/advisor/` and `docs/`, so no page can change.

## Auto Run Result

Status: built

- **Change:** AD-40's step 4 gives the new No-Verdict cause *other league* when Local Data holds no `priced` observation in `config.json`'s league (read literally, an empty dataset included). The sell and augment rules give *other league* instead of vendor when only an entry that `counts` excludes for another league's price would support the item (OQ-45). `no-price`, `unresolvable`, pruned, over-cap and out-of-band entries still give vendor.
- **Files:**
  - `packages/advisor/src/domain/no-verdict-cause.ts`, `badge-copy.ts` -- the cause and its provisional words.
  - `packages/advisor/src/domain/sell-index.ts` -- `hasReferenceLeaguePrice`, built per swap.
  - `packages/advisor/src/domain/augment/augment-index.ts` -- the `otherLeague` lists and `augmentOutcomeOf`; the memo field is now `outcomes`.
  - `packages/advisor/src/domain/verdict-assembly.ts` -- step 4 (`readLinesInLeague`) and the sell guard.
  - `packages/advisor/src/shell/test-support/verdict-fixtures.ts`, `local-data-fixtures.ts` -- a reference-league anchor price and a `configLeague` override.
  - `packages/advisor/src/domain/verdict-league.test.ts` (new) and existing tests -- the matrix and regressions.
- **Review:** 23 findings; 13 patched (2 medium, 11 low), 0 deferred; rejected: blind 2 (needs a `core` export the story forbids), blind 3, 6, 8 (low, no observed harm), and 9 `false` rows with refutations in the triage log.
- **Follow-up review recommended:** false (no high patched; the two medium patches were test-only additions, which leave no unverified risk).
- **Verification:** `pnpm exec vitest run --project advisor` passes; `pnpm check` 8 of 8 stages pass after the review patches.
- **Residual risks:** the cause words are provisional (OQ-35). The game's own league is not detected (A-6). `copy-key.ts`, `keyboard-hook-uiohook.ts` and `tap-handler.ts` are unchanged.
