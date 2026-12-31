---
title: 'Price one jewel triple with an exact three-modifier search'
type: feature
ticket: '1'
created: '2026-12-31'
status: built
baseline_revision: 'b45459fea41a53556b50c5a9b32fb06ecdbc01a0'
route: full
route_source: auto
risk: medium
review: thorough
review_source: auto
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment, deferred-ledger-audit, must-discharge-audit, ocr-delegate]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - docs/initiative-rare-jewels/tickets/epic-exact3-trade-sync/tickets/story-price-one-jewel-triple-with-an-exact-three-modifier-search.md
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md
  - docs/domain/game-mechanics.md
  - packages/sync/src/pricing/price-entry.ts
  - packages/sync/src/pricing/price-entry-leg.ts
  - packages/sync/src/pricing/search-body.ts
  - packages/sync/src/pricing/normalise.ts
  - packages/sync/src/pricing/price-entry.test-support.ts
  - fixtures/trade-rare-jewel-exact3-search.json
  - fixtures/trade-rare-jewel-exact3-fetch.json
warnings: [oversized]
deferred: []
---

<intent-contract>

## Intent

**Traces:** E03-REQ-01, E03-REQ-02, E03-REQ-03, INV-1, INV-3, INV-5, INV-6, INV-8, OKR-2

**Problem:** The sync can price crafting bases only. A rare-jewel triple needs the price of jewels that hold exactly its three modifiers, because a jewel with a fourth modifier has another price.

**Approach:** Add the AD-48 search body and a pricing step for one triple in `packages/sync/src/rare-jewels/`. The step reuses `price-entry.ts`, which takes a body builder and a key function as parameters, with crafting-base defaults.

## Boundaries & Constraints

**Always:**

- INV-1: three jewel types only. INV-3: one price per triple. INV-5: exactly three modifiers. INV-6: every currency, shown in Divine. INV-8: a missing price is never zero.
- One implementation of the pricing step serves both entry types.
- The body has the key order of AD-48. The stat ids keep the order of the entry, then the exact-count filter follows.
- Tests use captured or synthetic responses only. They pin the league, the rates and the triple as literals, and do not read `data/`.

**Never:**

- Do not edit an existing test or test support file in `packages/sync/src/pricing/`, `search-body.ts`, `search-body.frozen.snapshot.json`, or the two fixture files.
- Do not touch `dry-run.ts`, `fixture-port.ts`, `fixture-names.ts`, the sync commands or a rare-jewels profile descriptor (story 3.2). Do not touch `ops/pi/`, `test.yml` (story 1.4) or `data/`.
- No price filter, currency filter or roll bound in the body, and no stored roll value (OQ-52).
- No live trade request.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E03-REQ-01, INV-1, INV-5 | Body per type | One triple each of Ruby, Emerald, Sapphire | The serialised body equals the AD-48 text, byte for byte, with type and stats filled in | No error expected |
| E03-REQ-01 | Stat order | The three ids of the entry | Same order in the body, each with `value: {}`, then `pseudo.pseudo_number_of_affix_mods` with min 3 and max 3 | No error expected |
| E03-REQ-02, INV-6 | No currency limit | The body | No `trade_filters` key | No error expected |
| E03-REQ-02, INV-6 | Mixed currencies | Unsorted listings in Chaos, Exalted and Divine, where the two cheapest are not first | The exact mean of the two cheapest in Divine | No error expected |
| E03-REQ-02 | Captures | The captured search and fetch | `priced`, mean of the first two converted listings (5 and 8 chaos), `sampleSize` 10 | No error expected |
| E03-REQ-02, INV-3 | Many results | 49 results | One search, then one fetch of the first 10 ids | No error expected |
| E03-REQ-03, INV-8 | Empty result | `result: []` | `no-listings`, no fetch, no price field | No error expected |
| E03-REQ-03, INV-8 | No Divine rate | Listings, no current `divine` rate | `not-yet-synced` with `no-exchange-rate`, no price field | No error expected |
| E03-REQ-02 | Unrated currency | One listing whose currency has no rate, beside rated ones | `priced`, that listing counts as 0, and an `unrated-listing-currency` record names the currency (AD-20) | No error expected |
| E03-REQ-03 | Refused search | `400` on the search, a published entry exists | The entry in the error has a new `lastAttemptedAt`. Its price state and search fields do not change | `MalformedRequestError` |
| E03-REQ-03 | Stored entry | A priced triple | `entryKey` is `rareJewelCanonicalKey(entry)`. `DatasetEntrySchema` accepts the entry. No roll value is in it | No error expected |

</intent-contract>

## Code Map

- `packages/sync/src/pricing/price-entry.ts` -- `priceEntry`, `serialisedSearch` and `createPricingStep` use `canonicalKey`, `buildSearchBody` and `TrackedEntry` directly. These become parameters. All else (search, fetch, `priceOf`, states, errors) is already independent of the entry type and stays as it is. About 288 effective lines against an ESLint `max-lines` of 300 (blank lines and comments do not count).
- `packages/sync/src/pricing/price-entry-leg.ts` -- 66 lines. The place for moved code if `price-entry.ts` exceeds the limit. `pricing/` already holds 25 files, the cap of the spine, so add no file there.
- `packages/sync/src/compose-chunk.ts` -- `composeChunk` shows the overload pattern for a default that depends on a type parameter.
- `packages/sync/src/chunk/sync-profile.ts` -- `SyncProfile.createStep` is `(options: PricingStepOptions) => ChunkStep<Entry>`. Read only. Story 3.2 assigns the new step to it.
- `packages/sync/src/chunk/run-chunk.ts` -- `ChunkStep<Entry>` and `StepResult`. Read only.
- `@poe/contracts` -- `RareJewelTrackedEntry`, `RareJewelType`, `rareJewelCanonicalKey`, `DatasetEntrySchema`, `createFakeHttpPort`, `createFakeClockPort`.
- `@poe/core` -- the `StatFilter` type fits each filter, with `value: {}` for no bound.
- `packages/sync/src/pricing/price-entry.test-support.ts` -- import `ok`, `status`, `ids`, `listings` and `rate`. Its `setup` is for crafting bases only.
- The captured triple: `Sapphire`, `2P+1S`, `explicit.stat_2482852589`, `explicit.stat_2974417149`, `explicit.stat_3556824919`. League `Conquerors of Wraeclast`.

## Tasks & Acceptance

**Execution:**

- [x] `packages/sync/src/pricing/price-entry.ts` -- add a second, optional parameter to `createPricingStep` with `keyOf` and `buildBody`, through overloads. The default is the crafting-base pair. Keep `PricingStepOptions` unchanged -- one implementation, and no caller changes.
- [x] `packages/sync/src/rare-jewels/search-body.ts` -- add `buildRareJewelSearchBody` and its body type -- AD-48.
- [x] `packages/sync/src/rare-jewels/pricing-step.ts` -- add `createRareJewelPricingStep(options: PricingStepOptions): ChunkStep<RareJewelTrackedEntry>` -- ready for the descriptor of story 3.2.
- [x] `packages/sync/src/index.ts` -- export both functions and the body type.
- [x] `packages/sync/src/rare-jewels/search-body.test.ts` and `pricing-step.test.ts` -- cover each matrix row. Compare the body as a string with a literal, because `toEqual` ignores key order. Serve the captures with `createFakeHttpPort` at the real search and fetch URLs.

**Acceptance Criteria:**

- E03-REQ-03: The crafting-base step and the rare-jewel step shall share the implementation in `price-entry.ts`.
- E03-REQ-03: The existing pricing suites shall pass without an edit.
- E03-REQ-02: The pricing step shall send one search and at most one fetch for each entry.

## Implementation Notes

- `createPricingStep` takes an optional `EntryPricing` (`keyOf`, `buildBody`) through overloads. Callers and `PricingStepOptions` are unchanged.
- The change took `price-entry.ts` to 301 effective lines against the limit of 300. The response parsers therefore moved to `price-entry-leg.ts` with no logic change. The story does not list that file under *Touched files*.
- The capture test pins the Chaos rate at 0.05 Divine. At the 0.13078 of the crafting-base fixture test, 8 chaos is worth more than 1 divine, and the first two listings would not be the two cheapest.
- The review fixes were made in the main session, because a resumed subagent runs in the background.
- Review brief rule 4 binds `risk: high` only, and this story has `risk: medium`. Six parts were still broken once each, and at least one new test failed each time: the exact-count filter removed, its maximum set to 4, the corrupted filter removed, a wrong key function, no sort in Divine, and the missing Divine rate not checked. All changes are restored. The story adds no file that a person maintains.
- Story acceptance does not apply: the `3-1-` key of `sprint-status.yaml` belongs to an older crafting-base story.

## Plan Change Log

## Review Triage Log

### 2026-12-31 — Review pass

- verdicts: 17 findings — high 0, medium 0, low 10, false 7, maybe-false 0
- findings:
  - `[false]` `[reject]` blind-hunter: the overload implementation hides the generic — `priceEntry<Entry>` and `serialisedSearch<Entry>` are generic, so a read of a crafting-only field there does not compile. `createPricingStep` never reads the entry.
  - `[low]` `[reject]` blind-hunter: the step needs `itemTypes` and does not use it — `SyncProfile.createStep` passes `PricingStepOptions`, so a narrower type gains nothing.
  - `[low]` `[reject]` blind-hunter: the throw contract of `buildBody` is not documented — no builder has another refusal, so this guards a state that does not exist.
  - `[low]` `[reject]` blind-hunter: no rare-jewel test for a fetch failure or a yield — the code is shared, and `price-entry.yields-and-failures.test.ts` covers each leg.
  - `[low]` `[patch]` blind-hunter: the no-price tests do not start from a published price — both tests now start from a published price and prove that it is replaced (INV-8).
  - `[false]` `[reject]` blind-hunter: the key test cannot detect a wrong key format — `canonical-key.test.ts` in `contracts` asserts the literal key and the sort.
  - `[low]` `[reject]` blind-hunter: the one-listing case does not assert the price — `price-entry.test.ts` covers it in the shared code.
  - `[false]` `[reject]` blind-hunter: a nested currency filter would pass — the literal body test fails on any extra key.
  - `[low]` `[patch]` blind-hunter: the exact-count comment overstates GM-69 — the comment now states the `Sapphire` limit and cites A-9.
  - `[low]` `[reject]` blind-hunter: the parsers do not belong in the leg file — the file handles one request and its answer, and `pricing/` is at its cap of 25 files.
  - `[low]` `[reject]` blind-hunter: `EntryPricing` is not exported from the package — no consumer outside `sync` names it, and an export adds public surface.
  - `[low]` `[reject]` blind-hunter: the plan record is incomplete — it concerns the plan file only. Finalize fills it.
  - `[false]` `[reject]` intent-alignment: `unresolvable` cannot come from the step — AD-46 gives that state to the catalogue check of story 3.2 (E03-REQ-05).
  - `[false]` `[reject]` intent-alignment: a fetch `400` changes the search fields — this is the crafting-base rule of AD-9, and the story asks for the same behaviour.
  - `[low]` `[reject]` intent-alignment: `price-entry-leg.ts` is not in the touched files — the lint limit forced the move. The story does not forbid it, and the PR names it.
  - `[false]` `[reject]` intent-alignment: the missing Divine rate is a rate of another league — `currentRates` drops it, so the step sees no Divine rate.
  - `[false]` `[reject]` intent-alignment: the plan record has no proof of verification — it concerns the plan file only.
- edge-case-hunter, verification-gap, deferred-ledger-audit, must-discharge-audit and ocr-delegate: zero findings.
- Review brief rule 3 (merged after this pass): each rejected true finding was checked again. None of them can pass a gate, lose approved data or paid results, or fail on a normal edit of a file that a person maintains. No verdict or route changed.

## Design Notes

`PricingStepOptions` stays free of the entry type, because `compose-chunk.ts` and each profile descriptor pass it. A second parameter keeps both of them unchanged.

The step cannot record `unresolvable` for a triple. That state comes from the catalogue check at run start (AD-46), which story 3.2 adds.

## Verification

**Commands:**

- `pnpm exec vitest run --project sync rare-jewels pricing` -- expected: all pass, with both new test files in the output
- `git diff --stat origin/master -- packages/sync/src/pricing fixtures data` -- expected: only `price-entry.ts`, and `price-entry-leg.ts` if code moved
- `pnpm check` -- expected: exit 0

No agent browser check applies: the change is in `packages/sync` only, so the page cannot change.

## Auto Run Result

Status: built

**Summary:** The sync can price one rare-jewel triple. The search body is the one of AD-48, and the pricing step shares the implementation of the crafting bases. No sync command uses the step yet (story 3.2).

**Files changed:**

- `packages/sync/src/rare-jewels/search-body.ts`: the AD-48 body
- `packages/sync/src/rare-jewels/pricing-step.ts`: the pricing step for a triple
- `packages/sync/src/rare-jewels/search-body.test.ts`, `pricing-step.test.ts`: 12 tests for the matrix
- `packages/sync/src/pricing/price-entry.ts`: the body builder and the key function are parameters
- `packages/sync/src/pricing/price-entry-leg.ts`: holds the response parsers, moved without a change
- `packages/sync/src/index.ts`: exports

**Review:** 17 findings. 2 patched (both low), 0 deferred, 15 rejected with the reasons in the triage log.

**Follow-up review recommended:** false. Patched entries: high 0, medium 0, low 2.

**Verification:**

- `pnpm exec vitest run --project sync rare-jewels pricing`: 19 files, 214 tests, all pass
- `pnpm check`: 8 of 8 checks pass
- No existing test, fixture or `data/` file changed. No live trade request was sent.

**Residual risks:** The exact-count filter is measured on `Sapphire` only (GM-69). Story 3.3 tests `Ruby` and `Emerald` live (A-9).
