---
title: 'Keep the prices that sync wrote after a half-done rebase'
type: bugfix
ticket: ''
created: '2026-12-31'
status: built
baseline_revision: '1fe175b78a6e1588606aba3a54f0fc64740f43fa'
route: full
route_source: auto
risk: high
review: thorough
review_source: auto
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment, deferred-ledger-audit, must-discharge-audit, ocr-delegate]
review_loop_iteration: 0
followup_review_recommended: true
context: ['ops/pi/tick.sh', 'ops/pi/README.md', 'test/pi-tick-sandbox.ts', 'test/pi-tick/pi-tick-profiles.test.ts', 'docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/AGENT-WORKFLOW.md']
warnings: [oversized]
deferred: []
---

<intent-contract>

## Intent

**Problem:** A power cut or a timeout can end a tick inside its rebase. `poe-sync` then starts and writes new prices. The next tick runs `git rebase --abort`, which drops them, and exits 0. Also, git refuses that abort when untracked sync files are in its way, and each tick then fails.

**Approach:** `clear_leftovers` ends the rebase without a change to a sync file that holds data git does not have. The files stay in the checkout, so there is no copy that a stop can lose, and each later tick can run the same steps again. The runbook drops the manual step that this replaces, and gets the missing recovery for a damaged output file of the profile that is not active.

## Boundaries & Constraints

**Always:**
- Never overwrite or delete the only copy of price data. A sync file (the six of both profiles) whose content git does not have stays, or is first copied to a unique path in `.git`.
- A stop after any step, then new sync writes or none, then a tick: the newest prices are in the checkout and get published. Exit 2 only when it is not provably safe, with nothing changed.
- The drift guard stays as it is: fresh files of the other profile give exit 3 and stay unchanged.
- A conflict marker never reaches a commit.
- Runbook rule: no step deletes or replaces a sync file before it is saved outside the checkout.

**Never:** a real remote or host, `.env`, `.env.example`; a force-push; `git stash`; a merge of two versions of a price file; a change of the `git rebase --abort` in `pull_rebase` (all is committed there, and `poe-sync` is stopped).

## I/O & Edge-Case Matrix

"Next" is a tick that starts with a rebase in progress.

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E1 | Clean stop | Fresh tracked prices | Exit 0, the remote has them | - |
| E2 | Real conflict on the rates | Fresh prices | Prices stay in the checkout | Exit 4 |
| E3 | Unmerged dataset with markers | Other files fresh or not | The version of `master`, no marker in the checkout or a commit | - |
| E4 | Fresh untracked files of the inactive profile | - | Files unchanged | Exit 3 |
| E5 | Fresh untracked active files that a later local commit also has | - | Exit 0, the fresh files are published | - |
| E6 | Several local commits, stopped at the first | - | The log names the full id of the tip of `master` | - |
| E7 | Files that sync did not write since | Checkout holds an older version | The version of `master` | - |
| E8 | Stop after each step, sync writes again, next tick | - | Exit 0, the newest prices are published | - |
| E9 | Stop after each step, no new write, next tick | - | Exit 0, the prices are published | - |
| E10 | Half-written dataset or report | Not JSON, git does not have it | Copied to a unique path in `.git`, version of `master` restored. Fresh progress beside a cut-off dataset: first its `completed` list is emptied, and its pauses stay | Warning names the path |
| E11 | Unreadable progress file, and a fresh sync file exists | It can hold a trade pause | Nothing changed. After a person moves it aside: the progress of `master` with an empty `completed` list and its pauses | Exit 2, names the file and the runbook part |
| E12 | Unreadable progress file, no fresh sync file | Git wrote it in the cut rebase | As E10 | - |
| E13 | State directory with no `head-name` | Power cut | As E1 | - |
| E14 | Rebase of a branch other than `master` | - | Nothing changed | Exit 2 |
| E15 | A stray untracked file | - | Stays | Exit 3 |
| E16 | Stale `HEAD.lock` | - | Removed as `index.lock` is, same `pgrep` check | - |

</intent-contract>

## Code Map

- `ops/pi/tick.sh` -- `clear_leftovers` holds the defect. Reuse `git_path`, `is_rebase_in_progress`, `log`, `warn`, `die`, the two output lists. Constants: two lists stay on one line each, a test reads them.
- `test/pi-tick.test.ts` -- 294 of 300 allowed lines. Change only the case "aborts a half-done rebase, then ticks normally" (also check that the remote has `fresh-7`).
- `test/pi-tick/` -- new file `pi-tick-half-done-rebase.test.ts`. Copy the setup of `pi-tick-profiles.test.ts`. Tick tests use `describe.skipIf(process.platform === 'win32')`; CI refuses a skip on Linux.
- `ops/pi/README.md` -- *Pause syncing* (check for a half-done rebase), *What a tick does*, exit table, *Finish a stopped recovery* step 1, *Truncated `dataset.json`*, *Restore a sync file*, *Leftovers*. `test/pi-tick/pi-tick-runbook.test.ts` runs three of its blocks; keep them.
- `docs/stories/deferred-work.md` -- the entry "Keep the prices that sync wrote after a half-done rebase…".
- Read only: `packages/sync/src/shell.ts` `writeTextFile` rewrites in place, so a power cut can truncate a file. A sync refuses to run while a progress file of either profile is unreadable.

## Tasks & Acceptance

**Execution:**
- [x] `ops/pi/tick.sh` -- implement Design Notes
- [x] `test/pi-tick/pi-tick-half-done-rebase.test.ts` -- each matrix row; the stop cases inject a stop in a copy of the script by a replace that asserts exactly one match
- [x] `test/pi-tick.test.ts` -- strengthen the one case
- [x] `ops/pi/README.md` -- remove the manual half-done-rebase steps; describe the new behaviour and exit 2; add the recoveries of the acceptance criteria
- [x] `docs/stories/deferred-work.md` -- remove the one entry

**Acceptance Criteria:**
- WHEN a tick ends a half-done rebase, the system shall not run `git rebase --abort` in `clear_leftovers`.
- WHEN any new guard is disabled, a test shall fail (review rule 4). Record each in Implementation Notes.
- WHERE exit 2 names an unreadable progress file, the runbook shall give the steps: pause syncing, check the pause times, copy the sync files aside, move the bad file out of the checkout, tick.
- WHEN an output file of the profile that is not active is damaged, the runbook shall say how to find it (the deploy gate names it; from story 3.2 on it reads the three `rare-jewels` files, so it stops the page for both profiles), and shall restore it on the PC: copy aside first, restore the three files from a good commit, run `pnpm test:data` before the commit, try an older commit when that fails, and when no commit is good, remove the three files with `git rm` after the copy. An absent file passes.
- The check block of *Truncated `dataset.json`* shall read all six sync files.

## Implementation Notes

Each guard was disabled once in `ops/pi/tick.sh`, and the tests ran without the Windows skip under Git Bash (git 2.45.1). Each break made a test fail:

| Disabled | Failing test |
|---|---|
| Keep a fresh file | E1, E5 |
| Compare with the object database | E7 |
| An empty file is never "in git" | E11 (empty) |
| `head-name` refusal | E14 |
| `HEAD` on another branch with no `head-name` | E14 (no head-name) |
| Unreadable progress refusal | E11 |
| Its condition "a fresh file exists" | E12 |
| Its exception for an unmerged file | "replaces an unmerged progress file" |
| Node fails, node prints nothing | "refuses when node" |
| Copy of an unreadable file, its unique path | E10, E12 |
| Index reset of the six files, its place after the replacement | E3, "replaces an unmerged progress file" |
| `git rebase --quit` last | E8, E9 |
| `HEAD.lock` removal, its `pgrep` check | E16 |
| Restore of the other files | E2 |
| Removal of a file that only the remote has | "removes a sync file that only the remote has" |

Second round, after the review. Each of these was disabled once too, and a test failed each time: the `git am` refusal, the unreadable `master`, the comparison of the content of an object, the lookup that keeps a lost object from looking like an absent file, the progress and report beside a fresh dataset, the diff of edited files, the warning for an empty file.

Third round, after the independent review of PR #312. Each of these was broken once, and a test failed each time: the emptied progress before the dataset is replaced, its place before that step, the emptied progress of `master`, the kept pauses, the three JSON checks around the pair, the comparison with the object database and not with the index, the restore that also deletes, the branch for a failed diff, the warning for unreadable progress of `master`, the NUL bytes in `head-name`, the loop around `git rebase --quit`, and `core.fsync`.

Runbook procedures (review rule 5), first round: *Unreadable progress file in a half-done rebase*, step 1 of *Restore a sync file*, and *Damaged file of the other profile* ran as they stand in the text, in throwaway repositories under Git Bash, with a good commit, with none, and with a remote that moved before the push. Each block that changes a file was stopped before the change and run again. Not tested: the *Pause syncing* and resume commands (`systemctl`), `journalctl`, `pnpm test:data` on real damaged files (a fake `pnpm` stood in), and anything on the Pi.

Second round, the same way: *Unreadable progress file in a half-done rebase* with the move pasted twice and a tick stopped before its first rename; step 1 of *Restore a sync file* with the statuses 0, 2, 3 and 4; *Damaged file of the other profile* with the damage only on the Pi, and with the undo command after a stop; the copy step of *A tick that needs a person*. *Files of the other profile* and *Rebase conflict* were not run again as a whole, because their text did not change. `pi-tick-runbook-damage.test.ts` runs the recovery blocks in CI, with a fake `pnpm` in place of `pnpm test:data`.

## Plan Change Log

- After the independent review of PR #312: a dataset and a progress file of different versions are never published as a pair. The tick empties `completed` and keeps the pauses, with one rename for each file (E10, E11).
- After the review: a fresh dataset keeps its progress and report. With the progress of `master`, sync would skip entries that this dataset lacks. E6 now expects the files of the first commit, and E9 the fresh pair.

- Design Notes steps 3 and 4 changed places, and an index reset of the six sync files comes between them. `git restore` refuses an unmerged path also when the pathspec excludes it, so E3 failed. The reset comes after the replacement, because a next tick needs the unmerged entry.
- The acceptance criterion says that an absent file passes the gate. This is true only for `data/rare-jewels`: without `data/dataset.json`, `pnpm test:data` fails. The runbook limits the `git rm` to `rare-jewels`.
- The new tests are two files, `pi-tick-half-done-rebase.test.ts` and `pi-tick-damaged-rebase.test.ts`, with the setup in `half-done-rebase.ts`, because one file passes the line limit.
- *Restore a sync file* checks for a half-done rebase, because its `git checkout --` reads the index of the stopped rebase.

## Review Triage Log

### 2026-12-31 — Review pass
- lenses: seven, thorough set. Not run: `impeccable-design-review` (no web file). The must-discharge audit has zero findings. The intent auditor describes and does not judge; its divergences are in the rows of the other lenses.
- verdicts, by row: medium 9, low 24, false 1
- findings:
  - `[medium]` `[patch]` blind: a fresh dataset with the progress of `master` — the three files stay together.
  - `[low]` `[patch]` blind: the logged ids have no use in the runbook — *What a tick does* says when prices are only in that commit.
  - `[medium]` `[defer]` blind: a pause can be lost (E12) — ledger, for the owner.
  - `[medium]` `[patch]` blind: *Restore a sync file* step 1 has no pause check — added, with the copy aside.
  - `[low]` `[patch]` blind: edits of other files vanish without a trace — their diff is saved and named.
  - `[medium]` `[patch]` blind: an empty file is replaced without a message — a warning.
  - `[low]` `[patch]` blind: the copies stay in `.git` — the runbook says when to delete them. A tick never deletes one.
  - `[low]` `[reject]` blind: more disk work than needed — at most six small files after a power cut, and a flush of each is the point.
  - `[low]` `[reject]` blind: the version of `master` can be damaged too — a damaged commit is the case of *Restore a sync file*, and the deploy gate names it. The bad checkout copy is saved.
  - `[low]` `[patch]` blind: the restore on the PC checks one of three files — the check block of all six runs after it.
  - `[low]` `[patch]` blind: 20 commits can be too few — the text says to list more.
  - `[low]` `[patch]` blind: no way out for `crafting-bases` — undo command and the state to leave.
  - `[low]` `[patch]` blind: the exit 2 row is incomplete — completed. An unreadable `HEAD` is no refusal any more.
  - `[low]` `[patch]` blind: no test of the apply backend — added.
  - `[medium]` `[patch]` blind: the stop cases have one start state — the full list also runs in a conflict.
  - `[low]` `[patch]` blind: the plan contradicts the code — Design Notes corrected.
  - `[low]` `[patch]` blind: one ledger entry for two defects — split.
  - `[medium]` `[patch]` edge: new progress equal to an old blob is replaced — the first row covers it when the dataset is fresh.
  - `[medium]` `[patch]` edge: files of different versions — as the first row.
  - `[low]` `[patch]` edge: an empty file has no warning — as above.
  - `[low]` `[defer]` edge: an unmerged entry left by a stopped tick skips the refusal — needs three events in a row; in the ledger entry of the pause.
  - `[low]` `[defer]` edge: a tick by hand while sync runs — ledger.
  - `[low]` `[patch]` edge: `git am` on `master` — exit 2 before any change.
  - `[low]` `[patch]` edge: `git status` does not show the state directory when `HEAD` is on `master` — the runbook lists the directory.
  - `[low]` `[patch]` edge: no next step when the file is still bad — added.
  - `[low]` `[patch]` edge: no next step when the gate names another file — added.
  - `[low]` `[patch]` edge: guards with no test — tests added, or the guard removed.
  - `[low]` `[patch]` edge: claim about copy and warning is untrue for an empty file — as above.
  - `[medium]` `[patch]` gap: a lost object must stop the tick and not delete the file — test added.
  - `[low]` `[patch]` gap: no test ends a rebase with an empty file — three cases added.
  - `[medium]` `[patch]` gap: no test keeps fresh JSON in an unmerged path — added.
  - `[low]` `[patch]` gap, other: a damaged object counts as saved data — the content is compared. The normal steps have an older problem with such an object: ledger, high.
  - `[false]` `[reject]` gap, other: a blob that was only staged counts as saved — the next tick commits what a killed tick staged before it starts a rebase, so no rebase is in progress with such a blob.
  - `[low]` `[patch]` OCR, three findings: pause check, empty file, guards with no test — as above. The ledger audit asked for the entry of the pause: added.

### 2026-12-31 — Independent review of PR #312 at c3bcd2d

Its verdict: the design is sound, fix first. Each finding was checked against the code, and none was rejected.

- `[medium]` `[patch]` 1: a cut-off dataset beside newer progress, and a fresh dataset with the progress of `master` — `completed` is emptied and the pauses stay, in an order that a stop cannot break.
- `[medium]` `[patch]` 2: *Restore a sync file* can say "done" while publishing is stopped — only after status 0; the other statuses go to their procedures.
- `[low]` `[patch]` 3: a failed diff keeps the rebase open — a warning, and the tick goes on.
- `[low]` `[defer]` 4: files that a person staged are dropped — ledger.
- `[low]` `[patch]` 5: the deploy gate reads all six files — runbook.
- `[low]` `[patch]` 6: two procedures cannot be pasted again — each step now says what to do.
- `[low]` `[patch]` 7: statuses with no steps — *A tick that needs a person*, named in the messages, the exit table and *Leftovers*.
- `[low]` `[patch]` 8: a `head-name` of NUL bytes — read as an empty one.
- `[low]` `[patch]` 9: the damage can be only on the Pi — the test starts at the newest commit, and the runbook has the way out.
- `[low]` `[no change]` 10: the old script can come back once — a rollout step in the pull request.
- `[low]` `[defer]` 11: dataset and progress both cut off — added to the ledger entry of the pause, with PR #314.
- `[low]` `[patch]` 12: both state directories — quit until no rebase is left.
- `[low]` `[patch]` 13: test gaps — three cases, and the new runbook blocks run in `pi-tick-runbook-damage.test.ts`.
- Point 9: `core.fsync=all` for each git call of the tick. The ledger entry keeps only the object that is already empty.

## Design Notes

A blob that is in the object database is not new data: `git cat-file -e "$(git hash-object -- "$file")"`. Compare with the database and not with the index, because an interrupted checkout writes files before the index.

`leave_rebase`, called from `clear_leftovers` in place of the abort. Each step can run again, and none changes a kept file:

1. Refuse a `git am` and a rebase of another branch (exit 2). An empty or absent `head-name` is no refusal. Log the full ids of `master` and `HEAD`.
2. Classify each of the six files, before any change: absent, in git, unreadable, fresh. A fresh dataset keeps the readable progress and report beside it. An unreadable progress file that is not unmerged, while a fresh file exists: exit 2.
3. Copy an unreadable, non-empty file to a `mktemp` path in `.git`. Copy and not move, because sync starts from nothing when a file is absent.
4. Replace each file that is not kept by the version of `master`, through a temp file in `.git`, `sync` and `mv`. Before a dataset that is cut off or absent is replaced, empty the `completed` list of the fresh progress beside it. Beside a fresh dataset, write the progress of `master` with an empty list. When `master` does not have it, remove it.
5. `git reset --quiet refs/heads/master -- <the six>`: `git restore` refuses an unmerged path, also an excluded one.
6. Save the diff of other edited files in `.git`. When git cannot make it, warn and go on. Then `git restore --source=refs/heads/master --staged --worktree` for all but the six.
7. `git symbolic-ref HEAD refs/heads/master`, then `git reset --quiet` (index only; it also clears the state of a cherry-pick).
8. `sync`, then `git rebase --quit` until no rebase is left. Each call only removes one state directory. It is last, so an earlier stop repeats all steps.

Verified in a throwaway repository with git 2.45: steps 6 to 8 leave fresh files as they are, also with an unmerged index and with an empty state directory.

Residual: when a 429 write of the progress file alone is cut off, E12 applies and the pause can be lost. The former abort did the same. The ledger has it.

No agent browser list: no web, core, contracts or `data/` change, so the page cannot change.

## Verification

**Commands:**
- `pnpm exec vitest run --project root pi-tick` -- expected: pass (Windows skips the tick cases; run them in a temporary copy without the skip under Git Bash, then delete it)
- `pnpm exec eslint --max-warnings=0 test/pi-tick test/pi-tick.test.ts` -- expected: no finding
- `pnpm check` -- expected: pass

## Auto Run Result

Status: built

**Summary:** A tick that finds a half-done rebase moves git back to `master` around the sync files. A file whose content git does not have never leaves the checkout, so there is no save that a stop can strand, and each later tick can do the steps again.

**Files changed:** `ops/pi/tick.sh` (the fix), `test/pi-tick/` (four test files and their setup), `test/pi-tick.test.ts` (one case), `ops/pi/README.md` (one manual step removed, three parts added), `docs/stories/deferred-work.md` (one entry removed, six added).

**Review:** the triage log holds each finding. No high finding was patched.

**Follow-up review:** done; its findings are in the triage log. The unverified risk is the behaviour on the Pi with its own git version.

**Verification:** `pnpm check`, and the tick tests on Linux in the `Tests` run that the pull request names.
