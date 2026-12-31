---
title: 'Keep the prices that sync wrote after a half-done rebase'
type: bugfix
ticket: ''
created: '2026-12-31'
status: in-review
baseline_revision: '1fe175b78a6e1588606aba3a54f0fc64740f43fa'
route: full
route_source: auto
risk: high
review: thorough
review_source: auto
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment, deferred-ledger-audit, must-discharge-audit, ocr-delegate]
review_loop_iteration: 0
followup_review_recommended: false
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
| E10 | Half-written dataset or report | Not JSON, git does not have it | Copied to a unique path in `.git`, version of `master` restored | Warning names the path |
| E11 | Unreadable progress file, and a fresh sync file exists | It can hold a trade pause | Nothing changed | Exit 2, names the file and the runbook part |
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

## Plan Change Log

- Design Notes steps 3 and 4 changed places, and an index reset of the six sync files comes between them. `git restore` refuses an unmerged path also when the pathspec excludes it, so E3 failed. The reset comes after the replacement, because a next tick needs the unmerged entry.
- The acceptance criterion says that an absent file passes the gate. This is true only for `data/rare-jewels`: without `data/dataset.json`, `pnpm test:data` fails. The runbook limits the `git rm` to `rare-jewels`.
- The new tests are two files, `pi-tick-half-done-rebase.test.ts` and `pi-tick-damaged-rebase.test.ts`, with the setup in `half-done-rebase.ts`, because one file passes the line limit.
- *Restore a sync file* checks for a half-done rebase, because its `git checkout --` reads the index of the stopped rebase.

## Review Triage Log

## Design Notes

A blob that is in the object database is not new data: `git cat-file -e "$(git hash-object -- "$file")"`. Compare with the database and not with the index, because an interrupted checkout writes files before the index.

`leave_rebase`, called from `clear_leftovers` in place of the abort. Each step can run again, and none changes a kept file:

1. Read `head-name` of the state directory. A value other than empty or `refs/heads/master`: exit 2. Log the full ids of `master` and `HEAD`.
2. Classify each of the six files, before any change: absent; in git; unreadable (node `JSON.parse`; when node itself cannot answer, exit 2); fresh. An unreadable progress file that is not unmerged, while a fresh file exists: exit 2.
3. `git restore --source=refs/heads/master --staged --worktree -- . ':(exclude)<each of the six>'`. It also removes the files that only the remote's side has.
4. Each file that is not fresh: copy (not move, because sync starts from nothing when a file is absent) an unreadable non-empty one to a `mktemp` path in `.git`, then write the version of `master` through a temp file in `.git`, `sync`, and `mv`, so that a stop leaves no half file. When `master` does not have it, remove it.
5. `git symbolic-ref HEAD refs/heads/master`, then `git reset --quiet` (index only; it also clears the state of a cherry-pick).
6. `sync`, then `git rebase --quit`, which only removes the state directory. It is last, so an earlier stop repeats all steps.

Verified in a throwaway repository with git 2.45: steps 3, 5 and 6 leave fresh files as they are, also with an unmerged index and with an empty state directory.

Residual: when a 429 write of the progress file alone is cut off, E12 applies and the pause can be lost. The present abort does the same.

No agent browser list: no web, core, contracts or `data/` change, so the page cannot change.

## Verification

**Commands:**
- `pnpm exec vitest run --project root pi-tick` -- expected: pass (Windows skips the tick cases; run them in a temporary copy without the skip under Git Bash, then delete it)
- `pnpm exec eslint --max-warnings=0 test/pi-tick test/pi-tick.test.ts` -- expected: no finding
- `pnpm check` -- expected: pass
