---
title: 'Run the rare-jewels profile through the sync commands'
type: feature
ticket: '2'
created: '2026-12-31'
status: in-review
baseline_revision: 'bf82cf129b39eaedb8eef9d67b2a75117a754e8b'
route: full
route_source: auto
risk: high
review: thorough
review_source: auto
lenses_ran: []
review_loop_iteration: 0
followup_review_recommended: false
context:
  - docs/initiative-rare-jewels/tickets/epic-exact3-trade-sync/tickets/story-run-the-rare-jewels-profile-through-the-sync-commands.md
  - packages/sync/src/chunk/sync-profile.ts
  - packages/sync/src/compose-chunk.ts
  - packages/sync/src/dry-run.ts
  - packages/sync/src/chunk/run-chunk/run-start.ts
  - packages/sync/src/chunk/catalogue-check.ts
  - packages/sync/src/chunk/cross-file-gate.ts
  - packages/sync/src/sync/session-state.ts
  - packages/sync/src/pricing/fixture-port.ts
  - packages/sync/src/pricing/fixture-names.ts
  - packages/sync/src/fixtures-record.ts
  - packages/sync/src/rare-jewels/profile-selection.ts
  - packages/sync/src/rare-jewels/search-body.ts
  - packages/sync/src/rare-jewels/pricing-step.ts
  - packages/sync/src/rare-jewels/test-support.ts
  - packages/core/src/rare-jewels/legality.ts
warnings: [oversized]
deferred: []
---

<intent-contract>

## Intent

**Traces:** E03-REQ-04, E03-REQ-05, E03-REQ-06, E03-REQ-07, E03-REQ-08, E03-REQ-09, E03-REQ-12, OKR-1, INV-2, INV-3, INV-4, INV-7, INV-12, INV-13, INV-14, INV-15, INV-19

**Problem:** `POE_SYNC_PROFILE=rare-jewels` is a valid setting, but the sync commands refuse it, because no rare-jewels descriptor exists. The dry run cannot select a profile, and no test reads a published rare-jewels file.

**Approach:** Add and register the rare-jewels descriptor of `AD-46` with its two offline run-start checks. Let the dry run take the profile, and answer the captured triple from its two fixture files.

## Boundaries & Constraints

**Always:** INV-2, INV-3, INV-4, INV-7, INV-12, INV-13, INV-14, INV-15, INV-19. With the profile unset, blank or `crafting-bases`, each command keeps every output line, exit code, request and data-file byte. The one exception is one new stderr line of `sync:dry`. A rare-jewels run writes only under `data/rare-jewels/`, `data/sync.lock` and the ignored auth-status file. The run-start order is catalogue, legality, league. Follow PA-2 and PA-8 as open defaults.

**Never:** Edit `chunk/run-chunk.ts`, `chunk/run-chunk/`, `chunk/catalogue-check.ts`, `trade/`, `sync/session-state.ts`, `packages/contracts/`, `packages/core/`, `packages/web/`, `data/`, `fixtures/*.json`, `ops/pi/`, `test/pi-tick*`, `.github/`, `.env*` or `docs/stories/sprint-status.yaml`. Never read or print `.env`. Never start `sync.ts`, `sync-batch.ts` or `fixtures-record.ts` outside a test that isolates it. If the descriptor cannot express a check, report a gap of story 1.3. Work of the host (stories 1.4 and 3.3) and of the page (5.1) is out of scope. No exact count of live data in a `*.data.test.ts`.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E03-REQ-04, INV-4, INV-19 | Active entries only | Synthetic list, active and pruned | Requests only for active entries | No error expected |
| E03-REQ-04, INV-3 | Complete pass | Same list | Each active key searched once; dataset, report and progress only under `data/rare-jewels/` | No error expected |
| E03-REQ-04, INV-14 | Lock held | Fresh `data/sync.lock` of the other profile | `busy`, no request | No error expected |
| E03-REQ-05 | Missing entry stat | Three entries, one stat not in the catalogue | One `unresolvable` with one record for each missing stat, two priced | Run continues |
| E03-REQ-05 | Stat returns | A published `unresolvable` entry whose stats all exist again | The entry is priced in this run | No error expected |
| E03-REQ-05 | Several faults | No count stat, an illegal triple and a wrong league; then without the first; then without the first two | Count stat refusal; legality refusal; league mismatch | Refusal in that order. An unreadable Weights File does not hide a missing count stat |
| E03-REQ-05 | Unvalidated | `partial` pool without the stat; no Weights File | One log line with the count and `partial-pool` or `weights-absent`; entry priced; no new report field or record | No error expected |
| E03-REQ-08, INV-2 | Illegal triple | A shared mod group | One `cross-file-gate-failure` record with the check name; no request; no dataset or progress write | `CrossFileGateError` |
| E03-REQ-08 | No count stat | Catalogue without it | A `run-failure` record whose message names the stat; no request; no dataset or progress write | A new typed error |
| E03-REQ-08 | Session after each refusal | `pnpm sync` session on fakes with the real registry | `isRefusal` true; wait for an input change with no `until`, no request; an edit of the input ends the wait and the run prices | Refusal |
| E03-REQ-06, INV-13 | End states | complete, league mismatch, `400`, `429`, a throw, deferred, each refusal | The bytes of the four root files are equal before and after; no write call names one of them | Per state |
| INV-7 | Switch after a `429` | A rare-jewels run gets a `429`, then a crafting-bases run on the same files | The second run is `deferred`, no request | No error expected |
| INV-12 | Prices of another league | Rare dataset of an old league | As AD-19: a carried entry keeps its own league, the top level names the active league, a new price has the active league | No error expected |
| E03-REQ-09 | Dry run, rare | Synthetic list with the captured triple and one other, the real fixture files, league pinned to the capture | Captured triple `priced`, the other in `unrecorded` | No error expected |
| E03-REQ-09 | Dry run, other league | Same, with another league configured | Captured triple in `unrecorded`, never a price of the wrong league | No error expected |
| E03-REQ-09, INV-15 | Dry run, no profile | Process environment without the variable | Same stdout as before; stderr is exactly the profile line | No error expected |
| E03-REQ-09 | Dry run, unknown value | `x` | Exit `1`, allowed values named, value not echoed, empty stdout | Refusal |
| E03-REQ-07 | Cleanup | Temporary directory: stale digest files, one written digest file, the two exact-three files | Only the stale digest files disappear | No error expected |
| E03-REQ-12 | Published files | None; a valid sample; an invalid sample of each kind | Pass; pass; fail and name the file | Test failure |

</intent-contract>

## Code Map

Paths are in `packages/sync/src/` unless they start with `packages/` or `docs/`.

- `chunk/sync-profile.ts` -- read only. `SyncProfile<Entry>` is the shape to fill. `checkCraftingBases` is the model. `refusals` lists each class that `gate` throws.
- `chunk/run-chunk/run-start.ts` -- read only. It stores the check in state, then calls `gate()`. A rejection of `checkRunStart` itself drops the records.
- `chunk/catalogue-check.ts` -- read only. Reuse `markUnresolvable`. Copy the behaviour of `marked`, `excludedKeys` and the recovery in `orderDataset`.
- `chunk/cross-file-gate.ts` -- reuse `CrossFileGateError`. `chunk/run-chunk/failure-records.ts` turns it into one record for each failure.
- `catalogue/weights-ids.ts` -- reuse `readWeightsIds(fs)`: `present` with `file`, or `absent`; it throws on an unreadable file.
- `packages/core/src/rare-jewels/legality.ts` -- `rareJewelLegality({archetypes, entries}, weights)` gives `violations` and `unvalidated`. It reads active entries only.
- `rare-jewels/profile-selection.ts` -- `SYNC_PROFILE_PATHS['rare-jewels']` is the only source of the paths. `parseSyncProfileName(environment)` parses the setting and never echoes the value.
- `compose-chunk.ts` -- `SYNC_PROFILES` registry, `bindProfile`, `selectRunnableProfile`. `sync.ts` and `sync-batch.ts` read this registry, so they need no edit.
- `dry-run.ts` -- fixed root paths, `composeChunk` without a descriptor, `hasRecordedSearch`, `readRepositorySnapshot(dataDirectory?)`, `main`.
- `pricing/fixture-port.ts` -- `readPricingFixtures(directory)` returns digest name → body. `createFixtureHttpPort` serves by digest name; it needs no edit.
- `pricing/fixture-names.ts` -- `pricingFixtureName(request)`; `pricing/price-entry.ts` exports `FETCH_LIMIT`; `pricing/price-entry-leg.ts` exports `parseSearchAnswer`; `trade/endpoints.ts` has both URL builders.
- `fixtures-record.ts` -- private `removeStalePricingFixtures(writtenPaths)` on the fixed `FIXTURES_DIR`. The module runs nothing on import.
- `rare-jewels/test-support.ts`, `sync-batch/test-support.ts`, `sync/test-support.ts`, `test-support/shell-data-inputs.ts` -- fakes for `syncCommand` and `syncSessionCommand`. `rareProfile()` is a stand-in: new end-state and refusal tests must use the real `SYNC_PROFILES` instead.
- `rare-jewels/profile-selection.test.ts` -- two cases expect the refusal of the unregistered profile with the real registry. They change.
- `dry-run.data.test.ts` -- expects empty stderr and inherits the environment. Both change.
- `dry-run/repository-snapshot.test.ts` -- the pattern for a dry run over the frozen data with the league of the captures.

## Tasks & Acceptance

**Execution:**
- [x] `rare-jewels/search-body.ts` -- export the id of the exact-count stat, and use it in the body -- the check and the body cannot drift
- [x] `rare-jewels/run-start.ts` -- new: the work item type, the catalogue check, the legality check, the log line, the typed error -- AD-46 checks 1 and 2
- [x] `rare-jewels/profile.ts` -- new: `RARE_JEWELS_PROFILE`, the parser and the order -- the descriptor
- [x] `compose-chunk.ts` -- register `bindProfile(RARE_JEWELS_PROFILE)` as `rare-jewels` -- both live commands
- [x] `rare-jewels/*.test.ts` -- one file for the checks, one for the run and its end states, one for the session after a refusal -- matrix rows; the 300-line lint limit
- [x] `rare-jewels/profile-selection.test.ts`, `rare-jewels/test-support.ts` -- the unregistered case uses a registry without the name; the registered case expects both names -- the interim refusal is gone
- [x] `rare-jewels/captured-fixtures.ts`, `pricing/fixture-port.ts` and test -- serve the two capture files under the digest names of their real requests -- E03-REQ-09
- [x] `dry-run.ts`, its tests and `dry-run.data.test.ts` -- take the profile; read it from the process environment; print it on stderr -- E03-REQ-09
- [x] `fixtures-record.ts` and a test -- export `removeStalePricingFixtures(directory, writtenPaths)` with a required directory -- E03-REQ-07
- [x] `rare-jewels/published.data.test.ts` -- new: parse each published file that exists -- E03-REQ-12
- [x] `rare-jewels/tracked.data.test.ts` -- the legality message names the procedure "A new Weights File" in AGENT-WORKFLOW.md -- finding of the epic 2 retrospective. Never write the name of the curation tool under `packages/`: a fence refuses it
- [x] `index.ts` -- export the descriptor and the new error
- [x] `docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/AGENT-WORKFLOW.md`, `fixtures/README.md` -- one short addition each: `POE_SYNC_PROFILE=rare-jewels pnpm sync:dry`, the stderr line, and the two capture files that it reads

**Acceptance Criteria:**
- E03-REQ-04: WHEN `POE_SYNC_PROFILE` is `rare-jewels`, `sync` and `sync:batch` shall run the rare-jewels descriptor.
- E03-REQ-09: The `sync:dry` script of `package.json` shall load no environment file.
- E03-REQ-09: `POE_SYNC_PROFILE=rare-jewels pnpm sync:dry` shall exit `0` over the live `data/` and print one JSON document on stdout.
- INV-15: `pnpm sync:dry` with no profile shall print the same stdout bytes as the baseline.

## Implementation Notes

- The coordinator of this run asked for `packages/sync/src/chunk/sync-profile.ts` in the context list of the story. The story file and its `tickets.toml` entry got that one line. It overrides the rule that a build never writes to a ticket file.
- No acceptance edit in `sprint-status.yaml`: its `3-2-` key belongs to an older crafting-base story.

### Choices of the build

The build kept the intent. It made these choices where the plan was open:

- The published files of E03-REQ-12 are the dataset, the report and the progress. `tracked.data.test.ts` parses the list.
- The count in the log line leaves out an entry that the catalogue check marks `unresolvable`, because the line says that the triples are priced.
- When `fixtures/` has one of the two capture files and not the other, the read fails and names the absent file. This also stops the dry run of the crafting bases.
- The tests of the captures are in `rare-jewels/captured-fixtures.test.ts`, not in `pricing/fixture-port.test.ts`.

### Review during the build

One independent review of the write paths and the refusals ran during the build. It found no defect above low severity.

- **Fixed (tests):** the exit code of each end state, the record kind of each refusal, a missing entry stat beside a refusal, a stale lock, the error text and the root files in the session test.
- **Kept:** a run that breaks a stale lock also writes and deletes `data/sync.break.lock`. This is the shared, ignored lock of both profiles.
- **Kept:** an empty list with no count stat in the catalogue is refused, as AD-46 says.
- **Kept:** an invalid Weights File gives one `run-failure` record and drops the `unresolvable` records of that run, as for crafting bases.
- **Kept:** the half-captured `fixtures/` case of the Plan Change Log.

## Plan Change Log

## Review Triage Log

## Design Notes

- **Work item.** `RareJewelWorkItem` is a `RareJewelTrackedEntry` plus `readonly archetypes` of its file, one shared array. `parseTracked` parses with `parseEnvelope(RareJewelTrackedFileSchema, data, RARE_JEWELS_TRACKED_SCHEMA_VERSION)` and attaches it. An empty list has nothing to check.
- **Order of the refusals.** `checkRunStart` first computes the catalogue result. When the count stat is missing, it returns at once with that result and a `gate` that throws, before it reads the Weights File. Otherwise it reads the Weights File, runs the legality check, logs the unvalidated count, and returns a `gate` that throws `CrossFileGateError` on a violation. Legality covers all active entries, also those marked `unresolvable`.
- **Mapping of a violation** to `CrossFileFailure`: `categoryId: 'jewel'`, `className: jewelType`.
- **Log line**, one for each reason with at least one entry, for example `sync: 48 active triples are unvalidated (partial-pool); they are priced`. With no such entry there is no line. The key list is not logged: `pnpm rare-jewels:check` prints it.
- **Refusals:** `CrossFileGateError` and the new error. `UnknownClassBaseTypeError` cannot occur in this profile.
- **Order of entries:** `compareCanonicalKeys` on the canonical key, as for crafting bases.
- **Captured fixtures.** `readPricingFixtures` also reads the two files and stores them under digest names: the search under `POST tradeSearchUrl(<league of the capture>)` with the body of the captured triple, and the fetch under `tradeFetchUrl(first ten ids, id)` of that search answer. A changed body builder or another league then gives `unrecorded`, never a stale price. The league of the capture is a constant in `captured-fixtures.ts`; a test pins it to `RECORDED_LEAGUE`. When the directory has no capture, nothing is added.
- **Dry run.** `DryRunOptions` gets an optional `profile: SyncProfileName`, default `crafting-bases`. A generic inner function takes the descriptor and the function that names the search fixture of an entry. `readRepositorySnapshot` reads the four paths of the selected profile. The stderr line is `pnpm sync:dry: profile <name>`, printed for each profile before the run.
- A comment states only a non-obvious why, in at most three lines (AGENTS.md). Write prose in short, simple sentences.
- **Guards to break once** (review rule 4): each class in `refusals`; the count-stat check; the legality throw; the check order; the count-stat check before the Weights File read; the exclusion of a marked entry; the pattern of the stale-fixture cleanup; the published-files test; the league in the capture name; the registration paths.

The plan needs no agent browser list. No file of `packages/web/`, `packages/core/`, `packages/contracts/` or `data/` changes, so the page cannot change.

## Verification

**Commands** (Git Bash, from the repository root):
- `pnpm exec vitest run --project sync` -- expected: all pass
- `POE_SYNC_PROFILE=rare-jewels pnpm sync:dry` -- expected: exit 0, the captured `Sapphire` triple `priced`, the profile on stderr
- `env -u POE_SYNC_PROFILE node packages/sync/src/dry-run.ts > "$TEMP/rj32/after.txt"; cmp "$TEMP/rj32/before.txt" "$TEMP/rj32/after.txt"` -- expected: exit 0 (`before.txt` is the output of the baseline)
- `pnpm test:data` -- expected: all pass
- `pnpm check` -- expected: exit 0
