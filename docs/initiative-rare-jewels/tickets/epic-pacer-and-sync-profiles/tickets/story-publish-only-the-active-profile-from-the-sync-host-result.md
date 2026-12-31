---
title: 'Publish only the active profile from the sync host'
type: feature
ticket: '4'
created: '2026-12-31'
status: in-progress
baseline_revision: '83031819dd8da5301dfc885c84b345614a741260'
route: full
route_source: auto
risk: medium
review: ''
review_source: ''
lenses_ran: []
review_loop_iteration: 0
followup_review_recommended: false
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
- Nothing is deferred. The `.env.example` line of `POE_SYNC_PROFILE` is already in the ledger, from story 1.2.

## Plan Change Log

## Review Triage Log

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
