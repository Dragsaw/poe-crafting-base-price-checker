---
title: 'Publish only the active profile from the sync host'
type: feature
ticket: '4'
created: '2026-12-31'
status: built
baseline_revision: '83031819dd8da5301dfc885c84b345614a741260'
route: full
route_source: auto
risk: medium
review: thorough
review_source: auto
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment, deferred-ledger-audit, ocr-delegate]
review_loop_iteration: 0
followup_review_recommended: true
context:
  - docs/initiative-rare-jewels/tickets/epic-pacer-and-sync-profiles/tickets/story-publish-only-the-active-profile-from-the-sync-host.md
  - ops/pi/tick.sh
  - ops/pi/README.md
  - ops/pi/poe-sync.service
  - ops/pi/poe-sync-tick.service
  - test/pi-tick.test.ts
  - test/pi-tick-sandbox.ts
  - .github/workflows/test.yml
  - packages/sync/src/rare-jewels/profile-selection.ts
  - packages/sync/src/auth-status/auth-status.ts
  - packages/sync/src/auth-status/search-limits.ts
warnings: [oversized]
deferred: []
---

<intent-contract>

## Intent

**Traces:** E01-REQ-06, E01-REQ-07, E01-REQ-11, E01-REQ-12, INV-13, INV-15

**Problem:** The publish tick owns a fixed list of crafting-base files. Under `rare-jewels` it would refuse the new output, and it would publish a wrong write to a frozen file. CI also skips the gate when only `ops/` changes.

**Approach:** The tick reads `POE_SYNC_PROFILE` from `.env` and owns the three output files of that profile and the rates. The runbook gets the switch steps, and CI runs the gate, and shows the tick tests, for a change in `ops/`.

## Boundaries & Constraints

**Always:** INV-13, INV-15. With no `.env`, no profile line or a blank value, the tick has the same owned files, steps, output lines and exit codes as before. The tick and its tests never print a value of `.env`, also not in a refusal. The tick takes the value that Node's `.env` parser gives, and accepts exactly the values that `parseSyncProfileName` accepts.

**Never:** Change the systemd units, the order of the present tick steps, the meaning of exit codes `2` to `6`, `packages/`, `data/`, `.env`, `.env.example`, `docs/stories/sprint-status.yaml`. Do not read `.env` of this checkout. Do not connect to the sync host, and do not run the tick outside the sandbox. Do not add the rare-jewels descriptor (story 3.2). The host run belongs to story 3.3.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E01-REQ-06, INV-13 | Rare jewels | `rare-jewels`, its three outputs changed, some for the first time | One commit with only these files and the rates. Each root data file keeps its bytes | No error expected |
| E01-REQ-06, INV-15 | Default | No `.env`, other lines only, blank value, spaces in quotes, `crafting-bases` | Commit of the four present files | No error expected |
| E01-REQ-06 | Forms of the line | Quoted, inline comment, spaces around an unquoted value, CRLF, no final newline, a commented line, two lines (last counts), a line that runs a command if sourced | The value Node reads. The command does not run | No error expected |
| E01-REQ-06 | Unknown value | `x`, `Rare-Jewels`, `" rare-jewels"`, with a stale `index.lock` and a changed owned file | Exit `2`, allowed values named, the value not printed, the lock still there, no commit, no refresh | Refusal |
| E01-REQ-06 | Node quirks | A spaces-only value that takes the next line as its value. A profile line inside a quoted value of more than one line | The first: exit `2`, the next line not printed. The second: the default | Refusal, or no error |
| E01-REQ-06 | Deleted and absent | A tracked owned file deleted, an owned file that never existed | The deletion is committed | No error expected |
| E01-REQ-07, INV-13 | Other profile dirty | `rare-jewels` with `data/dataset.json` dirty. `crafting-bases` with `data/rare-jewels/dataset.json` untracked | Exit `3`, the path in the output, no commit | Refusal |
| E01-REQ-07 | Tracked list dirty | `data/rare-jewels/tracked.json` dirty, under each profile | Exit `3`, no commit | Refusal |
| E01-REQ-06 | Path map | The lists in `tick.sh` against `SYNC_PROFILE_PATHS` | Equal for every profile of the map, on every platform | No error expected |
| E01-REQ-06, INV-15 | Script replaced by its own pull | The tick runs from the Pi clone. The pull brings a longer `tick.sh` that starts and ends with a command that leaves a mark | Exit `0`, pushed, no mark. The new script is in the checkout | No error expected |

</intent-contract>

## Code Map

- `ops/pi/tick.sh` -- `OWNED` is a top-level constant used by `is_owned` and `commit_owned`. `clear_leftovers` deletes files, so the profile step comes before it, after the work-tree check. `set -Eeuo pipefail` and the ERR trap are on.
- `packages/sync/src/rare-jewels/profile-selection.ts` -- `SYNC_PROFILE_PATHS`; outputs are `dataset`, `report`, `progress` (not `tracked`, not `lock`). Read only.
- `test/pi-tick.test.ts` -- 294 of the 300 lines that ESLint allows, so it takes no new cases. Keep its expectations unchanged.
- `test/pi-tick-sandbox.ts` -- `seedTickRepos(sandbox, seeded)` makes only `data/`. `.gitignore` of the sandbox covers `.env`. `writeLine` adds a newline. The real `node` is on PATH; `pnpm` is fake.
- `test/hand-listed-coverage.test.ts` -- `loadEslintConfig` shows the computed `import()` that keeps package types out of the tools project.
- `vitest.config.ts`, `tsconfig.tools.json`, `eslint.config.mjs`, `knip.json` -- already cover `test/**`. No edit.
- `test/` is at its cap of 25 files, so new tests go into `test/pi-tick/`.
- `.github/workflows/test.yml` -- `pnpm check` prints only a summary, so its log cannot show the tick tests.

## Tasks & Acceptance

**Execution:**
- [x] `ops/pi/tick.sh` -- read the profile, select the owned list, stage each path that exists or is tracked -- E01-REQ-06, E01-REQ-07
- [x] `test/pi-tick-sandbox.ts` -- create parent directories of seeded files -- nested outputs
- [x] `test/pi-tick/pi-tick-profiles.test.ts` -- the Linux rows of the matrix, skipped on Windows as `pi-tick.test.ts` is -- proof
- [x] `test/pi-tick/pi-tick-owned-paths.test.ts` -- the path map row -- every platform
- [x] `.github/workflows/test.yml` -- `ops/**` in the filter, header comment, and a last step with the same `if` that runs the `pi-tick` tests of the `root` project with a reporter that names each test -- E01-REQ-12
- [x] `ops/pi/README.md` -- see Design Notes -- E01-REQ-11
- [x] the story file -- correct the touched files and check methods: the profile cases stand in `pi-tick-profiles.test.ts`, and CI needs the extra step -- the ticket stays true

**Acceptance Criteria:**
- E01-REQ-11: The runbook shall list the owned files of each profile and the four switch steps in both directions.
- E01-REQ-11: The runbook shall describe the five lines of `pnpm sync:auth-status`.
- E01-REQ-12: WHEN a pull request changes a file in `ops/`, the `Tests` workflow shall run `pnpm check` and print the name and result of each tick test.
- INV-15: Every case of `test/pi-tick.test.ts` shall pass on Linux with no edit to that file.

## Implementation Notes

- `test/pi-tick/pi-tick-profiles.test.ts` holds the profile cases, because `test/pi-tick.test.ts` has 294 of the 300 lines that ESLint allows. The story file is corrected.
- `pnpm check` prints only a summary in the CI log, so `test.yml` has one more step that names each tick test.
- The planned recovery for an omitted switch tick is not enough when the service already wrote files under the new profile: the tick of the old profile then exits `3` too. The runbook has one more step for that case.
- No acceptance edit in `sprint-status.yaml`: its `1-4-` key belongs to an older crafting-base story.
- The `.env.example` line of `POE_SYNC_PROFILE` is already in the ledger, from story 1.2. The review added three ledger entries: other files that the path filter misses, a live-data check of the rare-jewels output, and a permanent test of the *Rebase conflict* block.
- Guard check (review brief, rule 4), with the Linux cases run under Git Bash without their skip: each of these changes made at least one test fail. An unknown value falls back to crafting bases. The profile is read after `clear_leftovers`. A read failure is ignored. The drift guard is off. The staging condition is always true, or tests existence only. One list has a wrong path. No new file is one that a person maintains.
- `tools/**/*.json` in the path filter is a request of the coordinator, from the E02 retrospective.

## Plan Change Log

## Review Triage Log

### 2026-12-31 — Review pass
- verdicts: 28 findings — high 0, medium 15, low 9, false 4, maybe-false 0
- findings:
  - `[medium]` `[patch]` blind: the rebase recovery drops unpublished files of the other profile — the block now keeps the changed sync files of both profiles.
  - `[medium]` `[patch]` blind: a pasted `out=data` loses jewel data — same entry; the block has no directory to choose.
  - `[medium]` `[patch]` blind: a switch has no rule for statuses 4 to 6, and the recovery resumes the old profile — step 2 now covers them.
  - `[medium]` `[patch]` blind: `git checkout` restores fail for files that were never committed — the case is added, with a warning about the pause in the progress file.
  - `[low]` `[patch]` blind: restore commands need `$out` of an earlier shell — a placeholder replaces it.
  - `[medium]` `[patch]` blind: no gate reads the rare-jewels dataset — the claim is limited to `data/dataset.json`, and the missing check is in the ledger.
  - `[low]` `[patch]` blind: a variable in the unit environment would win for the service only — the runbook says to set it only in `.env`.
  - `[low]` `[patch]` blind: the read failure hides its cause — `2>/dev/null` removed.
  - `[low]` `[reject]` blind: the self-replacement test passes whatever the structure of `tick.sh` — true. It is kept, because it shows that git replaces the file, which is the question for the first deployment.
  - `[medium]` `[patch]` blind: no test goes through a switch or the hand commit — three cases added.
  - `[medium]` `[patch]` blind: the CI step is green when each tick test is skipped — the step now fails on a skip.
  - `[low]` `[reject]` blind: a story note is out of date, and the first-run checklist has no profile item — the note is the instruction that this change carries out, and story 3.3 owns the first run.
  - `[medium]` `[patch]` edge-case: restore of a file that was never committed — same entry as the blind finding.
  - `[medium]` `[patch]` edge-case: the reset drops the other profile — same entry as the blind finding.
  - `[medium]` `[patch]` edge-case: the recovery block pasted without an edit — same entry as the blind finding.
  - `[low]` `[reject]` edge-case: the last CI step does not run after an earlier failure — the job is red then, and `pnpm check` prints the output of a failed test.
  - `[medium]` `[patch]` verification-gap: no test covers the path filter — `pi-tick-ci-filter.test.ts` added.
  - `[medium]` `[patch]` verification-gap: restore of a file that was never committed — same entry as the blind finding.
  - `[low]` `[reject]` intent 3.1: a host with `.env` and no working `node` now exits `2` — `poe-sync` and `pnpm` need the same `node`, so such a host cannot sync or push fresh data. The next tick tries again.
  - `[medium]` `[patch]` intent 3.2: the CI step does not fail on a skip — same entry as the blind finding.
  - `[low]` `[patch]` intent 3.3: this pull request cannot show the filter entry alone — same entry as the verification-gap finding.
  - `[false]` `[reject]` intent 3.4: the path-map test does not cover the `case` — the Linux cases do, and the mutation of a list fails both.
  - `[low]` `[patch]` intent 3.5: the process environment is ignored — same entry as the blind finding.
  - `[false]` `[reject]` intent 3.6: no run on the real host — the story excludes it.
  - `[false]` `[reject]` intent 3.7: the story text changed — small corrections, named in the pull request.
  - `[false]` `[reject]` intent 3.8: content beyond the story — the coordinator asked for the self-replacement answer, and the hand commit closes a real dead end.
  - `[medium]` `[patch]` ocr: the reset drops the other profile — same entry as the blind finding.
  - `[medium]` `[patch]` ocr: restore of a file that was never committed — same entry as the blind finding.
- lenses with zero findings: deferred-ledger-audit. Not run: `impeccable-design-review` (no web file) and `must-discharge-audit` (an initiative ticket has no epic context).
- found during triage: the path filter also misses CSS, HTML, fixture and other files. Ledger entry added.

### 2026-12-31 — Independent review of PR #307 (depth high)
- verdict: fix first. 10 findings — high 1, medium 6, low 3. All are confirmed against the files and patched. The decisions are working defaults of the coordinator, not owner decisions.
- findings:
  - `[high]` `[patch]` F1: the recovery aborts a rebase before it saves — it now first saves each sync file that was written after the rebase stopped, except unmerged files.
  - `[medium]` `[patch]` F2: the tick and the resume share a block — separate steps, resume only after status 0.
  - `[medium]` `[patch]` F3: the restore of a committed bad file fails for the inactive profile — *Restore a sync file* does that case on the PC.
  - `[medium]` `[patch]` F4: the hand commit accepts a wrong write — *Files of the other profile* decides from the session log, and a forgotten tick keeps the new profile.
  - `[medium]` `[patch]` F5: a rebuild can start with the wrong profile — step 14 of *Provision*, and the message of `set-poesessid.sh`.
  - `[medium]` `[patch]` F6: an older progress file can lack a pause — one shared *Check the pause times*, cited from each place that replaces the file.
  - `[medium]` `[patch]` F7: no test runs the block — `pi-tick-runbook.test.ts` extracts it from the runbook, and the old case has a true name.
  - `[low]` `[patch]` F8: the filter test stops at a comment — it reads line by line, with both quote styles.
  - `[low]` `[patch]` F9: spaces after `=` — the runbook says "nothing at all".
  - `[low]` `[patch]` F10: good untracked files are deleted, and a comment is too narrow — the files move aside, and the comment names each file in `ops/`.
- mutation check, under Git Bash: without `data/rare-jewels` in the loop, without the copy back after the abort, without the unmerged check, and without `set -e`, a case of `pi-tick-runbook.test.ts` fails each time.
- each other changed procedure was run as written in throwaway repositories, with a fake `journalctl` and `pnpm`.
- ledger: the entry for the untested block is removed. Entries added for the loss in `clear_leftovers` and for the `deactivating` state.

### 2026-12-31 — Recheck of PR #307 at `00c18e8`
- verdict: F1 to F10 are closed. 7 findings — medium 2, low 5. All are confirmed against the files and patched in `ops/pi/README.md` and its test.
- findings:
  - `[medium]` `[patch]` N1: a stopped recovery that runs again loses the files — one fixed directory in `$HOME`, a refusal while it exists, and *Finish a stopped recovery* for each place of a stop.
  - `[medium]` `[patch]` N2: a short session log makes unpublished output look like a wrong write — the age of the log is checked first, a run that names no profile counts as "not sure", and the files are copied aside before a checkout.
  - `[low]` `[patch]` N3: the restore drops good files — *Copy the sync files aside* comes first.
  - `[low]` `[patch]` N4: untracked files block the abort — they are saved, then removed before the abort.
  - `[low]` `[patch]` N5: later local commits are hard to find — the block prints the commit id after the abort.
  - `[low]` `[patch]` N6: no test for the save of all three files — case added.
  - `[low]` `[patch]` N7: two wrong texts — corrected.
- rule applied to each procedure: no step deletes or replaces a sync file that is not saved outside the checkout. It also changed the way to keep the remote's data, *Pause syncing* and *Leftovers*.
- guard check, under Git Bash: without the refusal, the removal of untracked files, the save of all three files, the commit id, the `recovered` mark, or the removal or the copy back in the finish block, a case fails each time.
- not tested: each `journalctl` and `systemctl` command on a real host.

## Design Notes

- **Reading the value.** Use `parseEnv` of `node:util` in a short `node -e` script, in place of a Bash parser. It is the parser behind `--env-file`, so the tick cannot differ from the service. Node is on the host: `poe-sync.service` and `pnpm` need it. Skip the call when `.env` does not exist. Print `JSON.stringify` of the value, so that `$(...)` cannot drop a final newline, and match the JSON text in Bash. The blank rule is `value.trim() === ''`, as in `parseSyncProfileName`. If Node fails, exit `2`.
- **Lists.** Two literal arrays, one for each profile, each on one line, so that the test can read them as text. The rates come from `RATES`.
- **Path map test.** Drive it from the keys of `SYNC_PROFILE_PATHS`, so that a third profile fails it. Compare as sets.
- **Runbook.** *Switch the profile* in *3. Operate*: (1) *Pause syncing*, (2) *Tick by hand* and check exit `0`, (3) **HUMAN** edits the profile line in `.env`, (4) resume. Not *Tick now*, because its `ExecStopPost` starts the service under the old profile. State both directions, no spaces after `=`, the recovery when step 2 was omitted (exit `3`: set the old profile back, tick, switch again), and that a build that cannot sync the profile exits `1` and restarts each minute. Update each place that says three sync files, four tick-owned files or three status lines: *Nobody curates*, *What a tick does*, *PC hand-off*, exit status `2`, both recoveries, *Check the session cookie*. Say what the story notes ask about a broken progress file and about `(before the last .env change)`.
- A comment states only a non-obvious why, in at most three lines (AGENTS.md).

No agent browser list: no web, core, contracts or data file changes, so the page cannot change.

## Verification

**Commands:**
- `pnpm exec vitest run --project root pi-tick` -- expected: the path map test passes; on Windows the others skip
- `pnpm check` -- expected: pass
- The `Tests` job of a draft pull request, before the review pass -- expected: green, and its log names each `pi-tick` test as passed, none skipped

## Auto Run Result

Status: built

**Summary:** The publish tick reads `POE_SYNC_PROFILE` from `.env` with the parser of Node, and owns the three output files of that profile and the rates. The runbook has the switch in both directions and recoveries for both profiles. CI runs the gate for a change in `ops/`, and fails when a tick test is skipped.

**Files changed:**
- `ops/pi/tick.sh` -- profile, owned list, staging of each path that exists or is tracked
- `ops/pi/README.md` -- owned files, switch, five status lines, recoveries for both profiles
- `.github/workflows/test.yml` -- `ops/**` and `tools/**/*.json` in the filter, a step that names the tick tests and refuses a skip
- `test/pi-tick/` -- profile cases, path map, CI filter; `test/pi-tick-sandbox.ts` -- nested seed files
- `docs/` -- story corrections, three ledger entries

**Review:** 28 findings of six lenses. The triage log holds each finding with its reason. Patched at medium: the rebase recovery, the restore of an untracked file, the statuses of a switch, the claim about the deploy check, the switch tests, the skip guard and the filter test. The rest of the patches are low. Deferred to the ledger: other files that the path filter misses, a live-data check of the rare-jewels output, and a permanent test of the *Rebase conflict* block, which the review of the pull request then added.

**Follow-up review:** done on PR #307. The triage log holds its findings.

**Verification:** The first `Tests` run of PR #307 on Linux: `Test Files 3 passed (3)`, `Tests 55 passed (55)`, none skipped, `check: 8 passed, 0 failed`. The pull request names the run of the final commit. Each new guard was disabled once, and a test failed each time.

**Residual risks:**
- A host whose `node` cannot read `.env` now exits `2` in place of a push. Such a host cannot sync either.
- The switch on the real host is untested until story 3.3.
