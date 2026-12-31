---
title: 'Keep a trade pause when a write fails'
type: bugfix
ticket: ''
created: '2026-12-31'
status: built
baseline_revision: '31b5c66488f178fa626939dbae845c04e56cb0de'
route: full
route_source: auto
risk: high
review: thorough
review_source: auto
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment, deferred-ledger-audit, must-discharge-audit, ocr-delegate]
review_loop_iteration: 0
followup_review_recommended: true
context:
  - packages/sync/src/chunk/run-chunk/publish-artifacts.ts
  - packages/sync/src/chunk/run-chunk/pause-deferral.ts
  - packages/sync/src/chunk/run-chunk/failure-path.ts
  - packages/sync/src/chunk/run-chunk/chunk-ending.ts
  - packages/sync/src/chunk/run-chunk/run-state.ts
  - packages/sync/src/compose-chunk.ts
  - packages/sync/src/sync.ts
warnings: [oversized]
deferred:
  - summary: >-
      The dry run, the runbook and the list of sync outputs do not name the pause file.
    evidence: |-
      Recorded in docs/stories/deferred-work.md, "Name the pause file in the pause times of the sync host runbook".
    severity: low
---

<intent-contract>

## Intent

**Problem:** `publish` writes the dataset before the progress file. When the dataset write fails, the `notBefore` of a `429` is lost, for both profiles. The next request then goes out after 36 s instead of 3,600 s. A failed progress write loses it too.

**Approach:** Save the pause before the dataset. When the progress file does not take it, save it in a second, git-ignored file, and keep it in memory.

## Boundaries & Constraints

**Always:**
- After a `429`, a rejected request or a cookie hold-off, no request (and no cookie probe) goes out before the recorded time, whichever single write fails. This also holds after a restart, when the disk accepted any later write of the chunk.
- When nothing can be written, the running `pnpm sync` session keeps the pause in memory.
- Progress never names a completion that the dataset on disk does not hold, after a failure or a power cut between any two writes.
- Priced results that reach the dataset today still reach it. A failed pause write never stops the dataset write.
- The error that a run throws today, its exit code and its report record stay the same.
- With no write failure: the same final files, requests, waits and output lines. The one difference is the order of the writes when a pause is set.
- A pause that is only in memory never outlives a successful save, so a hand edit of the progress file counts as today.

**Never:** Edit `ops/pi/`, `packages/core/`, `packages/contracts/`, `data/`, `.env*`. Run a live sync or send a request. Make every artifact write atomic. Change what a run does when its lock was taken over. Write the progress file of the other profile.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| P1 | `429`, no failure | One step yields with `retryAfterMs` | Writes: progress, dataset, report. Same final bytes as before | No error expected |
| P2 | `429` after completions, batch | A completed, B yields | Writes: progress (pause, without A), dataset, progress (pause, with A), report | No error expected |
| P3 | No pause | Any run without a pause | Writes: dataset, progress, report, as before | No error expected |
| P4 | Dataset write fails | As P2 | Progress holds the pause and not A. The next run is `deferred`, in a new process too | The dataset error is thrown, and the report is written |
| P5 | Progress write always fails | As P2 | The dataset holds A. The pause file holds the pause. A new process is `deferred` | The progress error is thrown |
| P6 | First progress write fails, the next succeeds | As P2 | Progress holds the pause and A. The pause file is gone | Run ends as without a failure, and a log line names the fault |
| P7 | Progress and pause file fail, the report succeeds later | Writes start to work after the dataset | The pause is saved after the later write | As P5 |
| P8 | Nothing can be written | Every write fails after the lock | A session sends nothing before the pause ends. If a later chunk can write, it saves the pause | Error printed, then `deferred` |
| P9 | Hold-off write fails | Probe rejected, progress write fails | A new process with the cookie sends no probe before the hold-off ends | As P5 |
| P10 | Next good run after P9 | Pause file holds a live hold-off | Progress carries the hold-off, then the pause file is deleted | No error expected |
| P11 | Pause file cut off by a full disk | Empty or invalid pause file | It counts as a pause until its file time plus 6 h, and as a hold-off until its file time plus 24 h | No refusal |
| P12 | Second progress write fails and damages the file | As P2 | The pause is saved in the pause file | The progress error is thrown |

</intent-contract>

## Code Map

Paths are in `packages/sync/src/`.

- `chunk/run-chunk/publish-artifacts.ts` -- `publish`: the write order. `nextHoldOff`, `progressFileOf` give the content.
- `chunk/run-chunk/pause-deferral.ts` -- `loadPenaltyMemory(fs, ownPath)` (also used by `auth-status/auth-status.ts`, which then shows the pause file at no cost), `deferIfPaused`.
- `chunk/run-chunk/failure-path.ts` -- `failRun`, `publishOnFailure`; `isPublishAttempted` stops a second publish.
- `chunk/run-chunk/chunk-ending.ts`, `step-loop.ts` -- the two places that set `until`.
- `chunk/run-chunk/run-state.ts` -- `RunState`, `RunContext`. `chunk/run-chunk.ts` -- `ChunkPorts`, `runUnderLock`.
- `compose-chunk.ts`, `sync.ts` -- a session makes one chunk for each entry, so its memory must be an object that `sync.ts` owns, like `pacing`.
- `chunk/lock.ts` -- `STALE_LOCK_AFTER_MS` (6 h, the cap of every `notBefore`), the rule that a file time stands in for unreadable content. `trade/auth-settle.ts` -- `AUTH_HOLD_OFF_MS`.
- `shell.ts` -- read only. `writeTextFile` truncates first, so a failed write can leave an empty file.
- `rare-jewels/profile-selection.ts` -- read only. Do not add the pause file to `otherProgressPaths`: that changes the input signature of the session.
- Tests to follow: `chunk/run-chunk/test-support.ts` (`harness`, `run`, `scriptedStep`), `chunk/run-chunk/penalty-memory.test.ts`, `sync/test-support.ts` (`sessionFor`), `sync-batch/test-support.ts`. Tests that pin the write order of a `429` change: `sync-batch/yields-and-deferrals.test.ts` and others that fail.

## Tasks & Acceptance

**Execution:**
- [x] `chunk/run-chunk/pause-store.ts` -- new: the pause file, its read rule (P11), the save with fallback, and the memory object
- [x] `chunk/run-chunk/publish-artifacts.ts` -- the new write order
- [x] `chunk/run-chunk/pause-deferral.ts` -- read the pause file and the memory; a deferred run saves a pause that is only in memory
- [x] `chunk/run-chunk/failure-path.ts` -- a last try to save after the report
- [x] `chunk/run-chunk.ts`, `chunk/run-chunk/run-state.ts`, `compose-chunk.ts`, `sync.ts` -- pass the memory object
- [x] `chunk/run-chunk/pause-store.test.ts`, `sync/unsaved-pause.test.ts` -- each matrix row; every single write failure and every cut between two writes, in a loop over the write index; for both profiles at the session level
- [x] `ARCHITECTURE-SPINE.md` (AD-8) -- one or two sentences: the pause is saved before the dataset, and the second file
- [x] `docs/stories/deferred-work.md` -- remove the entry; add one for the pause times in the runbook of `ops/pi/README.md`, which does not know the pause file

**Acceptance Criteria:**
- P1–P12: each row shall hold at the level of `runChunk`, and P4, P5, P8 and P9 also for `syncCommand` or `syncSessionCommand`.
- WHEN no write fails, base and head shall give the same final files, requests, waits and output over at least 500 random offline scenarios.

## Implementation Notes

**Guards broken once** (review rule 4). Each line of production code was removed or changed alone, and then restored. The number is the count of failed tests.

| Guard | Failed |
|---|---|
| The pause is saved before the dataset | 35 |
| Completions wait for the dataset | 34 |
| Retry after a failed dataset write | 1 (test added in the review) |
| The pause file takes the pause after a failed last progress write | 4 |
| Last try after the report | 3 |
| Equal content is not written twice | 1 |
| A good pause file is not written again | 1 (test added in the review) |
| Pause file read; memory read | 16; 16 |
| The hold-off of the pause file is carried | 4 |
| Damaged pause file with no file time is refused | 1 |
| A failed delete is only logged | 1 |
| Takeover clears the memory | 1 |
| The failure path keeps the known pause | 1 |
| The memory takes both times before the pause file write | 2 |
| Merge with the old pause file | 1 |
| Cut record: set; cleared; required; live memory required | 4; 1; 1; 1 |
| A cut file of another process or after a restart counts for 6 h and 24 h | 7 |
| Completions kept before the order | 1 |
| Unreadable progress file kept: deferred run; failed run | 4; 1 |
| A deferred save keeps the hold-off in progress; in the pause file | 1; 1 |
| Lock check, and lock read fault, in a deferred run | 1; 1 |

No new file is one that a person maintains.

**Comparison with the base:** random offline scenarios with no write failure, both profiles, batch and session, one to four processes in sequence, with `429`, 400, 403, 500 and network faults. They compare the final files, requests, waits, output and exit codes. 4,000 scenarios before the review patches and 4,000 other ones after them: no difference, and no write order outside *Design Notes*. A control mutation of the completion rule gave differences.

## Plan Change Log

## Review Triage Log

### 2026-12-31 — Review pass
- verdicts: 34 findings — high 0, medium 9, low 16, false 9, maybe-false 0
- findings:
  - Blind hunter
    - `[low]` `[reject]` The session prints "a rejected request" after a `429` and a failed dataset write — the wait time is correct and only the reason text is general. A fix adds a branch to `waitAfterError` for a disk fault only.
    - `[low]` `[reject]` A full disk now damages progress before the dataset — true, but before this change the same disk damaged the dataset first, with the same refusal. A single failed write is repaired by the retry. Atomic writes are outside this plan.
    - `[low]` `[reject]` The hold-off instant moves when progress keeps failing — as before the change: the action stays pending and the next chunk computes a new instant. It errs to a longer hold-off.
    - `[false]` `[reject]` A latched probe `429` can shorten a longer step `429` — `trade/client/exchange.ts` sends nothing after the latch, and a step `429` ends the chunk, so one chunk cannot hold both.
    - `[false]` `[reject]` A lock takeover discards a known pause — a live pause of an earlier chunk defers the run before a takeover can clear it. For the pause of the same chunk, the plan keeps the earlier behaviour.
    - `[low]` `[reject]` `pendingNotBefore` does not know the memory — the next chunk is `deferred` with the exact time and sends nothing. The short wait before it costs no request.
    - `[low]` `[defer]` `pnpm sync:dry` does not show a pause that only the pause file holds — added to the ledger entry of the runbook.
    - `[low]` `[patch]` The `.gitignore` comment and the list of sync outputs do not name the pause file — comment corrected. The list in `AGENT-WORKFLOW.md` is in the ledger entry.
    - `[false]` `[reject]` A file time in the future has no upper limit — the lock has the same rule, and a clock correction ends it. It errs to waiting.
    - `[medium]` `[patch]` Some indexes of the fault loop inject no fault — the loop uses the real range and asserts that the fault fired.
    - `[low]` `[patch]` `completionsNotInDataset` hides an unreadable dataset — it now reports the new completions in that case.
    - `[low]` `[patch]` `auth-status` has no test for the pause file as the source — test added.
    - `[low]` `[patch]` Two predicates hold the same write, catch and log — one helper. The names stay, because the lint rule wants an `is` prefix on a boolean.
    - `[false]` `[reject]` The plan has no evidence for its criteria — it was written before the results. They are in *Implementation Notes*.
    - `[low]` `[patch]` AD-8 leaves out the memory and the damaged file — one sentence added.
  - Edge case hunter
    - `[medium]` `[patch]` A pause file that this process cut off counts for 6 h and 24 h although the memory has the exact times — the memory now wins in that case only.
    - `[low]` `[reject]` A cut-off pause file that also cannot be deleted counts for 6 h — two faults, and it errs to waiting.
    - `[medium]` `[patch]` A damaged progress file plus a failed pause file loses a carried hold-off — the memory now takes both times.
    - `[low]` `[reject]` One try to save for each deferral, and none at the exit of a session — the requirement covers a restart after an accepted later write. Here the disk accepted none.
  - Verification gap
    - `[medium]` `[patch]` No test for the completions when a failure before the order saves a hold-off — test added.
    - `[medium]` `[patch]` No test for a remembered pause with an unreadable progress file — two tests added.
    - `[medium]` `[patch]` No test that a deferred save keeps a hold-off that is on disk — two tests added.
    - `[medium]` `[patch]` No test for a deferred run that lost its lock or cannot read it — two tests added.
  - Intent alignment
    - `[low]` `[reject]` A cut after the failed first progress write and before the pause file loses the pause — two faults: a failed write and a crash. Listed under residual risks.
    - `[low]` `[reject]` The fake disk does not model reordered or unflushed writes — true for each artifact of sync before this change too.
    - `[false]` `[reject]` A death between the `429` and the first write loses the pause — outside the intent, as the auditor says.
    - `[false]` `[reject]` A full disk can leave an empty lock file — the session then waits for the lock and sends nothing.
    - `[medium]` `[patch]` The assertions count a refused file as success, and hide disagreement — same root as the two loop findings above. A refusal does meet "no request".
    - `[false]` `[reject]` The equality claim has no evidence in the patch — see *Implementation Notes*.
    - `[false]` `[reject]` A lock takeover is an exception — as above.
    - `[false]` `[reject]` `catalogue-refresh` and `fixtures-record` do not read `notBefore` — not changed here, and no write failure is involved.
    - `[low]` `[defer]` The dry run and the runbook do not know the pause file — in the ledger entry.
  - Deferred ledger audit, must-discharge audit: no findings.
  - OCR delegate
    - `[medium]` `[patch]` 27 of 63 fault cases inject no fault — as above.
    - `[low]` `[patch]` The save in progress is written twice, with two log forms — as above.

## Design Notes

**Write order with a pause** (`until` is set, or the pending hold-off action is `write`):

1. Progress with the pause and `completed` = `order.completed`, so without the completions of this chunk.
2. Dataset.
3. Progress with the completions of this chunk. Skipped when step 1 succeeded and wrote the same content, which is always so when the chunk completed no rotation entry.
4. Report.

A cut after 1: the pause holds, and this chunk's entries are priced again later, as after a cut before the dataset today. A cut after 2: the dataset has the prices, and progress lacks their completions, so the entries repeat, as today. No cut can make progress skip an entry.

**Pause file:** `data/sync.pause.lock`, shared by both profiles like the lock. `*.lock` is git-ignored, so the publish tick does not see it. It has the format of a progress file with an empty `completed`. It is written only after a failed progress write. A run reads it with the progress files. A pause in it counts like the pause of the other profile. A hold-off in it is carried into the next progress write of the active profile. After a successful last progress write the run deletes the file if it was there or was tried. A failed delete is only logged, because the progress already holds both times.

**Unreadable pause file:** it exists only because a pause was being saved, so it counts as the longest pause from its file time, and it never refuses a run. With no file time, or when the read itself throws, treat it as a fault like an unreadable progress file.

**Memory:** an object with the unsaved times. Set as soon as the run knows the pause (a step `429`, a gate `429`, an abort, a latched probe `429`, a pending hold-off `write`), cleared by the next successful save. Keep the known `until` on `RunState` too: today a throw between the `429` and `publish`, for example a failed read of the lock, reaches `failRun` without it, and `publishOnFailure` then has only the latched probe. It must use the known time. A run that finds its lock taken over clears the memory, so that such a run behaves as today. `runChunk` reads it like one more progress file, so `nextWait` needs no change: the next chunk is `deferred` and sends nothing. In a deferred run, save the pause again: into the progress file when it was readable, else into the pause file.

**Merge:** the pause file can already hold a live hold-off or pause. A save into it keeps the later value of each field.

**One hold-off instant:** compute it once for each `publish`, so that steps 1 and 3 can be equal. Call `holdOffApplied` after the last progress write that carries it. When step 3 fails after step 1 succeeded, the file can be damaged: save both times in the pause file.

**Lock:** a deferred run checks `isLockHeld` before it saves, as `writePauseReport` does.

**More tests:** a throw between the `429` and `publish` (a lock read that fails once, and twice); a write that fails and leaves the file empty or cut off, for each artifact, after which the next start sends nothing before the pause ends; a pause file that already holds a later time.

**Tries to save:** at step 1, after the dataset write (also when it failed), after a failed step 3, and after the report on the failure path.

**The hold-off action** stays pending until a progress write takes it (`holdOffApplied`), as today. The pause file does not apply it.

## Verification

**Commands:**
- `pnpm exec vitest run --project sync` -- expected: all pass
- comparison script outside the repository, base against head -- expected: no difference without a write failure
- `pnpm sync:dry` before and after -- expected: the same stdout
- `pnpm check` -- expected: exit 0

No agent browser list: no file of `packages/web/`, `packages/core/`, `packages/contracts/` or `data/` changes.

## Auto Run Result

Status: built

- **Change:** a chunk saves a trade pause or a cookie hold-off before the dataset, and its completions after it. The pause file `data/sync.pause.lock` takes what the progress file does not take. A session also keeps the times in memory.
- **Files:** `pause-store.ts` (new: pause file, memory, merge), `publish-artifacts.ts` (write order), `pause-deferral.ts` (reads the file and the memory, saves again), `failure-path.ts`, `chunk-ending.ts`, `step-loop.ts`, `run-state.ts`, `run-chunk.ts`, `compose-chunk.ts`, `sync.ts`, `sync-batch.ts` (pass the state), the tests beside them, AD-8 of the spine, `.gitignore` (comment) and `deferred-work.md`.
- **Review:** 34 findings. The patched, deferred and rejected ones, with the reasons, are in the *Review Triage Log*.
- **Follow-up review recommendation:** true. Patched entries: high 0, medium 7, low 5. The unverified risk is a combination of two faults on a real disk, because all faults were injected in a fake one.
- **Verification:** the sync tests, the comparison, `pnpm sync:dry` for both profiles (same bytes as the base), `pnpm test:data` and `pnpm check` pass.

**Residual risks:**
- A cut between the dataset and the last progress write repeats the entries of that chunk, as before.
- A restart loses the pause when neither file took it, or when the process dies between a failed progress write and the write of the pause file.
- A full disk can damage the progress file, and sync then refuses it until a person restores it. The copy in git does not hold the pause.
- After a restart, a damaged pause file holds sync up to 6 h and the cookie up to 24 h. The same holds in a session when the pause in memory ended before the disk took a write.
- A run that loses its lock after a `429` does not keep the pause, as before.
- After a failed write, the wait line of a session can say "a rejected request". The time is correct.
