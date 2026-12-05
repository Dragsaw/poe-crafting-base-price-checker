---
title: 'Sync keeps or skips a currency rate that publishes as 0'
type: bugfix
ticket: ''
created: '2026-12-05'
status: in-progress
baseline_revision: '13224c90781bea41dadb380373a2a00d77395ed4'
route: full
route_source: auto
risk: medium
review: ''
review_source: ''
lenses_ran: []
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
- `packages/contracts/src/sync-run-report.ts` -- new `currency-rate-fallback` record (`currencyId`, `action: kept|skipped`, optional `fileRate`, `keptRate`, `keptAsOf`), add to union and `RECORD_SUBJECTS` (`currencyId`, `action`); bump `SYNC_REPORT_SCHEMA_VERSION` to 1.4.0 (+ the two version tests).
- Do not change: `price-entry.ts` (`currentRates` already filters by league; a missing rate is already `no-exchange-rate`), `web` (no generic record renderer; `problem-summary.ts` reads only `pinned-starvation`).

## Tasks & Acceptance

**Execution:**
- [ ] `packages/contracts/src/sync-run-report.ts` -- record schema, subjects, version 1.4.0 -- report says which rates were kept or skipped.
- [ ] `packages/sync/src/pricing/normalise.ts` -- `resolveRates` -- one place decides usable/kept/skipped.
- [ ] `packages/sync/src/chunk/run-chunk.ts`, `run-chunk/run-start.ts`, `compose-chunk.ts` -- plumbing.
- [ ] `packages/sync/src/pricing/normalise.test.ts` -- E1–E5 unit tests.
- [ ] sync chunk test -- a chunk whose `currencies.json` holds a sub-0.00005 rate publishes a valid dataset with the kept rate and writes a `kept` record; without a prior dataset it skips and records `skipped`.
- [ ] spine AD-20 note + revision 58, `.memlog.md` line.

**Acceptance Criteria:**
- WHEN a loaded rate publishes as a non-positive or non-finite number, the sync shall complete and write a schema-valid `dataset.json` and `sync-report.json`.
- WHEN `pnpm test:data` runs over 0bffb79's `data/`, the dry-run data test shall pass.

## Implementation Notes

## Plan Change Log

## Review Triage Log

## Design Notes

The guard sits in `sync`, not the refresher, because the zero is made by `outputRate` and only `sync` writes the report. The last good rate comes from the previous `dataset.json`, since `sync` cannot see the earlier committed `currencies.json`; it is already 4dp and positive by schema. A kept rate keeps its old `asOf`, so AD-10's oldest-timestamp propagation ages prices converted with it.

## Verification

**Commands:**
- `pnpm --filter @poe/sync exec vitest run src/pricing src/chunk` -- expected: pass
- `pnpm check` -- expected: pass
- Replay: copy `git show 0bffb79:data/{currencies,dataset}.json` into `data/`, run `pnpm test:data` -- expected: pass (red on master); then `git checkout data/`.

**Agent browser checks:**
- Load the page with a `sync-report.json` that holds a `currency-rate-fallback` record (version 1.4.0): the page renders the list and the sync report panel with no load error.
