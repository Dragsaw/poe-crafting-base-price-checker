---
title: 'Sync keeps or skips a currency rate that publishes as 0'
type: bugfix
ticket: ''
created: '2026-12-05'
status: done
baseline_revision: '13224c90781bea41dadb380373a2a00d77395ed4'
route: full
route_source: auto
risk: medium
review: thorough
review_source: auto
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment, deferred-ledger-audit, must-discharge-audit, ocr-delegate]
review_loop_iteration: 0
context:
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** `tools/currencies-refresh` writes rates at 3 significant figures, and a valid rate below 0.00005 (greater-orb-of-transmutation hit 0.0000422, 0.0000211, 0.0000222, 0.0000241) rounds to `0` in `outputRate` at 4dp. The sync then refuses to write `data/dataset.json` (`currencyRates.3.rate: Too small`), the Pi run ends `unrecoverable-error`, and the deploy gate's `pnpm sync:dry` data test fails (deploy runs 46594845273, 46799305980, 46829089813, 47255862502).

**Approach:** Before pricing, `sync` resolves the loaded rates. A rate whose published value is not a positive finite number keeps the last good rate of that currency from the previous `dataset.json` `currencyRates` (same league, its own `asOf`), or is skipped when there is none. Pricing and the published rate set both use the resolved set, and the sync report records each kept or skipped rate.

**Success signal:** `pnpm test:data` passes over the `data/` of commit 0bffb79, which fails before the fix.

## Boundaries & Constraints

**Always:** The kept rate is copied unchanged (rate, source, league, asOf) — never restamped (AD-19, AD-20). A skipped currency is absent from both the pricing map and the published set, so the existing `no-exchange-rate` and uncostable paths apply. Divine is always 1.

**Never:** Relax `DivineAmountSchema` or `CurrenciesFileSchema` (a literal 0 in the file stays refused). Change rate rounding precision. Touch `tools/currencies-refresh` (it already keeps an entry on a non-positive price). Change the PRD.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E1 | Rounds to 0, last good exists | file rate 0.0000422, published 0.0112 same league | published and pricing use 0.0112 with its old asOf; record `kept` | run succeeds |
| E2 | Rounds to 0, no last good | no published rate for the currency | currency omitted; listings in it are `no-exchange-rate`; record `skipped` | run succeeds |
| E3 | 0, negative, NaN, Infinity | function input | same as E1/E2 | no throw |
| E4 | Last good from another league | published league differs | treated as no last good → skipped | — |
| E5 | Healthy rate | 0.0003 | unchanged, no record | — |

</frozen-after-approval>

## Code Map

- `packages/sync/src/pricing/normalise.ts` -- add `resolveRates(loaded, published)` beside `outputRate`; reuse `roundDivine`, `DIVINE_CURRENCY_ID`.
- `packages/sync/src/compose-chunk.ts` `createChunkLoad` -- call `resolveRates` once; pass the result to `createPricingStep` and `outputRates`; return its records on `ChunkSetup`.
- `packages/sync/src/chunk/run-chunk.ts` -- `ChunkLoadContext` gains `currencyRates` (previous published); `ChunkSetup` gains optional `records`.
- `packages/sync/src/chunk/run-chunk/run-start.ts` `loadRunInputs` -- pass `state.dataset?.currencyRates ?? []`; push `ready.records` into `state.checkRecords`.
- `packages/sync/src/chunk/run-chunk/run-state.ts` -- `checkRecords` doc comment names the new record first.
- `packages/contracts/src/sync-run-report.ts` -- new `currency-rate-fallback` record (`currencyId`, `action: kept|skipped`, optional `fileRate`, `keptRate`, `keptAsOf`), add to union and `RECORD_SUBJECTS` (`currencyId`, `league`); bump `SYNC_REPORT_SCHEMA_VERSION` to 1.4.0 (+ the two version tests).
- Do not change: `price-entry.ts` (`currentRates` already filters by league; a missing rate is already `no-exchange-rate`), `web` (no generic record renderer; `problem-summary.ts` reads only `pinned-starvation`).

## Tasks & Acceptance

**Execution:**
- [x] `packages/contracts/src/sync-run-report.ts` -- record schema, subjects, version 1.4.0 -- report says which rates were kept or skipped.
- [x] `packages/sync/src/pricing/normalise.ts` -- `resolveRates` -- one place decides usable/kept/skipped.
- [x] `packages/sync/src/chunk/run-chunk.ts`, `run-chunk/run-start.ts`, `compose-chunk.ts` -- plumbing.
- [x] `packages/sync/src/pricing/normalise.test.ts` -- E1–E5 unit tests.
- [x] `packages/sync/src/dry-run.test.ts` (the live chunk composition through `runChunk`) -- a chunk whose `currencies.json` holds a sub-0.00005 rate publishes a valid dataset with the kept rate and writes a `kept` record; without a prior dataset it skips and records `skipped`.
- [x] spine AD-20 note + revision 58, `.memlog.md` line.

**Acceptance Criteria:**
- WHEN a loaded rate publishes as a non-positive or non-finite number, the sync shall complete and write a schema-valid `dataset.json` and `sync-report.json`.
- WHEN `pnpm test:data` runs over 0bffb79's `data/`, the dry-run data test shall pass.

## Implementation Notes

Implemented directly in this session (an Orca worker may not start helper agents for the build; review lenses ran as the flow requires).

- Replay of the success signal: `data/currencies.json` and `data/dataset.json` from 0bffb79, `pnpm exec vitest run --project data packages/sync/src/dry-run.data.test.ts`: 2 passed; the dry-run report holds `{ currency-rate-fallback, greater-orb-of-transmutation, kept, fileRate 0.0000422, keptRate 0.009, keptAsOf 2026-12-03T23:00:08Z }`. Red before the fix per deploy runs 46594845273, 46799305980, 46829089813, 47255862502 (same InvalidArtifactError). `data/` restored with `git checkout data/`.
- Mutation check: passing the raw loaded rates to `createPricingStep` fails both priced-listing dry-run tests.
- E3 (negative, NaN, Infinity) is reachable only at the function level: `CurrenciesFileSchema` refuses those in the file, and JSON holds no NaN. In the file the only way in is a positive rate below 0.00005.

## Plan Change Log

- 2026-12-06, owner renegotiation: a positive rate that rounds to 0 at 4dp is published as 0.0001 (`outputRate`) and reported `floored`; the 4dp rule stays. Keep-last-good and skip now apply only to a rate of 0 or less, or not finite, which the file schema already refuses, so they are covered by unit tests only. The `currencyRates` run-failure record is removed from `data/sync-report.json`.

## Review Triage Log

Pass 1: 2 medium, 3 low patched; 9 rejected (false or by owner decision); 0 deferred.

| Finding | Verdict | Route | Evidence or action |
|---|---|---|---|
| No test proves pricing uses the resolved set (verification-gap) | medium | patch | Added kept-price and no-exchange-rate dry-run tests with a chaos listing; the raw-rate mutation fails both. |
| Record subject `currencyId, action` lets kept and skipped coexist for one currency; no league (blind, verification-gap other) | medium | patch | Record gains `league`; subject is `currencyId, league`, so a repeat replaces in place. |
| AD-20 note says AD-10 ages the kept rate, but Craft Cost rates are not aged (blind) | low | patch | Note now says listing prices carry the old asOf and a Craft Cost is not aged. |
| Spine Logging list omits the new record (blind) | low | patch | Added. FR-25 citation dropped from the AD-20 note. |
| `isPublishable` duplicates outputRate rounding; divine test asserts records only (blind) | low | patch | `isPublishable` now tests `outputRate(rate).rate`; divine test asserts rates too. |
| Kept rate never expires and may overstate the true rate (blind, edge-case) | false | reject | Owner's chosen behaviour (keep last good, old asOf); listing prices age through AD-10. Raised in the PR for the owner. |
| Duplicate rows of one currency and league in the loaded file (OCR, edge-case) | low | reject | The refresher and the hand-kept file hold one row per currency; fix adds branches for an unseen state. |
| `published.find` takes the first, not newest, prior rate (OCR) | false | reject | `currencyRates` is `outputRates` of the file, one row per currency and league. |
| Other-league rates get resolved and reported (blind) | false | reject | They are published by `outputRates` too, so a zero there would also break the write; the record names the league. |
| E3 branches unreachable from the loader (blind) | false | reject | Owner asked for negative/NaN handled; recorded in Implementation Notes. |
| Plan's chunk test not done (blind) | false | reject | `dryRun` runs `composeChunk` and `runChunk`; the records assert `sync-report` output. |
| No test pins 0bffb79 data (intent-alignment) | false | reject | Replayed manually, recorded in Implementation Notes; live `data/` is the data test's input by design. |
| Plan unfinished, tree dirty (blind) | false | reject | Review ran mid-flow; this log and the notes complete it. |
| must-discharge, deferred-ledger audits | — | — | Zero findings. |

## Design Notes

The guard sits in `sync`, not the refresher, because the zero is made by `outputRate` and only `sync` writes the report. The last good rate comes from the previous `dataset.json`, since `sync` cannot see the earlier committed `currencies.json`; it is already 4dp and positive by schema. A kept rate keeps its old `asOf`, so AD-10's oldest-timestamp propagation ages listing prices converted with it; a Craft Cost is not aged (AD-20).

## Verification

**Commands:**
- `pnpm --filter @poe/sync exec vitest run src/pricing src/chunk` -- expected: pass
- `pnpm check` -- expected: pass
- Replay: copy `git show 0bffb79:data/{currencies,dataset}.json` into `data/`, run `pnpm test:data` -- expected: pass (red on master); then `git checkout data/`.

**Agent browser checks:**
- Load the page with a `sync-report.json` that holds a `currency-rate-fallback` record (version 1.4.0): the page renders the list and the sync report panel with no load error.
