---
title: 'Select the sync profile and keep trade pauses across a switch'
type: feature
ticket: '2'
created: '2026-12-31'
status: built
baseline_revision: 'e7d170163d283188f0989450e7a610486790f32d'
route: full
route_source: auto
risk: high
review: thorough
review_source: auto
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment, deferred-ledger-audit, must-discharge-audit, ocr-delegate, pause-and-hold-off]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - docs/initiative-rare-jewels/tickets/epic-pacer-and-sync-profiles/tickets/story-select-the-sync-profile-and-keep-trade-pauses-across-a-switch.md
  - packages/sync/src/sync.ts
  - packages/sync/src/sync-batch.ts
  - packages/sync/src/compose-chunk.ts
  - packages/sync/src/chunk/sync-profile.ts
  - packages/sync/src/chunk/run-chunk.ts
  - packages/sync/src/chunk/run-chunk/pause-deferral.ts
  - packages/sync/src/chunk/run-chunk/publish-artifacts.ts
  - packages/sync/src/chunk/sync-profile/test-support.ts
  - packages/sync/src/sync/session-inputs.ts
  - packages/sync/src/sync/session-wait.ts
  - packages/sync/src/auth-status/auth-status.ts
  - packages/sync/src/auth-status/status-file.ts
  - packages/sync/src/trade/client/pacing-state.ts
warnings: [oversized]
deferred: []
---

<intent-contract>

## Intent

**Traces:** E01-REQ-04, E01-REQ-05, E01-REQ-09, E01-REQ-10, INV-7, INV-13, INV-14, INV-15

**Problem:** The sync host has no setting that selects a workload. A `429` pause or cookie hold-off lives in the progress file of one profile, so a switch would lose it. The operator also cannot see the search allowance (OQ-49).

**Approach:** `POE_SYNC_PROFILE` selects one registered descriptor for `sync` and `sync:batch`, and the paths that `sync:auth-status` reads. Each run reads the progress files of both profiles and obeys the later times. The sync stores the search limits of its last response beside the cookie outcome, and the status command prints them.

## Boundaries & Constraints

**Always:** INV-7, INV-13, INV-14, INV-15. With `POE_SYNC_PROFILE` unset, `sync` and `sync:batch` keep each output line, exit code, request and data-file byte. The profile never falls back to crafting bases once the setting names another one. No line contains a value of `.env` other than a valid profile name.

**Never:** Change the format of `sync-progress.json`, `dry-run.ts` (story 3.2), `ops/pi/` (story 1.4), `packages/contracts/`, `packages/core/`, `data/`, `docs/stories/sprint-status.yaml` or `tools/`. Do not add the rare-jewels descriptor (story 3.2). Do not run a live sync, and do not read `.env`. Do not change an expectation of an existing test, other than the four in `auth-status.test.ts` that the Code Map names, and the two of story 1.3 that the story file names.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E01-REQ-04 | Parse | unset, `""`, `" "`, `crafting-bases`, `rare-jewels`, `Rare-Jewels`, `x` | Default for the first three, each valid name for itself | A refusal for the last two |
| E01-REQ-04 | Unknown value | `x` on each of the three commands | Exit `1`, allowed values named, the bad value not echoed, no lock write, no request | Refusal |
| E01-REQ-04, INV-13 | No descriptor | `rare-jewels` on `sync` and `sync:batch` with the real registry | Exit `1`, the profile named, no lock write, no request, no file write | Refusal |
| E01-REQ-05, INV-13, INV-14 | Path map | Both profiles | Four different paths each, one equal lock path. Each registered descriptor has the paths of its name | No error expected |
| E01-REQ-05, INV-14 | Lock | A run under each profile, `data/sync.lock` fresh | `busy`, no request | No error expected |
| E01-REQ-05, INV-13 | Complete `pnpm sync` session under a second descriptor with the rare paths | Valid root files present: a full list, prices, a report, progress. Entries priced, then a pause in its own progress file | Prices only its own entries, watches its tracked file and not the root one, obeys its pause. Each root file keeps its bytes | No error expected |
| E01-REQ-09, INV-7 | Other pause | A live `notBefore` only in the other file, each direction | `deferred`, zero requests, both progress files keep their bytes | No error expected |
| E01-REQ-09, INV-7 | Other pause at the command | `POE_SYNC_PROFILE` unset, live `notBefore` only in `data/rare-jewels/sync-progress.json`, on `sync` and `sync:batch` | `deferred`, zero requests | No error expected |
| E01-REQ-09, INV-7 | Other hold-off | A live `authHoldOffUntil` only in the other file, each direction, with the real auth holder | The cookie settles held-off, no probe is sent | No error expected |
| E01-REQ-09 | No copy | The other file has a past `notBefore` and a live `authHoldOffUntil`. A complete run | The own progress file holds neither | No error expected |
| E01-REQ-09 | Two pauses or two hold-offs | Different times, each order | The later time wins | No error expected |
| E01-REQ-09 | Other file absent or past | | A normal run | No error expected |
| E01-REQ-09 | Other file invalid | Not JSON, and JSON that the schema refuses | Zero requests, no write to either progress file | `DataFileError` that names the other file; the report records it |
| E01-REQ-09 | Own pause live, other file invalid | | `deferred`, zero requests, one log line names the invalid file | No error expected |
| E01-REQ-10 | Status file | Limits, then an outcome, then limits. Then a limits write while an outcome write is queued | Outcome and newest limits, in both cases | A failed write never reaches the run |
| E01-REQ-10 | Known policy | A chunk ends, by an outcome or by a throw, after a search answer with limit headers, on `sync` and `sync:batch` | The rules and limits of that last answer, with the time of that answer | No error expected |
| E01-REQ-10 | No policy | A deferred or busy run, an answer with no headers, a cookie downgrade | The stored limits and their time stay | No error expected |
| E01-REQ-10 | Status command | Each profile, with and without stored limits | The profile, the later hold-off, the limits or `none recorded` | Exit `0` |
| E01-REQ-10 | Status command | An invalid progress file of either profile, alone and beside a live hold-off in the other | The path of the file, not `none`; a live hold-off still shows | Exit `0` |
| INV-15 | Unset | Existing suites | Pass, apart from the changes named in the Code Map | No error expected |

</intent-contract>

## Code Map

Paths are in `packages/sync/src/` unless they start with `packages/` or `test/`.

- `rare-jewels/profile-selection.ts` -- new. The variable name, `SyncProfileName`, `SYNC_PROFILE_PATHS` (four paths and `lock` for each name; crafting-base paths from `CRAFTING_BASES_PROFILE.paths`, lock from `LOCK_PATH`), the parser, and `otherProgressPaths(own)`. It imports `chunk/sync-profile.ts`, so that module must not import it back. Story 1.4 loads the path map from here at run time.
- `compose-chunk.ts` -- `bindProfile(profile)` returns a `RunnableProfile`: `files` (`ProfileFiles`) and `compose`, a closure over `composeChunk` with that descriptor. The registry `SYNC_PROFILES` and `selectRunnableProfile(env, registry)` live here too, because `rare-jewels/profile-selection.ts` cannot import this file without a cycle. `ComposedChunk` also exposes `pacing` of its governor (`TradeGovernor.pacing`), so `trade/client.ts` stays unchanged.
- `sync.ts` -- select the profile after the arguments and before the contact check, the recorder and `createSessionAuth`. `SessionRuntime` holds one required `RunnableProfile`. Call `profile.compose`; drop the value import of `composeChunk`. Pass `profile.files` to `inputSignature` and `pendingNotBefore`. Build `WaitPorts` and `ChunkContext` with local types that require `profile`. After each chunk, in every ending, hand the limits to the recorder. The file is near the 300-line lint limit.
- `sync-batch.ts` -- same selection before the contact check. `runSync` stays exported, and a test calls it with ports only.
- Both shells must keep the literal `createSessionAuth(env,` (`test/session-cookie-shells.test.ts`). An injected registry is an optional dependency named `profiles`, removed from the ports before they spread.
- `chunk/run-chunk/pause-deferral.ts` -- load the own file, then each other file. Return the own progress, the first fault (own before other), the later `notBefore` and the later `authHoldOffUntil`.
- `chunk/run-chunk.ts` (`runUnderLock`) -- the later hold-off goes to `settleHeldOffIfDue`. `state.progress` stays the own file only: `publish-artifacts.ts` carries `state.progress.authHoldOffUntil` into each write, and that is what keeps "no copy" true. Do not edit `publish-artifacts.ts`.
- `chunk/run-chunk/run-start.ts`, `sync/session-inputs.ts`, `sync/session-wait.ts`, `sync/session-state.ts` -- already take the descriptor. Expect no edit.
- `auth-status/search-limits.ts` -- new. The `SearchLimits` type, its extraction from a `PacingState`, its defensive read from the status file, and its one-line description.
- `auth-status/status-file.ts` -- both writes read the file and keep the other half. The recorder gets one method for limits on the same chain.
- `auth-status/auth-status.ts` -- profile refusal with an optional `stderr`, exit `1`. Paths come from `SYNC_PROFILE_PATHS`, so `rare-jewels` works with no descriptor. The optional `profile` dependency stays: `chunk/sync-profile/session.test.ts` uses it, and that test must pass unchanged.
- `auth-status/auth-status.test.ts` -- four expectations change: the two full line lists get the two new lines, and the two "reported as absent" cases (`{not json`, a filesystem that throws) now name the unreadable file. The `progressWith` fixture gets a valid envelope (it has `schemaVersion: 1` and no `completed`).
- `index.ts` -- export the selection, path map, registry and `bindProfile`.
- `packages/sync/src` is at its cap of 27 files, and `chunk/run-chunk/` allows 25 (`test/directory-structure.test.ts`). `penalty-memory.test.ts` is near the 300-line limit. Put cross-profile tests in `rare-jewels/`, and name each file after its concept.
- `test/no-hardcoded-rate-limits.test.ts` scans non-test source, comments included, for rule names and bucket literals.

## Tasks & Acceptance

**Execution:**
- [x] `packages/sync/src/rare-jewels/profile-selection.ts` and `profile-selection.test.ts` -- parser, path map, other progress paths -- one source for both commands and story 1.4
- [x] `packages/sync/src/compose-chunk.ts` -- bound profiles, registry, selection, `pacing` -- a wrong pairing cannot compile
- [x] `packages/sync/src/chunk/run-chunk/pause-deferral.ts`, `packages/sync/src/chunk/run-chunk.ts` -- penalty memory of both files -- INV-7
- [x] `packages/sync/src/auth-status/search-limits.ts`, `status-file.ts`, `auth-status.ts` -- stored and printed limits, profile line, unreadable file -- OQ-49
- [x] `packages/sync/src/sync.ts`, `packages/sync/src/sync-batch.ts` -- select, refuse, thread the profile, record limits -- the commands
- [x] `packages/sync/src/index.ts` -- exports -- stories 1.4 and 3.2 use them
- [x] tests -- one for each matrix row, with the Vitest files named in Implementation Notes -- proof

**Acceptance Criteria:**
- E01-REQ-04: `sync` and `sync:batch` shall reach `composeChunk` only through the selected `RunnableProfile`.
- E01-REQ-05, INV-13: WHEN the profile argument is removed from any one of the calls `profile.compose`, `inputSignature` or `pendingNotBefore` in `sync.ts`, at least one test shall fail.
- E01-REQ-10: The settle recorder shall own every write of `.sync-auth-status.json`.
- INV-15: `pnpm sync:dry` shall print the same bytes as before the change.

## Implementation Notes

- The story file says that two expectations change. The requirement "Unreadable file in the status" contradicts two more, so four change. The story file is corrected in this change, with the one file that its list omits (`auth-status/search-limits.ts`).
- No acceptance edit in `sprint-status.yaml`: its `1-2-` key belongs to an older crafting-base story.
- `.env.example` does not get the new variable. The project settings deny agent access to `.env.*`, so the owner adds the line.
- Tests: `rare-jewels/profile-selection.test.ts` (parser, map, refusals), `rare-jewels/cross-profile-pauses.test.ts` (pauses, hold-offs, lock, invalid file), `rare-jewels/session-under-second-profile.test.ts` (complete session), `auth-status/search-limits.test.ts` (limits, status command).
- Mutation check: the profile argument was removed from `profile.compose`, `inputSignature` and `pendingNotBefore` in turn. The session test failed each time. Without `selected.profile` in the `runSync` call of `syncCommand`, nine cases of `cross-profile-pauses.test.ts` fail. Without `auth.redact` in `sync.ts`, the echo test fails.

## Plan Change Log

## Review Triage Log

### 2026-12-31 — Review pass
- verdicts: 41 findings — high 0, medium 4, low 25, false 12, maybe-false 0
- findings:
  - `[low]` `[reject]` blind: a session does not notice a repair of the invalid other file until the backoff ends — an own invalid progress file behaves the same at the base, the message names the file, and a restart clears it.
  - `[low]` `[reject]` blind: a torn status file loses the recorded outcome on a limits write — a diagnostic only, and no pause decision reads it. An atomic write is a new port operation.
  - `[false]` `[reject]` blind: the limits do not say whether the cookie was used — AD-30 calls a session authenticated only when the answer names more rules than the baseline, and the rule names are printed.
  - `[low]` `[reject]` blind: the limits of a chunk that ends in a downgrade are lost — the story's assumption on the emptied ledger accepts this.
  - `[low]` `[reject]` blind: `storedLimitsAt` is stale after an outcome write that could not read the file — the next search answer has a new time and is written.
  - `[low]` `[reject]` blind: `runSync` defaults to the crafting bases — an existing test calls it with ports only. A mutation of the one production call fails a test (Implementation Notes).
  - `[medium]` `[patch]` blind: no run-time check of the paths of a registry entry — `selectRunnableProfile` now refuses a mismatch, with a test on both commands.
  - `[low]` `[reject]` blind: a padded name is refused — AD-46 refuses any other value. It fails before the lock, and the tick of story 1.4 must agree with this rule.
  - `[medium]` `[patch]` blind: with both files invalid only one is named — each further fault is now logged before the throw, with a test.
  - `[low]` `[patch]` blind: an invalid own file beside a live other pause is untested — test added.
  - `[low]` `[patch]` blind: the broken-lock report is untested for a pause of the other file — test added.
  - `[low]` `[reject]` blind: `parseSearchLimits` accepts empty lists — only the sync writes the file, and the ledger never holds an empty rule list.
  - `[low]` `[reject]` blind: the status command does not name the source file, the fault reason or `notBefore` — the story asks for none of them.
  - `[low]` `[reject]` blind: the printed profile can differ from the paths of an injected profile — only a test injects one.
  - `[false]` `[reject]` blind: the runner imports from `rare-jewels/` — the story places the map there, and depcruise passes.
  - `[low]` `[patch]` blind: the story's table names other test files — corrected.
  - `[false]` `[reject]` blind: the plan has open boxes and an empty log — Finalize fills both. The `.env.example` line is in the ledger.
  - `[low]` `[reject]` edge-case: limits lost on a downgrade in the same chunk — same as the blind finding.
  - `[low]` `[reject]` edge-case: a non-atomic status write — same as the blind finding.
  - `[low]` `[reject]` edge-case: `storedLimitsAt` is stale — same as the blind finding.
  - `[low]` `[reject]` edge-case: the hold-off line does not name its file — same as the blind finding.
  - `[low]` `[reject]` edge-case: a status read during a write calls the file unreadable — a second call clears it, and a retry adds a timer.
  - `[medium]` `[patch]` verification-gap: dropping `auth.redact` in `sync.ts` fails no test — the echo test now runs on both commands, and the mutation fails.
  - `[false]` `[reject]` intent: no rare-jewels run is possible in this build — the story states it.
  - `[false]` `[reject]` intent: the cross-profile matrix runs mostly through `sync:batch` — both commands share `runChunk`. The session has the pause case and now the invalid-file case.
  - `[low]` `[reject]` intent: the session waits on backoff after an invalid other file — same as the blind finding.
  - `[false]` `[reject]` intent: `fixtures:record` and `catalogue:refresh` read no pause — the story names three commands, and both are unchanged from the base.
  - `[false]` `[reject]` intent: the limits carry no cookie marker — same as the blind finding.
  - `[low]` `[patch]` intent: test locations differ from the story's table — same entry as the blind finding.
  - `[false]` `[reject]` intent: the process boundary is manual — the two status commands of Verification ran, and both exit codes are recorded.
  - `[low]` `[patch]` deferred-ledger: `.env.example` has no ledger entry — entry added.
  - `[low]` `[reject]` ocr: a second process can drop the outcome through a partial read — same as the blind finding.
  - `[medium]` `[patch]` ocr: no redaction test on `pnpm sync` — same entry as the verification-gap finding.
  - `[low]` `[reject]` ocr: a padded name is refused — same as the blind finding.
  - `[low]` `[patch]` pause: with both files invalid only one is named — same entry as the blind finding. An invalid own report beside it still hides the fault for one run; that run sends nothing.
  - `[low]` `[reject]` pause: a session does not notice the repair — same as the blind finding.
  - `[low]` `[patch]` pause: a registry entry with other paths fails open — same entry as the blind finding.
  - `[false]` `[reject]` pause: a profile switch marks the last outcome as older than `.env` — the printed text is true. Its meaning is in the runbook, so story 1.4 has a note.
  - `[false]` `[reject]` pause: `sync:dry` ignores the profile — story 3.2 owns it.
  - `[false]` `[reject]` pause: a dispossessed run does not save a `429` — unchanged from the base, and it needs a chunk of more than six hours.
  - `[false]` `[reject]` pause: a live other pause beside an invalid own file now defers — the later pause has to win, and the log names the file.
- lenses with zero findings: must-discharge-audit. `impeccable-design-review` did not run, because no web file changed. `pause-and-hold-off` is the independent review that the story asks for. It found no way to send a request during a known pause, to change the other progress file, or to write a root file under `rare-jewels`.

### 2026-12-31 — Independent review of PR #303
- verdict: merge, nothing blocking. 2 decisions, 5 patches, 10 rejected. The decisions are working defaults of the coordinator, not owner decisions.
- findings:
  - `[medium]` `[patch]` F1: a session does not notice the repair of the other progress file — `inputPathsOf` now holds that file. This replaces the rejection in the first pass. Two expectations of story 1.3 change.
  - `[low]` `[accept]` F2: an invalid own file beside a live other pause exits 0 — kept, and stated in the story with AD-7 as the reason.
  - `[medium]` `[patch]` F3: no test proves that `sync.ts` gives the active profile to the wait rules — assertion added.
  - `[medium]` `[patch]` F4: no test covers the process exit of `sync:auth-status` — spawn test added.
  - `[low]` `[patch]` F5: a read error does not name the progress file — wrapped in a plain `Error`, so that a session still tries again after a passing error.
  - `[low]` `[patch]` F6: the refusal of a padded name gives no hint — message and tests extended. The name stays refused.
  - `[low]` `[patch]` F7: the note for story 1.4 is incomplete and one comment is stale — both corrected.
- mutation check: each new test failed without its fix. F5 also fails when the wrapper is a `DataFileError`.

## Design Notes

```ts
interface RunnableProfile {
  readonly files: ProfileFiles;
  readonly compose: (options: Omit<ComposeChunkPorts, 'wrapStep'>) => Pick<ComposedChunk, 'run' | 'pacing'>;
}
type ProfileRegistry = Readonly<Partial<Record<SyncProfileName, RunnableProfile>>>;
```

- **Other progress paths.** Look up the own path in the map and return the rest. A path outside the map (the `data/gems` descriptor of story 1.3's tests, beside root files that are not JSON) has no other file. Never use "all known files except mine".
- **Order.** A live pause defers first, as today, and writes nothing. A fault is thrown where the own fault is thrown today (`runNormalPath`), so the report records it. When a run defers and a file is faulty, log the fault message. The log line of an own pause stays byte-identical; a pause from the other file may name that file.
- **Limits.** Take the observation of the policy that `SEARCH_LANE` last used. Keep the rules whose `observedAt` equals that of the observation: the ledger also merges rules of older answers. The time is that `observedAt`, not the write time. Store `{ hits, seconds }` for each bucket, in fresh objects, and pass them through `auth.redact` before the write, because rule names come from a server that can echo the cookie. Skip a write when the time equals that of the last recorded limits.
- **Status file.** Limits go into one new top-level field with their own time. The existing five fields keep their shape and meaning; `at` feeds the comparison with `.env`. A file with no limits has no new field. A file with only limits reads as no recorded outcome. If the file cannot be read, an outcome is still written, and a limits write is skipped when the read throws. Neither ever rejects.
- **Status lines.** Keep `cookie`, `hold-off`, `last outcome` in this order and append `profile` and `search limits`, so the index-based assertions stay true. Validate the progress files with the schema of the runner, so that the command calls unreadable what the runner refuses.
- **Refusal text.** Name the variable and the allowed values. Do not echo the value: a user can paste a secret on the wrong line.
- A comment states only a non-obvious why, in at most three lines (AGENTS.md).

No agent browser list: the change is in `packages/sync` only, and the page does not import it.

## Verification

**Commands:**
- `pnpm exec vitest run --project sync` -- expected: all pass
- `POE_SYNC_PROFILE=rare-jewels node packages/sync/src/auth-status/auth-status.ts` (no `.env` load) -- expected: exit 0, five lines, the profile `rare-jewels`
- `POE_SYNC_PROFILE=x node packages/sync/src/auth-status/auth-status.ts` -- expected: exit 1, the allowed values
- `pnpm sync:dry > /tmp/dry-after.txt 2>&1; cmp /tmp/dry-before.txt /tmp/dry-after.txt` (Git Bash) -- expected: exit 0, no output
- `git diff --name-only <baseline> -- '*.test.ts' '*test-support*' | xargs git diff --stat <baseline> --` -- expected: only `auth-status.test.ts` has changed or deleted lines among existing files
- `pnpm check` -- expected: pass

## Auto Run Result

Status: built

**Summary:** `POE_SYNC_PROFILE` selects the workload of `sync`, `sync:batch` and `sync:auth-status`. Each run reads both progress files and obeys the later pause and hold-off. The sync stores the search limits of its last answer, and the status command prints them.

**Files changed** (in `packages/sync/src/`):
- `rare-jewels/profile-selection.ts` -- parser, path map, other progress file
- `compose-chunk.ts` -- bound profiles, registry, selection with a path check, `pacing`
- `chunk/run-chunk/pause-deferral.ts`, `chunk/run-chunk.ts` -- penalty memory of both files
- `auth-status/search-limits.ts`, `status-file.ts`, `auth-status.ts` -- stored and printed limits, profile line, unreadable file
- `sync.ts`, `sync-batch.ts`, `index.ts` -- selection, profile through every call, exports
- `sync/session-inputs.ts` -- the session watches the other progress file
- tests: four files and a support file in `rare-jewels/`, `auth-status/search-limits.test.ts`, `auth-status/script.test.ts`, four changed expectations in `auth-status/auth-status.test.ts` and two in `chunk/sync-profile/`
- `docs/` -- story corrections, a note for story 1.4, a ledger entry for `.env.example`

**Review:** 41 findings of eight lenses. Patched entries: 3 medium (path check of the registry, second invalid file named, redaction test on `sync`) and 4 low. Deferred: none. The triage log holds each rejected finding with its reason.

**Follow-up review:** done on PR #303. It read the path check in `selectRunnableProfile` and the fault logging, and found both correct. The triage log holds its findings.

**Verification:** `pnpm check` passes, 8 of 8. The `sync` project passes. `pnpm sync:dry` prints the same bytes as before the change. `sync:auth-status` exits 0 under `rare-jewels` and 1 under `x`. `sync:batch` under `rare-jewels` exits 1 before any request.

**Residual risks:**
- An invalid progress file of either profile stops the sync of both, as the story asks. A session waits with no time limit for the repair of the other file, and continues at its next poll after it. After the repair of its own progress file, it continues only when its backoff ends (up to six hours) or after a restart.
- `ops/pi/tick.sh` still owns only the root files until story 1.4.
