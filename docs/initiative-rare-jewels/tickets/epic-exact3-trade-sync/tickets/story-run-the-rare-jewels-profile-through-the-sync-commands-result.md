---
title: 'Run the rare-jewels profile through the sync commands'
type: feature
ticket: '2'
created: '2026-12-31'
status: built
baseline_revision: 'bf82cf129b39eaedb8eef9d67b2a75117a754e8b'
route: full
route_source: auto
risk: high
review: thorough
review_source: auto
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment, deferred-ledger-audit, ocr-delegate, write-paths-and-refusals]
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
deferred:
  - Keep the pause of a 429 when the dataset write fails
  - Share the marking and recovery rules of the catalogue check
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
- [x] `rare-jewels/captured-fixtures.ts` and test -- serve the two capture files under the digest names of their real requests -- E03-REQ-09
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
- Only the rare-jewels dry run reads the two captures. When one is absent, that run fails and names the file. `pricing/fixture-port.ts` and `pricing/fixture-names.ts` need no edit. The file list of the story is corrected.
- `sync.ts` and `sync-batch.ts` need no edit: both read the registry.
- The tests of the captures are in `rare-jewels/captured-fixtures.test.ts`, not in `pricing/fixture-port.test.ts`.

### Review during the build

One independent review of the write paths and the refusals ran during the build. It found no defect above low severity.

- **Fixed (tests):** the exit code of each end state, the record kind of each refusal, a missing entry stat beside a refusal, a stale lock, the error text and the root files in the session test.
- **Kept:** a run that breaks a stale lock also writes and deletes `data/sync.break.lock`. This is the shared, ignored lock of both profiles.
- **Kept:** an empty list with no count stat in the catalogue is refused, as AD-46 says.
- **Kept:** an invalid Weights File gives one `run-failure` record and drops the `unresolvable` records of that run, as for crafting bases.

### Guards broken once (review rule 4)

Each guard was disabled alone, after the review fixes, and restored. At least one test failed each time.

| Guard | Failing tests |
| --- | --- |
| `CrossFileGateError` in `refusals` | `session-after-refusal`: 1 |
| `MissingCountStatError` in `refusals` | `session-after-refusal`: 1 |
| Count-stat check | `run-start`: 3 |
| Legality throw | `run-start`: 1 |
| Count stat before the Weights File read | `run-start`: 1 |
| Exclusion of a marked entry | `profile-run`: 1 |
| No check of a pruned entry | `run-start`: 1 |
| Recovery of an entry | `profile-run`: 1 |
| Tie-break order | `profile-run`: 1 |
| Paths of the descriptor | `profile-run`: 25 |
| Pattern of the stale-fixture cleanup | `stale-fixtures`: 1 |
| League constant of the capture | `captured-fixtures`: 1 |
| League in the name of the capture | `captured-fixtures`: 1 |
| Profile passed to the dry run | `dry-run.data`: 1 |
| Dataset path of the dry run | `dry-run/rare-jewels`: 1 |
| Captures only in the rare-jewels snapshot | `dry-run/rare-jewels`: 1 |
| Published files: schema | `published.data`: 6 |
| Published files: keys of the other profile | `published.data`: 1 |
| Unknown profile of `sync:dry` | `dry-run/script`: 1 |
| A capture that is no search answer | `captured-fixtures`: 1 |
| End of a run at the league check: own paths | `profile-run`: 3 |
| End of a run at the league check: `notBefore` | `profile-run`: 1 |
| Lock read again before the write | `profile-run`: 1 |
| A wait with an end time ignores the other progress file | `backoff-beside-other-session`: 2 |
| A wait without an end time does not ignore it | `broken-other-progress`: 1 |
| Recorded search name | `captured-fixtures`: 1, `dry-run/rare-jewels`: 2, `search-body`: 3 |
| Published files: `entryKey` of a report record | `published.data`: 1 |
| Unvalidated count once for each process | `run-start`: 1 |
| Stopped deploy in the message of the count stat | `run-start`: 1 |

Two valid new captures failed no test: one with each amount raised by 1, and one that also names another league, with its two constants.

This change adds no file that a person maintains. A valid edit of the live list, the captured triple set to `pruned`, failed no data test.

## Plan Change Log

## Review Triage Log

### 2026-12-31 — Review pass
- verdicts: 39 findings — high 0, medium 11, low 25, false 3, maybe-false 0
- findings:
  - `[medium]` `[patch]` blind: a league switch breaks the capture tests, and the easy fix relabels old prices — the tests now use `CAPTURED_LEAGUE`, and a test compares league, base type and stats of each fetched listing with the constants. `fixtures/README.md` states the procedure.
  - `[medium]` `[patch]` blind: a fault in a capture stops the crafting-bases dry run — only the rare-jewels snapshot reads the captures. `pricing/fixture-port.ts` has no change any more.
  - `[medium]` `[patch]` blind: nothing checks that the capture matches `CAPTURED_TRIPLE` — same test as the first row.
  - `[low]` `[patch]` blind: the dry-run test does not check the price — it now expects 0.572 divine, the mean of 5 and 8 chaos at the frozen rate.
  - `[low]` `[reject]` blind: the live-data test does not assert the price — that test gates the page deploy. A league switch or a curation that prunes the triple would stop the deploy. It now checks the keys of the list instead.
  - `[low]` `[patch]` blind: AGENT-WORKFLOW.md omits the league condition — added.
  - `[low]` `[patch]` blind: the "a throw" case accepts any error — it now expects the text of the unexpected body.
  - `[low]` `[reject]` blind: `isRefusal` runs on hand-built errors — the same test shows the behaviour with the real errors: a wait with no `until`.
  - `[low]` `[patch]` blind: the session test omits the root tracked list — all four root files are compared.
  - `[medium]` `[patch]` blind: the published-files test accepts a file of the other profile — it now refuses a key that is not a rare-jewel key.
  - `[low]` `[reject]` blind: `run-start.ts` repeats the recovery of `catalogue-check.ts` — the story does not list that file, and it belongs to the live crafting-base path. The load refuses a repeated key, so the difference cannot show.
  - `[low]` `[patch]` blind: a wrong section reference in this file — corrected.
  - `[low]` `[patch]` blind: the review during the build has no trail — `lenses_ran` and this log now hold the reviews of record.
  - `[low]` `[patch]` blind: the comment on `SYNC_PROFILES` is out of date — moved to `ProfileRegistry`.
  - `[low]` `[patch]` blind: test helpers are misplaced or repeated — `recordingChanges` moved to `test-support.ts`. `runScript` was a duplicate before this change and stays.
  - `[low]` `[patch]` blind: the comment on `ROOT_SEEDS` does not match — corrected.
  - `[low]` `[patch]` blind: "1 active triples are" — the line now reads `sync: unvalidated active triples: 1 (partial-pool)`.
  - `[low]` `[patch]` edge-case: the log says "are priced" before a refusal — same line. It makes no claim about the price now, so the count again holds each unvalidated active triple.
  - `[low]` `[reject]` edge-case: a session repeats the line for each entry — the ticket asks for one line in a run, and each chunk is one run. A memory across chunks needs state that the descriptor does not have.
  - `[low]` `[reject]` edge-case: the dry run does not print a pause of the other profile — AGENT-WORKFLOW.md says that the dry run ignores the pause and prints that of its own file. A change would alter the crafting-bases stdout.
  - `[medium]` `[patch]` edge-case: a fetch capture of another search is served — same test as the first row.
  - `[medium]` `[patch]` edge-case: a capture fault stops the default dry run — same fix as the second row.
  - `[medium]` `[patch]` verification-gap: the tie-break is tested on a sorted list — the tracked file of that test is no longer in key order.
  - `[medium]` `[patch]` verification-gap: no rare-jewels dry run starts from a dataset — two tests added: the carried price with the clock, and the four paths of the snapshot.
  - `[medium]` `[patch]` verification-gap: the script test accepts the crafting-bases report — it now compares the keys with the tracked list.
  - `[low]` `[reject]` intent: the live command does not assert the price — see the fifth row.
  - `[false]` `[reject]` intent: no test starts `sync.ts` as a process — the story and AD-13 forbid it. The table asks for the `sync` project.
  - `[low]` `[patch]` intent: root files are checked for `sync:batch` only, and three files in the session — the session test compares four files.
  - `[false]` `[reject]` intent: the lock of the test names no profile — a lock never names one, so the state is the same.
  - `[low]` `[reject]` intent: the baseline comparison is manual — a stored copy of 4.7 MB of live output would change with each sync tick.
  - `[low]` `[reject]` intent: "environment only" is a check of the script text — that text is the only place that can load a file.
  - `[low]` `[reject]` intent: the log gives a count and no keys — the table of the story asks for the count and the reason.
  - `[low]` `[reject]` intent: an unreadable Weights File drops the `unresolvable` records — the crafting bases do the same. The next good run writes them.
  - `[medium]` `[patch]` intent: a half capture stops the crafting-bases dry run — same fix as the second row.
  - `[false]` `[reject]` intent: the run also reads the leagues fixture — the price comes from the two captures, as the requirement says.
  - `[medium]` `[patch]` ocr: a league switch breaks the capture tests — same fix as the first row.
  - `[low]` `[patch]` write-paths: end states without a row — added `503` and `busy`. The session test covers a bounded run. The other states use the same write calls.
  - `[low]` `[patch]` write-paths: no refusal test starts from a published dataset — added for the three refusals.
  - `[low]` `[reject]` write-paths: the log line repeats in a session — same as the edge-case row.
- lens with zero findings: deferred-ledger-audit. `must-discharge-audit` did not run, because the plan is not under `docs/stories/`. `impeccable-design-review` did not run, because no web file changed.

### 2026-12-31 — Independent review of PR #309 (bmad-code-review, depth high)
- verdict: fix first. No defect in what a single live session writes, searches or publishes.
- findings:
  - `[medium]` `[patch]` F1: no test ends at the league check or loses the lock — four end states added, and the `notBefore` of a `429` on the league check.
  - `[medium]` `[patch]` F2: the dry run prices from the capture after the search body changes — the recorded name is a literal, and a test compares it with the present builder.
  - `[medium]` `[patch]` F3: the published-files check accepts a report of the crafting bases — it now reads the `entryKey` of each record.
  - `[medium]` `[patch]` F4: a correct new capture fails two tests — both calculate the expected price from the capture.
  - `[low]` `[patch]` F5: inexact records — corrected here and in AGENT-WORKFLOW.md.
  - `[medium]` `[patch]` D4: two sessions end each other's backoff — a wait with an end time ignores the progress file of the other profile (AD-46).
  - `[low]` `[patch]` D2: the message for a lost exact-count stat is not complete — it names the stopped deploy and the repair. The gate stays.
  - `[low]` `[patch]` the repeated log line — a process logs the count once, and again when it changes.
  - `[medium]` `[defer]` a failed dataset write loses the pause of a `429` — in the ledger, before story 3.3.
  - `[low]` `[defer]` `checkEntryStats` repeats rules of `checkCatalogue` — in the ledger.
  - `[false]` `[reject]` D3: a listing with no rate counts as 0 — an earlier decision of the owner (AD-20).
- The two log rows above about a repeated line are superseded by this pass.

## Design Notes

- **Work item.** `RareJewelWorkItem` is a `RareJewelTrackedEntry` plus `readonly archetypes` of its file, one shared array. `parseTracked` parses with `parseEnvelope(RareJewelTrackedFileSchema, data, RARE_JEWELS_TRACKED_SCHEMA_VERSION)` and attaches it. An empty list has nothing to check.
- **Order of the refusals.** `checkRunStart` first computes the catalogue result. When the count stat is missing, it returns at once with that result and a `gate` that throws, before it reads the Weights File. Otherwise it reads the Weights File, runs the legality check, logs the unvalidated count, and returns a `gate` that throws `CrossFileGateError` on a violation. Legality covers all active entries, also those marked `unresolvable`.
- **Mapping of a violation** to `CrossFileFailure`: `categoryId: 'jewel'`, `className: jewelType`.
- **Log line**, one for each reason with at least one entry, for example `sync: unvalidated active triples: 48 (partial-pool)`. With no such entry there is no line. The key list is not logged: `pnpm rare-jewels:check` prints it.
- **Refusals:** `CrossFileGateError` and the new error. `UnknownClassBaseTypeError` cannot occur in this profile.
- **Order of entries:** `compareCanonicalKeys` on the canonical key, as for crafting bases.
- **Captured fixtures.** The snapshot of the rare-jewels dry run adds the two files under digest names: the search under `POST tradeSearchUrl(<league of the capture>)` with the recorded name as a literal, and the fetch under `tradeFetchUrl(first ten ids, id)` of that search answer. A changed body builder or another league then gives `unrecorded`, never a stale price. The league and the recorded search name are constants in `captured-fixtures.ts`; a test compares it with the league of the fetched listings.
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

## Auto Run Result

Status: built

**Summary:** `POE_SYNC_PROFILE=rare-jewels` now runs through `sync`, `sync:batch` and `sync:dry`. The run checks the catalogue, the legality of the list and the league, in this order, and writes only its own files. The crafting bases keep their behaviour. The one addition is a stderr line of `sync:dry` that names the profile.

**Files changed** (in `packages/sync/src/`):
- `rare-jewels/profile.ts`, `rare-jewels/run-start.ts` -- new: the descriptor, its two offline checks and `MissingCountStatError`
- `compose-chunk.ts`, `index.ts` -- registration and exports
- `rare-jewels/search-body.ts` -- exports the id of the exact-count stat
- `dry-run.ts`, `rare-jewels/captured-fixtures.ts` -- the profile of the dry run, and the two captures under the names of their real requests
- `fixtures-record.ts` -- `removeStalePricingFixtures(directory, writtenPaths)` is an export
- `rare-jewels/published.data.test.ts` -- new: parses each published file that exists
- `rare-jewels/tracked.data.test.ts` -- the legality message names the procedure "A new Weights File"
- tests and test support for each row of the matrix
- `AGENT-WORKFLOW.md`, `fixtures/README.md` -- the dry run of the rare jewels, and the captures after a league switch

**Review:** seven lenses, 39 findings, none high. The rows marked `patch` are fixed: 11 medium rows, which are 6 different defects, and 14 low rows. Deferred from this pass: none. The Review Triage Log gives the reason for each rejected finding. The lens on the write paths and the refusals is the independent review that the story asks for. It found no defect in them.

**Follow-up review:** done, see the review pass on PR #309 in the Review Triage Log. No independent reviewer has read the fixes of that pass.

**Verification:** `pnpm check` 8 of 8. `sync` project: 111 files, 1175 tests. `pnpm test:data` passes. `pnpm sync:dry` stdout is equal byte for byte to the output of the baseline. `POE_SYNC_PROFILE=rare-jewels pnpm sync:dry` exits 0 and prices the captured triple. No live sync ran.

**Agent browser checks:** none apply. No file of `packages/web/`, `packages/core/`, `packages/contracts/` or `data/` changed.

**Residual risks:**
- `Ruby` and `Emerald` searches are not measured (A-9). Story 3.3 tests them.
- The rare-jewels case of `dry-run.data.test.ts` runs the real run-start checks over the live `data/`, and it gates the page deploy. A catalogue refresh that loses the exact-count stat stops the deploy of both modes until the catalogue or the search is corrected.
- A `429` whose dataset write fails loses its pause. The code is older than this story, and the ledger has it: do it before story 3.3.
