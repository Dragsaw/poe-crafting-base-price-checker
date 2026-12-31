---
id: 2
type: story
title: "Select the sync profile and keep trade pauses across a switch"
parent: epic-pacer-and-sync-profiles
covers: [E01-REQ-04, E01-REQ-05, E01-REQ-09, E01-REQ-10]
okrs: []
invariants: [INV-7, INV-13, INV-14, INV-15]
context:
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md
  - packages/sync/src/sync.ts
  - packages/sync/src/sync-batch.ts
  - packages/sync/src/compose-chunk.ts
  - packages/sync/src/chunk/run-chunk.ts
  - packages/sync/src/chunk/run-chunk/data-paths.ts
  - packages/sync/src/chunk/run-chunk/pause-deferral.ts
  - packages/sync/src/chunk/run-chunk/run-start.ts
  - packages/sync/src/chunk/run-chunk/penalty-memory.test.ts
  - packages/sync/src/sync/session-inputs.ts
  - packages/sync/src/sync/session-wait.ts
  - packages/sync/src/auth-status/auth-status.ts
  - packages/sync/src/auth-status/status-file.ts
  - packages/sync/src/trade/client/pacing-state.ts
after: [3]
refined: true
hitl: false
risk: high
---

# Select the sync profile and keep trade pauses across a switch

## Description

The sync host runs one workload at a time. This story adds the setting `POE_SYNC_PROFILE` that selects it (`AD-46`).

**Paths.** Each profile has its own list, prices, report and progress file. Both share `data/sync.lock`.

**Pauses.** A `429` pause and a cookie hold-off live in the progress file of one profile. After a switch, the other profile would not see them. Each run therefore reads both progress files and obeys the later time.

**Allowance.** The sync stores the search limits of its last response. `pnpm sync:auth-status` prints them, so that the operator can answer OQ-49.

The rare-jewels descriptor does not exist before story 3.2. Until then, a sync under that profile refuses at the start.

## Requirements

- **E01-REQ-04 — Profile values:** The profile parser shall accept `crafting-bases` and `rare-jewels`.
- **E01-REQ-04 — Default value:** IF `POE_SYNC_PROFILE` is unset or blank, THEN the profile parser shall return `crafting-bases`.
- **E01-REQ-04 — Unknown value:** IF `POE_SYNC_PROFILE` holds another value, THEN `sync`, `sync:batch` and `sync:auth-status` shall exit `1` and name the allowed values.
- **E01-REQ-04 — Refusal before the lock:** WHEN a sync command refuses a profile, the command shall take no lock and send no request.
- **E01-REQ-04 — Profile without a descriptor:** IF the selected profile has no descriptor, THEN `sync` and `sync:batch` shall exit `1` and name the profile.
- **E01-REQ-05 — Own files:** The profile path map shall give each profile the four data paths that `AD-44` and `AD-46` state.
- **E01-REQ-05 — One lock:** The profile path map shall give both profiles `data/sync.lock`.
- **E01-REQ-05 — Session inputs:** WHILE a session waits, the session shall watch the input files of the active profile and the progress file of the other profile.
- **E01-REQ-09 — Later pause wins:** WHEN a run starts, the run shall read both progress files and obey the later `notBefore`.
- **E01-REQ-09 — Later hold-off wins:** WHEN a run starts, the run shall obey the later `authHoldOffUntil` of both files.
- **E01-REQ-09 — Other file stays:** The run shall never write the progress file of the other profile.
- **E01-REQ-09 — No copy:** The run shall not copy a pause or hold-off of the other profile into its own progress file.
- **E01-REQ-09 — Absent file:** IF the progress file of the other profile is absent, THEN the run shall treat it as no pause.
- **E01-REQ-09 — Unreadable file:** IF the other progress file is invalid, THEN the run shall name the file and send no request.
- **E01-REQ-09 — Repaired file:** WHEN an invalid progress file of the other profile is repaired, a waiting session shall try again at its next poll.
- **E01-REQ-09 — Pause before fault:** WHILE one progress file holds a live pause and the other file is invalid, the run shall defer, exit `0` and name the invalid file in a log line.
- **E01-REQ-10 — Stored limits:** WHEN a chunk ends with a known search policy, the sync shall write its rule names and limits to `.sync-auth-status.json`.
- **E01-REQ-10 — One writer:** The settle recorder shall queue each write of the status file, so that two writes never overlap.
- **E01-REQ-10 — Outcome stays:** A write of the limits shall keep the recorded cookie outcome.
- **E01-REQ-10 — Limits stay:** A write of the cookie outcome shall keep the recorded limits.
- **E01-REQ-10 — Status command:** `pnpm sync:auth-status` shall print the active profile, the later hold-off and the stored search limits with their time.
- **E01-REQ-10 — Unreadable file in the status:** IF a progress file is unreadable, THEN `pnpm sync:auth-status` shall print its path instead of `none`.

## Invariants & Boundaries

- Binding invariants:
  - `INV-7` (Trade limits hold across a switch)
  - `INV-13` (Frozen crafting-base snapshot)
  - `INV-14` (One sync at a time)
  - `INV-15` (Crafting Bases and Advisor untouched)
- Touched files in `packages/sync/src/`:
  - new in `rare-jewels/`: `profile-selection.ts` and its test. It parses the setting and maps the paths of both profiles
  - `sync.ts`, `sync-batch.ts`, `compose-chunk.ts`, `index.ts`
  - `chunk/run-chunk.ts`, `chunk/run-chunk/pause-deferral.ts`, `chunk/run-chunk/run-start.ts`, and the descriptor module of story 1.3
  - `sync/session-inputs.ts`, `sync/session-wait.ts`
  - `auth-status/auth-status.ts`, `auth-status/status-file.ts`, and new `auth-status/search-limits.ts`
  - the tests beside these files, for new cases
- `trade/client.ts` changes only if the pacing ledger of a batch run cannot be read from `compose-chunk.ts`.
- Four expectations of `auth-status.test.ts` change on purpose. Two line lists get the profile line and the limits line. Two cases with an unreadable progress file now name the file.
- Two expectations of story 1.3 change on purpose, because a session now watches the other progress file: the input list in `chunk/sync-profile/crafting-bases.test.ts` and the signature in `chunk/sync-profile/session.test.ts`.
- Must not change: the format of `sync-progress.json`, any other expectation of an existing test, `dry-run.ts` (story 3.2), `ops/pi/` (story 1.4).
- Secret rule: no code path prints or logs a value of `.env` other than the profile name.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E01-REQ-04 | Unset, `""`, `" "`, `crafting-bases`, `rare-jewels`, `Rare-Jewels`, `x` | The default for the first three, each valid name for itself, a refusal for the last two | Vitest, `profile-selection.test.ts` |
| E01-REQ-04 | `x` on each of the three commands | Exit `1`, the allowed values in the message, no lock file, no request | Vitest, `sync` project |
| E01-REQ-04 | `rare-jewels` on `sync` and `sync:batch` with no registered descriptor | Exit `1`, the profile in the message, no lock file, no request | Vitest, `sync` project |
| E01-REQ-05, INV-13, INV-14 | The path maps of both profiles | Four different paths each, and one equal lock path | Vitest, `profile-selection.test.ts` |
| E01-REQ-05, INV-14 | A run under each profile while the other holds a fresh `data/sync.lock` | Outcome `busy`, no request | Vitest, `sync` project |
| E01-REQ-05 | A session of a test descriptor with the rare paths, and a change of each tracked file | Only a change of its own tracked file ends the wait | Vitest, `sync` project |
| E01-REQ-05, INV-13 | A complete `pnpm sync` session under a second descriptor, with root files present: priced entries, then a pause in its own progress file | The session prices only the entries of that descriptor, watches its tracked file and obeys its pause. Each root file keeps its bytes | Vitest, `sync` project |
| E01-REQ-09, INV-7 | A live `notBefore` only in the file of the other profile, once in each direction | Outcome `deferred`, zero requests, the other file keeps its bytes | Vitest, `cross-profile-pauses.test.ts` |
| E01-REQ-09, INV-7 | A live `authHoldOffUntil` only in the other file, once in each direction | The cookie settles held-off, and no probe is sent | Vitest, `cross-profile-pauses.test.ts` |
| E01-REQ-09 | A past `notBefore` and a live `authHoldOffUntil` only in the other file, then a complete run | The run's own progress file holds neither value | Vitest, `cross-profile-pauses.test.ts` |
| E01-REQ-09 | Both files hold a pause, with different times | The run waits for the later time | Vitest, `cross-profile-pauses.test.ts` |
| E01-REQ-09 | The other file is absent, past, or not JSON | A normal run, a normal run, an error that names the file with zero requests | Vitest, `cross-profile-pauses.test.ts` |
| E01-REQ-09 | The other file is not JSON, a session waits, then the file is repaired | No request before the repair. The session completes a chunk after its next poll | Vitest, `broken-other-progress.test.ts` |
| E01-REQ-09 | An invalid own file and a live pause in the other file, once in each direction | Outcome `deferred`, exit `0`, no request, no write, a log line that names the own file | Vitest, `cross-profile-pauses.test.ts` |
| E01-REQ-09 | A read of either progress file fails and the next read passes | The error names the file. The session tries again without an edit | Vitest, `broken-other-progress.test.ts` |
| E01-REQ-10 | A search response with limit headers, then a cookie outcome, then a second search. Then a limits write while an outcome write is still queued | The status file holds the outcome and the newest limits in both cases | Vitest, `sync` project |
| E01-REQ-10 | `sync:auth-status` under each profile, with and without stored limits | The profile, the hold-off, and the limits or `none recorded` | Vitest, `search-limits.test.ts` |
| E01-REQ-10 | `sync:auth-status` with an invalid progress file of either profile | The path of the file, not `none` | Vitest, `search-limits.test.ts` |
| INV-15 | `POE_SYNC_PROFILE` unset | Each existing sync test passes, apart from the six changed expectations | Vitest, `sync` project |

Verify: `pnpm exec vitest run --project sync`, then `POE_SYNC_PROFILE=rare-jewels node packages/sync/src/auth-status/auth-status.ts` (no `.env` load), then `pnpm check`.

## References

- parent — docs/initiative-rare-jewels/tickets/epic-pacer-and-sync-profiles/epic-pacer-and-sync-profiles.md, Requirements
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md, AD-44, AD-46, OQ-49
- architecture — docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md, AD-7, AD-8, AD-30
- prd — docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md, INV-7, INV-14, UJ-15

## Notes

- Decision: 2026-12-31, the publish tick and the runbook are story 1.4. They are shell and operations work with a Linux-only test, and the sync code has none of that.
- Assumption: until story 3.2 adds the descriptor, `rare-jewels` is a valid name that the two sync commands refuse. The tests use a test descriptor with the rare paths.
- Assumption: an invalid progress file of the other profile stops the run. A silent skip could break INV-7.
- `runChunk` settles a due hold-off through `settleHeldOffIfDue`. The later hold-off of both files must reach that call.
- Assumption: `sync:auth-status` gets an optional error output and returns `1` for an unknown profile. It always returns `0` at present.
- Assumption: the limits come from the pacing ledger entry of the search lane. A cookie downgrade empties that ledger, and the last written limits then stay with their time.
- Risk check: high risk, because an error here can cause a trade penalty. The builder adds one independent code review of the pause and hold-off paths.
- No browser check applies. The change is in `packages/sync` only.
- Story 1.3 left `sync.ts`, `sync-batch.ts` and the `auth-status` command on the default descriptor. In `sync.ts`, pass the active one to `composeChunk`, `inputSignature`, `pendingNotBefore`, `WaitPorts` and `ChunkContext`. A missed place compiles and silently uses the crafting bases.
- The failure to prevent is a missed `composeChunk`: the crafting bases then run under the `rare-jewels` setting and write the root files (INV-13).
- Decision: 2026-12-31, `SessionRuntime` holds one required profile. `sync.ts` builds `WaitPorts` and `ChunkContext` with types that require the profile, so the compiler finds an omission. The field stays optional on the two interfaces, because existing tests build both by hand and need no edit.
- Decision: 2026-12-31, each registered profile carries its own bound compose function. A lookup table of both descriptors does not type-check against `composeChunk`.
- Decision: 2026-12-31, the compiler cannot find an omission in the direct calls of `composeChunk`, `inputSignature` and `pendingNotBefore`. The session test under a second descriptor covers them.
- Decision: 2026-12-31, the new module is `rare-jewels/profile-selection.ts`, because `chunk/sync-profile.ts` holds the descriptor. It takes the crafting-base paths from `CRAFTING_BASES_PROFILE.paths` and does not repeat them.
- Working default of the coordinator, not an owner decision: 2026-12-31, a session watches the progress file of the other profile. It does not watch its own progress file, because each chunk writes that file and the league check would then be due each time. An invalid other file therefore counts as a refused input: the session waits for an edit with no time limit.
- Working default of the coordinator, not an owner decision: 2026-12-31, an invalid own file beside a live pause in the other file still gives exit `0`. The reason is AD-7: a run inside a trade penalty sends nothing, writes nothing and exits `0`. The first run after the pause throws the fault and writes the report.
