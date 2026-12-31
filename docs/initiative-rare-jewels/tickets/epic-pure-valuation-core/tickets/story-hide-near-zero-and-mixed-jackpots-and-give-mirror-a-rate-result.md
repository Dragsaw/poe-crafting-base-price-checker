---
title: 'Hide near-zero and mixed jackpots, and give Mirror a rate'
type: feature
ticket: '3'
created: '2026-12-31'
status: built
baseline_revision: 'c6484d68d609dff7b7b17c7e3887db333df3f41b'
route: full
route_source: auto
risk: high
review: 'thorough'
review_source: auto
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment, deferred-ledger-audit, ocr-delegate]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - docs/initiative-rare-jewels/tickets/epic-pure-valuation-core/tickets/story-hide-near-zero-and-mixed-jackpots-and-give-mirror-a-rate.md
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md
  - packages/contracts/src/primitives.ts
  - packages/core/src/rare-jewels/jackpots.ts
  - packages/core/src/rare-jewels/priced-triples.ts
  - packages/sync/src/pricing/normalise.ts
  - packages/sync/src/compose-chunk.ts
  - packages/sync/src/chunk/sync-profile.ts
  - tools/currencies-refresh/plan.ts
  - ops/pi/README.md
warnings: [oversized]
deferred:
  - summary: >-
      A wrong currency price above 0 from poe2scout enters data/currencies.json with no warning.
    evidence: |-
      Each currency has this gap. Mirror has the most risk, because its market is thin. See the ledger.
    location: >-
      tools/currencies-refresh/plan.ts
    severity: medium
---

<intent-contract>

## Intent

**Traces:** E04-REQ-10, E04-REQ-11, E04-REQ-12, INV-6, INV-8, INV-9, INV-15, OKR-3

**Problem:** A jackpot row can rest on a price of 0.0001 Divine, which only means that the listings had no rate. A chosen archetype can show a jackpot that the build cannot fully use. A Mirror listing has no rate, so it counts as 0.

**Approach:** Hide a set with a price at the published minimum, reduce the tags of a row to the shared archetypes, and let the refresh add a `mirror` rate that only the rare-jewels profile uses.

## Boundaries & Constraints

**Always:**

- INV-6: a Mirror listing is converted to Divine in the rare-jewels profile. INV-8: a missing price is never shown as a figure. INV-9: nothing is stored. INV-15: with a `mirror` rate in the file, the crafting-bases profile writes the same `dataset.json` and the same report records as without it.
- `sync` and `core` read the published minimum from one constant in `packages/contracts`.
- The crafting-bases profile leaves out the `mirror` rate before `resolveRates` runs (AD-48).
- PA-9 is an open default. Never call it approved by the owner.
- Build the jackpot rules first. The refresh and the profile rule come last, together.

**Never:**

- No edit to the functions of story 4.1 (`leaderboard.ts`, `synergy.ts`, `priced-triples.ts`), the formulas, the order or the keys of story 4.2, or the limit of the timed gate.
- No edit to `packages/web`, `packages/advisor`, `data/`, `ops/pi/`, `openwiki/`, any `.env`, `docs/stories/sprint-status.yaml` or a file of an open pull request (#312, #313, #314), except the small change in `compose-chunk.ts` that Code Map names.
- No hand-made `mirror` entry in `data/currencies.json`, and no run of `pnpm currencies:refresh`, `pnpm sync` or `pnpm sync:batch`.
- No rate for another currency.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E04-REQ-10, INV-8 | Minimum in a full set | 0.0001, 5, 5, 5 | No row, scarce rows on and off | None |
| E04-REQ-10 | Just above it | 0.0002, 5, 5, 5, threshold 0 | One row | None |
| E04-REQ-10, INV-8 | Minimum in a scarce set | 0.0001, 5, 5 and one `no-listings`, scarce on | No row | None |
| E04-REQ-10 | Other views | A triple at 0.0001 | `rankRareJewels` and `summariseModSynergy` count it as priced | None |
| E04-REQ-10 | One constant | Two listings with no rate, through the pricing step | The published price equals the constant | None |
| E04-REQ-11 | Shared archetype | Tags AB, AB, AC, A | `archetypeTags` is A. Matches A, not B, not C | None |
| E04-REQ-11 | Mixed set | Tags A, A, A, B | `archetypeTags` is empty. Shows with no filter, and not with A, B or both | None |
| E04-REQ-11 | Any chosen archetype | B and C chosen, C shared by all four | The row shows | None |
| E04-REQ-11 | No tag source | Any row | No key `archetypeTagSource` | None |
| E04-REQ-11, INV-9 | Shuffled input | Entries and dataset in another order | An equal result | None |
| E04-REQ-12 | Entry absent | No `mirror` in the file, Mirror and Divine prices in the response | One new entry: Mirror price / Divine price, the league and `asOf` of the run | None |
| E04-REQ-12 | Second run | The file from the first run | One `mirror` entry, refreshed | None |
| E04-REQ-12 | No Mirror price | Mirror absent, or `null` | No new entry, exit 0, other rates refreshed | A warning that names `mirror` |
| E04-REQ-12, INV-6 | Rare jewels | One Mirror listing, one Divine listing | The mean of both in Divine, no `unrated-listing-currency` record for `mirror`, a published `mirror` rate | None |
| E04-REQ-12, INV-15 | Crafting bases | The same listings, with and without the rate | Byte-equal `dataset.json`, equal report. Mirror counts as 0 | Its report record, both times |
| E04-REQ-12, INV-15 | A bad `mirror` rate | A `mirror` rate below 0.0001, crafting bases | Equal to a run without it, no `currency-rate-fallback` record | None |
| E04-REQ-12 | Another currency | An `annul` listing, both profiles | Counts as 0 | Its report record |

</intent-contract>

## Code Map

- `packages/contracts/src/primitives.ts`, `packages/contracts/src/index.ts` -- home and export of the constant. Suggested name `PUBLISHED_MINIMUM_DIVINE = 0.0001`.
- `packages/sync/src/pricing/normalise.ts` -- private `RATE_FLOOR = 1 / DIVINE_SCALE`, used by `roundPrice`, `isFloored` and `publishedRate`. Replace it with the constant. `resolveRates` turns loaded rates into the priced rates, the published rates and the fallback records.
- `packages/sync/src/compose-chunk.ts` -- `createChunkLoad` calls `resolveRates(valueOf(await loadCurrencies(fs)), currencyRates)`. This one value feeds the step, the publication and the records, so filter here. PR #314 edits other lines of this file: change only this statement and the import.
- `packages/sync/src/chunk/sync-profile.ts` -- `SyncProfile` and `CRAFTING_BASES_PROFILE`. `packages/sync/src/rare-jewels/profile.ts` -- the other descriptor, no change needed.
- `packages/core/src/rare-jewels/jackpots.ts` -- `pricesOf` tests `priceDivine > 0`. `tagsOf` returns the intersection or the union with `archetypeTagSource`. `hasChosenArchetype` already refuses an empty list when an archetype is chosen.
- `packages/core/src/rare-jewels/jackpots.test.ts`, `jackpot-sets.test.ts`, `jackpot-test-support.ts` -- `setOf`, `tagged`, `jackpotInput`, `bothWays`, `EMPTY`. `packages/core/src/rare-jewels/leaderboard.test.ts`, `synergy.test.ts` -- add cases only.
- `tools/currencies-refresh/plan.ts` -- `planRates` maps only the entries of the file. `currencies-refresh.ts` prints `warnings` and exits 0, so it needs no change.
- `fixtures/poe2scout-currencies.json` -- Mirror 4025206, Divine 750.0276, so the rate is 5370 at three significant figures.
- `packages/sync/src/sync-batch/test-support.ts` (`dependenciesFor`, `LEAGUE`), `packages/sync/src/rare-jewels/triples.test-support.ts` (`rareBatch`, `PRICED_ANSWERS`), `packages/sync/src/pricing/price-entry.test-support.ts` (`listings`, `ok`) -- drive a whole `sync:batch` for each profile. The report and dataset paths are `CRAFTING_PATHS` and `RARE_PATHS` in `rare-jewels/test-support.ts`.

## Tasks & Acceptance

**Execution:**
- [x] `packages/contracts/src/primitives.ts`, `index.ts` -- add and export the constant -- E04-REQ-10
- [x] `packages/sync/src/pricing/normalise.ts` -- use it -- one source
- [x] `packages/core/src/rare-jewels/jackpots.ts` -- a priced constituent needs a price above the constant; `archetypeTags` is the sorted intersection; remove `archetypeTagSource` -- E04-REQ-10, E04-REQ-11
- [x] `packages/core/src/rare-jewels/*.test.ts`, one `packages/sync/src/pricing/` test -- the matrix rows of E04-REQ-10 and E04-REQ-11
- [x] `tools/currencies-refresh/plan.ts` and its tests -- append `mirror` when absent, warn when there is no positive price -- E04-REQ-12
- [x] `packages/sync/src/chunk/sync-profile.ts`, `normalise.ts`, `compose-chunk.ts` -- an optional descriptor field with the currency ids that the profile does not use, set to `mirror` for crafting bases only, applied before `resolveRates` -- E04-REQ-12
- [x] a new test file in `packages/sync/src/rare-jewels/`, for example `mirror-rate.test.ts` -- the profile rows of the matrix, end to end

**Acceptance Criteria:**
- E04-REQ-10, E04-REQ-11: WHILE the input is that of story 4.2, `pnpm test:budget` shall pass with its limit unchanged.
- E04-REQ-12: `git diff` shall show no change under `data/`, `ops/` or `packages/web/`.

## Implementation Notes

- The descriptor field is `unusedCurrencyIds`. `withoutCurrencies` in `normalise.ts` applies it. The `resolveRates` statement of `compose-chunk.ts` is now two statements, because ESLint refuses the deeper nesting. 
- **Owner answers during the build (2026-12-31):** the Mirror rate is for rare jewels only, so OQ-54 is closed and PA-9 is an owner decision. The code did not change. The two PRDs, the spine of this initiative, the initiative, the epic and the story now say so. The intent contract above still calls PA-9 an open default, because it was written before the answer.
- **Ledger:** the owner cancelled the entry that asks for rates for more listing currencies. It is removed. It had no GitHub issue.
- A `mirror` rate of 0.00005 rounds to 0.0001 and gives no `floored` record. The bad-rate test therefore uses 0.00004. With 0.00005 it did not catch a filter that runs after `resolveRates`.
- The refresh appends `mirror` last, so one more test changed: the kept entry of `currencies-refresh.test.ts` is no longer the last line.

Each rule broken once, then restored:

| Break | Failed tests |
| --- | --- |
| `>` to `>=` against the minimum | 2 in `jackpots.test.ts` |
| Intersection to union | 5 in `jackpot-sets.test.ts` |
| Profile filter removed | 2 in `mirror-rate.test.ts` |
| Profile filter after `resolveRates` | 1 in `mirror-rate.test.ts` (the bad rate) |
| No append of `mirror` | 8 in `tools/currencies-refresh/` |
| No check for a positive Mirror price | 3 in `plan.test.ts` |

The Vite build of `packages/web` is byte-identical before and after the change, the JavaScript included.

## Plan Change Log

- 2026-12-31: the line of the intent contract that calls PA-9 an open default no longer holds. The owner decided it during the build (OQ-54).

## Review Triage Log

### 2026-12-31 — Review pass
- verdicts: 21 findings — high 0, medium 1, low 12, false 8, maybe-false 0
- findings:
  - `[low]` `[reject]` Blind: the `mirror` warning fails a check of the host runbook when poe2scout has no Mirror price — the check is a one-time acceptance step, and each other currency warns in the same way. It fails loudly
  - `[low]` `[patch]` Blind: the minimum and the rounding precision can drift apart — a test now ties the constant to `roundDivine`
  - `[low]` `[reject]` Blind: a schema description in `sync-run-report.ts` repeats 0.0001 — a description for readers. No code reads it
  - `[false]` `[reject]` Blind: no test for a `mirror` rate of another league — `price-entry.unrated-and-floor.test.ts` covers a rate of another league for each currency, through the same code
  - `[false]` `[reject]` Blind: the bad-rate test omits a rate of 0 or less — `CurrenciesFileSchema` refuses such a file before `resolveRates`
  - `[low]` `[reject]` Blind: `withoutCurrencies` has no unit test and no guard for divine — the end-to-end tests cover it. No profile lists divine
  - `[low]` `[reject]` Blind: story 4.2 still states the old rules — it is a built story. Story 4.3 states the change
  - `[low]` `[patch]` Blind: the spine memlog still marks the Mirror rule as an assumption — a closing entry is added
  - `[low]` `[patch]` Blind: the rare-jewels spine has no version change — now 1.3.0
  - `[false]` `[reject]` Blind: the plan contradicts itself on PA-9 — about the plan file. Implementation Notes explain it
  - `[false]` `[reject]` Blind: the plan has no verification results — the review was in progress. See Auto Run Result
  - `[false]` `[reject]` Blind: the story says medium risk and the plan says high — raised on purpose, because the change touches the currency data of the live page
  - `[low]` `[patch]` Blind: the PRD row on other currencies is not exact and restates a rule — it now names them and cites FR-23
  - `[low]` `[reject]` Blind: `planRates` checks a price in two places — one short block. A helper would need two kinds of warning
  - `[medium]` `[patch]` Verification gap: no test reads the tags of the missing triple of a scarce row — added
  - `[low]` `[reject]` Intent: a `null` Mirror price has no test of the exit code — the planner test covers it, and the command prints each warning in the same way
  - `[low]` `[reject]` Intent: the second refresh is tested through the planner, not the command — the command adds only the file, which other tests cover
  - `[false]` `[reject]` Intent: the plan still calls PA-9 an open default — the same as above
  - `[low]` `[patch]` Intent: older records keep the old rule — the memlog entry is added. Story 4.2 stays, as above
  - `[false]` `[reject]` Intent: the plan records no result of the budget test and `pnpm check` — the review was in progress
  - `[false]` `[reject]` Intent: no test joins the refresh to a sync run — the file schema joins them, and both sides are tested against it
- The edge-case, ledger and OCR reviews reported no finding.

### 2026-12-31 — Extra review of PR #321
- verdicts: 6 findings — high 0, medium 1, low 5, false 0, maybe-false 0
- findings:
  - `[low]` `[patch]` 1: the rate comes with the second tick, not the first — corrected here, in the story and in the PR text. Story 3.3 has a new check before the switch
  - `[low]` `[patch]` 2: the tests of both jackpot rules check one position — they now run for each of the four, in full and scarce sets
  - `[medium]` `[defer]` 3: a wrong Mirror price above 0 enters with no warning — in the ledger, by decision of the coordinator
  - `[low]` `[patch]` 4: a revert can change crafting-base prices — a revert note is in the story, here and in the PR text
  - `[low]` `[patch]` 5: two code descriptions are not exact — corrected. The page shows neither text
  - `[low]` `[patch]` 6: this file contradicts itself — corrected

## Design Notes

- **Tests that pin the old rules must change, not the code.** `plan.test.ts` (*writes no currency the file does not hold*, the list of seven rates, `written` counts, empty warnings), `currencies-refresh.test.ts` (`wrote 7 rates`, `mirror` undefined), `jackpot-sets.test.ts` (the union case, and `archetypeTags: ['melee']`, which now finds no row) and `jackpots.test.ts` (the two *price of 0* cases become the minimum). Keep a test that the refresh adds no currency other than `mirror`.
- **Why the filter runs before `resolveRates`:** after it, a floored or broken `mirror` rate would still add a report record, and a filter in the pricing step would still publish the rate.
- **Why an optional field:** a profile that uses each rate states nothing.
- **Compare bytes in the INV-15 test.** Read `dataset.json` and `sync-report.json` as text. Assert also that the Mirror record is there, so that two empty runs cannot pass.
- Comments: a non-obvious why only, three lines at most, with an id.

## Verification

**Commands** (the computer is busy, so run only these; do not run `pnpm check`, the pre-push hook does):
- `pnpm exec vitest run --project core rare-jewels` -- expected: all pass
- `pnpm exec vitest run --project sync` -- expected: all pass
- `pnpm exec vitest run tools/currencies-refresh packages/contracts/src/primitives.test.ts` -- expected: all pass
- `pnpm test:budget` -- expected: all pass
- `pnpm typecheck`, and `pnpm exec eslint --max-warnings=0` on each changed file -- expected: clean

**Manual checks (if no CLI):**
- Break each new rule once and confirm that a test fails, then restore it: `>` to `>=` against the minimum; the intersection to the union; the profile filter removed; the profile filter moved after `resolveRates`; the append of `mirror`; the check for a positive Mirror price. Record the results in Implementation Notes.
- No agent browser list: the page cannot change. No page imports `inferFourModJackpots`, `packages/web` never reads `currencies.json`, and the crafting-bases dataset stays equal. Prove it: the JavaScript of a production build of `packages/web` is byte-identical before and after the change.

## Auto Run Result

Status: built

- **Summary:** a set with a price at the published minimum gives no jackpot row. A row holds only the archetypes that all four triples carry. `pnpm currencies:refresh` adds a `mirror` rate, and only the rare-jewels profile uses it.
- **Files changed:**
  - `packages/contracts/src/primitives.ts`, `index.ts`: `PUBLISHED_MINIMUM_DIVINE`
  - `packages/core/src/rare-jewels/jackpots.ts`: the two jackpot rules
  - `packages/sync/src/pricing/normalise.ts`: the shared constant and `withoutCurrencies`
  - `packages/sync/src/chunk/sync-profile.ts`: `unusedCurrencyIds`, set for crafting bases only
  - `packages/sync/src/compose-chunk.ts`: the filter before `resolveRates`. PR #314 changes other lines of this file
  - `tools/currencies-refresh/plan.ts`: the new entry and its warning
  - Tests beside each of these, and the new `packages/sync/src/rare-jewels/mirror-rate.test.ts`
  - The two PRDs, the rare-jewels spine, the initiative, the epic, the story, two memlogs and `docs/stories/deferred-work.md`: the owner answers
- **Review:** 6 findings patched (1 medium, 5 low), none deferred. The extra review of the PR gave 5 more patches and 1 ledger entry. The triage log holds each rejected finding with its reason.
- **Follow-up review:** not recommended by the rule of the workflow. The coordinator runs a separate review.
- **Verification:** `core` rare-jewels 114 passed. The complete `sync` project passed 1181 before the review patches. After them, its rate tests passed again. The refresh, ledger and primitives tests passed 102. `pnpm test:budget` passed with its limit unchanged, with samples of 144 to 160 ms for the rare-jewels case. Type check and ESLint are clean. The JavaScript of the web build is byte-identical to the baseline. `pnpm check` runs in the pre-push hook.
- **Guards broken once after the review:** the tags of priced triples only (the new scarce test failed), and a constant of 0.001 (three tests of `normalise.test.ts` failed).
- **Residual risks:**
  - The rate exists only from the second tick after the merge, because a tick refreshes the rates before it pulls. Before the profile line is edited, check that `data/currencies.json` holds a `mirror` entry.
  - Revert: a revert of the code must also remove the `mirror` entry from `data/currencies.json`, with syncing paused on the host. Without the filter, crafting bases would count Mirror listings at their real value.
  - A wrong price above 0 enters with no warning. The ledger holds it.
  - A real price that rounds to 0.0001 Divine is hidden too, and one listing with no rate beside a rated one still halves a price. The story accepts both.
