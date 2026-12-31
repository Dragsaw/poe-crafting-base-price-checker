---
id: 2
type: story
title: "Run the rare-jewels profile through the sync commands"
parent: epic-exact3-trade-sync
covers: [E03-REQ-04, E03-REQ-05, E03-REQ-06, E03-REQ-07, E03-REQ-08, E03-REQ-09, E03-REQ-12]
okrs: [OKR-1]
invariants: [INV-2, INV-3, INV-4, INV-7, INV-12, INV-13, INV-14, INV-15, INV-19]
context:
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md
  - docs/domain/game-mechanics.md
  - packages/sync/src/compose-chunk.ts
  - packages/sync/src/dry-run.ts
  - packages/sync/src/chunk/run-chunk/run-start.ts
  - packages/sync/src/chunk/sync-profile.ts
  - packages/sync/src/chunk/catalogue-check.ts
  - packages/sync/src/chunk/cross-file-gate.ts
  - packages/sync/src/sync/session-state.ts
  - packages/sync/src/pricing/fixture-port.ts
  - packages/sync/src/pricing/fixture-names.ts
  - packages/sync/src/fixtures-record.ts
  - data/catalogue/stats.json
after: [1, "1.2", "2.3"]
refined: true
hitl: false
risk: high
---

# Run the rare-jewels profile through the sync commands

## Description

The runner is general (story 1.3), the setting exists (story 1.2), the step prices a triple (story 3.1), and the list is committed (story 2.3). This story adds the rare-jewels descriptor that joins them.

**Checks before the first request.** The run checks the catalogue, the legality of the list, and the league, in that order (`AD-46`). A list problem stops the session until a file changes.

**Safety.** The run writes only to `data/rare-jewels/`. Tests prove that for each way in which a run can end.

**Dry run.** `pnpm sync:dry` under this profile prices the captured triple offline, so that CI shows the complete path.

## Requirements

- **E03-REQ-04 (OKR-1) — Descriptor:** The sync commands shall run the rare-jewels descriptor WHEN `POE_SYNC_PROFILE` is `rare-jewels`.
- **E03-REQ-04 — Active entries only:** The run shall search only for entries with the status `active`.
- **E03-REQ-04 — Own files:** The run shall write its dataset, report and progress only under `data/rare-jewels/`.
- **E03-REQ-05 — Check order:** The run shall do the catalogue check, the legality check and the league check in this order.
- **E03-REQ-05 — Missing entry stat:** IF the catalogue lacks a stat of an entry, THEN the run shall mark that entry `unresolvable` and continue.
- **E03-REQ-05 — Partial pool:** IF a stat is missing from a `partial` pool, THEN the run shall log the entry as unvalidated and price it.
- **E03-REQ-08 — Missing count stat:** IF the catalogue lacks the exact-count stat of `AD-48`, THEN the run shall refuse and name the stat.
- **E03-REQ-08 — Illegal triple:** IF the legality check finds a violation, THEN the run shall refuse and report the name of the check.
- **E03-REQ-08 — Wait for a change:** WHEN one of these refusals occurs, the session shall wait for an input change without a request.
- **E03-REQ-06 — Root files unchanged:** The rare-jewels run shall leave each root data file unchanged in every end state.
- **E03-REQ-09 — Offline price:** `pnpm sync:dry` under `rare-jewels` shall price the captured triple from its two fixture files.
- **E03-REQ-09 — Other requests:** The dry run shall leave every other request `unrecorded`.
- **E03-REQ-09 — Environment only:** `pnpm sync:dry` shall read the profile from the process environment, not from `.env`, and print it on stderr.
- **E03-REQ-07 — Fixtures stay:** The stale-fixture cleanup shall not delete the two exact-three fixture files.
- **E03-REQ-12 — Published files:** The data test shall parse each published rare-jewels file that exists, and pass when none exists.

## Invariants & Boundaries

- Binding invariants:
  - `INV-2` (Legal triples only)
  - `INV-3` (One price per triple)
  - `INV-4` (Curated workload only)
  - `INV-7` (Trade limits hold across a switch)
  - `INV-12` (Active league only)
  - `INV-13` (Frozen crafting-base snapshot)
  - `INV-14` (One sync at a time)
  - `INV-15` (Crafting Bases and Advisor untouched)
  - `INV-19` (Pruned is out)
- Touched files in `packages/sync/src/`:
  - `rare-jewels/`: the descriptor, its run-start checks and tests, and one data test for the published files.
  - `compose-chunk.ts`: the registered descriptor replaces the interim refusal of story 1.2. `sync.ts` and `sync-batch.ts` read this registry and need no edit. The test of that refusal changes too.
  - `dry-run.ts` and its tests. The names of the two captures are in `rare-jewels/`, so `pricing/fixture-port.ts` and `pricing/fixture-names.ts` need no edit.
  - `fixtures-record.ts` and its test: `removeStalePricingFixtures` becomes an export with a directory parameter.
  - `index.ts`: exports.
- Must not change: `chunk/run-chunk.ts` and its helpers. If the descriptor cannot express a check, report it as a gap of story 1.3.
- Must not change: `data/`, `fixtures/*.json`, the pacer.
- Secret rule: the dry run loads no `.env` file.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E03-REQ-04, INV-4, INV-19 | A small list with active and pruned entries | Requests only for the active entries | Vitest, `sync` project |
| E03-REQ-04, INV-3 | One complete pass over that list | Each active key is searched once | Vitest, `sync` project |
| E03-REQ-04, INV-14 | A run while the other profile holds the lock | Outcome `busy`, no request | Vitest, `sync` project |
| E03-REQ-05 | A frozen list of three entries, one with a stat that the catalogue lacks | One `unresolvable`, two priced | Vitest, `sync` project |
| E03-REQ-05 | A list with several faults: no count stat, an illegal triple and a wrong league | The first fault in the stated order decides the refusal | Vitest, `sync` project |
| E03-REQ-05 | A Weights File with a `partial` pool, and none | One log line with the count and the reason, `partial-pool` or `weights-absent`. Both runs price the entry. The report gets no new field | Vitest, `sync` project |
| E03-REQ-08, INV-2 | An illegal triple | Refusal, a report record with the check name, no request | Vitest, `sync` project |
| E03-REQ-08 | Each of the two refusals | `isRefusal` is true, and the session waits for an input change | Vitest, `sync` project |
| E03-REQ-06, INV-13 | End states: complete, league mismatch, `400`, `429`, a throw, a deferred run, a refusal | The bytes of the four root files are equal before and after | Vitest, `sync` project |
| INV-7 | A `429` under this profile, then a run of the other profile | The second run waits | Vitest, `sync` project |
| INV-12 | A dataset with prices of another league | The run applies price checker AD-19, as for crafting bases | Vitest, `sync` project |
| E03-REQ-09 | The dry run under `rare-jewels` | The captured `Sapphire` triple is `priced`. Stderr names the profile. Stdout stays one JSON document | Vitest, and `POE_SYNC_PROFILE=rare-jewels pnpm sync:dry` |
| E03-REQ-09, INV-15 | The dry run with no profile | The present stdout | Vitest, and `pnpm sync:dry` |
| E03-REQ-07 | A temporary directory with stale digest files and the two exact-three files | Only the stale digest files disappear | Vitest, `sync` project |
| E03-REQ-12 | No published file, then a valid and an invalid sample | Pass, pass, fail | Vitest, `data` project |

Verify: `pnpm exec vitest run --project sync`, `POE_SYNC_PROFILE=rare-jewels pnpm sync:dry`, `pnpm test:data`, then `pnpm check`.

## References

- parent — docs/initiative-rare-jewels/tickets/epic-exact3-trade-sync/epic-exact3-trade-sync.md, Requirements
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md, AD-44, AD-46, AD-47, AD-48
- architecture — docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md, AD-3, AD-9, AD-13, AD-17, AD-19
- domain — docs/domain/game-mechanics.md, GM-39, GM-68, GM-69, GM-70
- prd — docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md, INV-13, R-23

## Notes

- Decision: 2026-12-31, the frozen list in the tests is synthetic. A later curation must not break a test of the run-start order.
- Assumption: PA-2. The 48 triples of GM-70 are priced like every other active triple, and the log counts them as unvalidated.
- Risk check: high risk, because this story joins the live path. The builder adds one independent code review of the write paths and the refusals.
- No browser check applies. The change is in `packages/sync` only, and the page reads no rare-jewels file before story 5.1.
- Decision: 2026-12-31, the run-start context of story 1.3 stays as it is. It holds the entries, not the tracked file, and `rareJewelLegality` also needs the archetypes. `parseTracked` of the descriptor puts them on each entry. The parameter of `rareJewelLegality` is mutable, so copy the readonly arrays.
- For an illegal triple, throw `CrossFileGateError` from `gate`. The report then gets one record for each failed check. A violation has no `categoryId` and no `className`, which the error needs: map them to `jewel` and the `jewelType` of the violation.
- List each error class that `gate` throws in `refusals` of the descriptor, `CrossFileGateError` included. Without it the report is correct, but `isRefusal` is false and the session retries on backoff, which `AD-46` forbids. `sync/session-state.ts` needs no edit.
