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
deferred: []
---

<intent-contract>

## Intent

**Problem:** `publish` writes the dataset before the progress file. When the dataset write fails, the `notBefore` of a `429` is lost, for both profiles. The next request then goes out after 36 s instead of 3,600 s. A failed progress write loses it too.

**Approach:** Save the pause before the dataset. Replace each artifact through a temporary file, so that a failed write leaves the old one whole. Keep a pause that no write took in the memory of the session.

## Boundaries & Constraints

**Always:**
- After a `429`, a rejected request or a cookie hold-off, no request (and no cookie probe) goes out before the recorded time, whichever single write fails. This also holds after a restart, when any later write of the progress file succeeded.
- When nothing can be written, the running `pnpm sync` session keeps the pause in memory.
- A new pass begins on disk only with its dataset. A session therefore makes the league check on every new pass.
- Progress never names a completion that the dataset on disk does not hold, after a failure or a power cut between any two writes.
- Priced results that reach the dataset today still reach it. A failed pause write never stops the dataset write.
- The error that a run throws today, its exit code and its report record stay the same.
- With no write failure: the same final files, requests, waits and output lines. The two differences are the order of the writes when a pause is set, and the league check that is sent again after a refused one.
- A pause that is only in memory never outlives a successful save, so a hand edit of the progress file counts as today.

**Never:** Edit `ops/pi/`, `packages/core/`, `data/`, `.env*`. Run a live sync or send a request. Read a leftover temporary file as progress. Replace a progress file that cannot be read. Change what a run does when its lock was taken over. Write the progress file of the other profile.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| P1 | `429`, no failure | One step yields with `retryAfterMs` | Writes: progress, dataset, report. Same final bytes as before | No error expected |
| P2 | `429` after completions, batch | A completed, B yields | Writes: progress (pause, without A), dataset, progress (pause, with A), report | No error expected |
| P3 | No pause | Any run without a pause | Writes: dataset, progress, report, as before | No error expected |
| P4 | Dataset write fails | As P2 | Progress holds the pause and not A. The next run is `deferred`, in a new process too | The dataset error is thrown, and the report is written |
| P5 | *Limit:* progress write always fails, then a restart | As P2 | The dataset holds A. The session sends nothing before the pause ends. A new process does not know the pause | The progress error is thrown |
| P6 | First progress write fails, the next succeeds | As P2 | Progress holds the pause and A | Run ends as without a failure, and a log line names the fault |
| P7 | Progress fails twice, a later write works | As P2 | The pause is saved after the report | The progress error is thrown |
| P8 | Nothing can be written | Every write fails after the lock | A session sends nothing before the pause ends. A later chunk, or the stop of the session, saves the pause if the disk takes it | Error printed, then `deferred` |
| P9 | Hold-off write fails once | Probe rejected, progress write fails | The next progress write holds it. A new process with the cookie sends no probe before the hold-off ends | As P6 |
| P10 | Hold-off removed by hand | Sync stopped, `authHoldOffUntil` removed from both progress files, sync started | The next run with the cookie can probe | No error expected |
| P11 | A cut inside a write | A `.tmp` file, whole or cut off, is left | The old file counts. The next write replaces the leftover. Git ignores it | No refusal |
| P12 | New pass, `429` on the league check, dataset or report write fails | Session, each profile | With no dataset, progress keeps the completions of the old pass. After the pause the league check comes first | The write error is printed |

</intent-contract>

## Code Map

Paths are in `packages/sync/src/`.

- `chunk/run-chunk/publish-artifacts.ts` -- `publish` (the write order), `saveUnsavedPause` (the last try of a failed run).
- `chunk/run-chunk/pause-store.ts` -- the memory object, the times in it, and the caught progress write.
- `chunk/run-chunk/pause-deferral.ts` -- `loadPenaltyMemory` (also used by `auth-status/auth-status.ts`), `deferIfPaused`, `saveFromMemory`.
- `chunk/run-chunk/pause-on-stop.ts` -- the save when a session stops, under the lock.
- `chunk/run-chunk/failure-path.ts`, `chunk-ending.ts`, `step-loop.ts` -- the places that note a pause.
- `compose-chunk.ts`, `sync.ts` -- a session makes one chunk for each entry, so `sync.ts` owns the memory object.
- `write-artifact.ts`, `shell.ts`, `packages/contracts/src/ports/filesystem.ts` -- `replaceTextFile`: temporary file, flush, rename.

## Tasks & Acceptance

**Execution:**
- [x] `packages/contracts/src/ports/filesystem.ts`, `shell.ts`, `write-artifact.ts` -- replace a file through a temporary file
- [x] `chunk/run-chunk/` -- the write order, the memory, the retries, and the save at the stop
- [x] Tests -- each matrix row; every single write failure and every cut between two writes, in a loop over the write index; for both profiles at the session level
- [x] AD-7, AD-8, AD-30 and AD-46 of the two spines
- [x] `docs/stories/deferred-work.md` -- remove the entry

**Acceptance Criteria:**
- P1–P12: each row shall hold at the level of `runChunk`, and P4, P5, P8, P9, P10 and P12 also for `syncCommand` or `syncSessionCommand`.
- WHEN no write fails, base and head shall give the same final files, requests, waits and output over at least 500 random offline scenarios.

## Implementation Notes

**Guards broken once** (review rule 4). Each guard was changed alone and then restored. The number is the count of failed tests.

| Guard | Failed |
|---|---|
| The early save keeps the completions of the old pass (F1) | 4 |
| The pause is saved before the dataset | 59 |
| Completions wait for the dataset | 41 |
| Retry after a failed dataset write; not when already saved; not without a pause | 2; 1; 3 |
| Equal content is not written twice | 11 |
| A saved pause applies the hold-off action; clears the memory | 8; 8 |
| Last try: only for a live time; only with readable progress; only under the lock (F5) | 31; 1; 1 |
| Last try after a failure; after a league mismatch | 3; 1 |
| The failure path keeps the known pause | 1 |
| The first hold-off instant stays (F7); a past one is not used again | 1; 1 |
| A fault of the lock read is caught | 1 |
| A takeover clears the memory | 1 |
| The memory is read | 10 |
| Deferred save: readable progress; lock; later times stay; action applied | 1; 2; 1; 2 |
| A league check that yields notes a hold-off | 1 |
| A league check stays due: read; cleared | 2; 17 |
| Save at the stop (F6); only for a live time; not when another run holds the lock; lock released | 2; 1; 2; 2 |
| The replace goes through a temporary file; each artifact uses it | 2; 49 |
| Rename: an error is thrown; a locked file is tried again (N1) | 2; 4 |
| A failed write removes its temporary file (N2a); a new lock (N2b) | 3; 1 |
| Save at the stop: an error is only logged; a hold-off alone counts; a refusal is logged | 1; 1; 1 |
| A remembered hold-off stays while a hold-off write is pending | 1 |
| The later pause wins; a broken file of the other profile does not stop the save | 1; 1 |
| A league check that was sent is due (N3); the wait before a chunk knows it | 6; 1 |

No new file is one that a person maintains.

**Comparison without a write failure:** 3,000 random offline scenarios against the base, both profiles, batch and session, one to four processes in sequence, with `429`, 400, 403, 500 and network faults. No difference in the final files, requests, waits, output and exit codes, and no write order outside *Design Notes*.

**Random write failures:** 9,000 scenarios: 3,000 with one failed write anywhere, 3,000 with one failed write soon after a `429`, and 3,000 where the process ends after the pause was saved. No request inside a pause, no completion that the dataset lacks, and no pass without its league check. In 3,000 further ones the process could end at any write after a `429`. There 11 restarts sent too early, each after a cut at the first progress write, which is limit P5. Without the early save that number was 31 in 1,000. Without the rule for completions, about 300 in 1,000 named one that the dataset lacks.

**Repeated after the dataset and the report got the same replacement:** 1,400 scenarios without a write failure and 4,500 with one, on new seeds. The results are the same: no difference, and no violation.

**Found by these runs, and older than this change:** a new pass whose league check got a `429`, followed by a failed report write, began without a league check. A failed write hides the yield from the session. The session now keeps the check due until one passes. The second review found the same result after a refused check without a failed write. This is the one change of the requests in a run without a write failure: 1,400 random runs against `master` gave 23 differences, all of this kind. 2,400 more runs with a failed write or a cut gave no violation.

**Tick:** `git check-ignore` matches the `.tmp` names of all three files of both profiles to `data/**/*.tmp`. The drift check of `ops/pi/tick.sh` reads `git status`, which leaves ignored files out, and the tick stages only its own paths. This was read, not run.

## Plan Change Log

- 2026-12-31, after an independent review of the pull request: the second file for a pause (`data/sync.pause.lock`) is removed. The coordinator set this default. A full or read-only disk refuses both files, and a cut second file needed invented times of 6 h and 24 h. The price is limit P5.
- 2026-12-31, on request of the coordinator after the review of PR #312: the dataset uses the same replacement. It has the same writer as the report, so the report uses it too.

## Review Triage Log

### 2026-12-31 — Second independent review of the pull request
- N1 `[patch]` On Windows an open file made the rename fail — it is tried again.
- N2a, N2b `[patch]` A failed write kept its temporary file, or an empty lock — it is removed.
- N3 `[patch]` A refused league check let the new pass start without one — the check is due from the moment it is sent.
- N4 `[patch]` Seven breaks without a test — six have one. The flush has none, see the limits. Two labels are corrected, and P5 and P9 have a test at command level.
- N5, N6 `[patch]` AD-7, AD-8, AD-12, AD-17, AD-30, the `.gitignore` comment and the order of the spine log — corrected. `[defer]` The points in `ops/pi/README.md`.
- N6 `[reject]` The rare-jewels spine cites revision 64 — it lists changes since that revision, and revision 65 is not one of them.
- N7 `[patch]` No log line when the save at the stop gives up. `[defer]` The other cases.

### 2026-12-31 — Independent review of the pull request
- F1 `[patch]` The early save also started the new pass on disk, so a failed dataset write skipped the league check — it now keeps the earlier completions (P12).
- F2, F4 `[removed]` The stand-in times of a cut pause file, and its missing operator steps — the file is gone.
- F3 `[patch]` Guards without a test — each remaining guard has one, and the tests check when requests resume.
- F5 `[patch]` The last save of a failed run did not check the lock — it does now.
- F6 `[patch]` A session that stopped lost a pause that was only in memory — it saves it under the lock.
- F7 `[patch]` The hold-off instant moved while its write failed — the first live one stays.

The findings of the first pass below are about the version with the pause file.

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

1. Progress with the pause and the `completed` list that was on disk before the run.
2. Dataset.
3. Progress with the completions of this chunk, or with the empty list of a new pass. Skipped when step 1 succeeded and wrote the same content.
4. Report.

A cut after 1: the pause holds, and this chunk's entries are priced again later. A cut after 2: the dataset has the prices, and progress lacks their completions, so the entries repeat. No cut can make progress skip an entry or start a pass without its dataset.

**Tries to save:** step 1, after a failed dataset write if step 1 failed, step 3, after the report on the failure path, each deferred chunk of the session, and the stop of the session. Each try after the report first checks the lock.

**Temporary file:** `<path>.tmp` beside the target, flushed and then renamed. When another program has the target open, Windows refuses the rename, so it is tried again after 100, 400 and 1,500 ms. A failed write removes the file, so that it does not keep the space of a full disk. Nothing reads it, and the next write replaces a leftover one. `writeArtifact` uses it for progress, dataset and report. A failed write leaves the old file whole, so no file needs a repair, and the pause of step 1 stays.

**Memory:** set as soon as the run knows the pause, and cleared by the next progress write that holds it. A run whose lock was taken over clears it, so that such a run behaves as before. A hold-off counts as applied with the first progress write that holds it. The memory therefore never brings back a hold-off that a person removed with sync stopped.

## Verification

**Commands:**
- `pnpm exec vitest run --project sync` -- expected: all pass
- comparison script outside the repository, base against head -- expected: no difference without a write failure
- `pnpm sync:dry` before and after -- expected: the same stdout
- `pnpm check` -- expected: exit 0

No agent browser list: no file of `packages/web/`, `packages/core/` or `data/` changes. `packages/contracts/` gains one method of the filesystem port, which `web` does not use.

## Auto Run Result

Status: built

- **Change:** a chunk saves a trade pause or a cookie hold-off before the dataset, and its completions after it. Progress, dataset and report are each replaced through a flushed temporary file. A session keeps in memory what no write took, and saves it later or at its stop.
- **Review:** the first pass and the independent review are in the *Review Triage Log*.
- **Follow-up review recommendation:** true, because the design changed after the independent review.
- **Verification:** see *Implementation Notes*.

**Residual risks:**
- A progress path that keeps failing, followed by a restart, loses the pause (P5). So does a process that ends before the first progress write with the pause.
- A cut between the dataset and the last progress write repeats the entries of that chunk, as before.
- A run that loses its lock after a `429` does not keep the pause, as before.
- The folder is not flushed after the rename. After a power cut the old file can come back whole, and a pause saved just before the cut is then lost.
- The rename and the flush were tested with a real temporary folder on Windows and with a fake disk, not on the Pi and not with a power cut. No test detects a missing flush.
- After a failed report write in the first chunk of a pass, the request counts of the report can include the pass before, as before.
