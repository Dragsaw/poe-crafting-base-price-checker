---
id: 4
type: story
title: "Publish only the active profile from the sync host"
parent: epic-pacer-and-sync-profiles
covers: [E01-REQ-06, E01-REQ-07, E01-REQ-11, E01-REQ-12]
okrs: []
invariants: [INV-13, INV-15]
context:
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md
  - ops/pi/tick.sh
  - ops/pi/README.md
  - test/pi-tick.test.ts
  - test/pi-tick-sandbox.ts
  - .github/workflows/test.yml
  - packages/sync/src/chunk/run-chunk/data-paths.ts
  - test/hand-listed-coverage.test.ts
after: [2]
refined: true
hitl: false
risk: medium
---

# Publish only the active profile from the sync host

## Description

A timer on the sync host runs `ops/pi/tick.sh` every four hours. It commits a fixed list of files and refuses to run when any other file is dirty.

This story makes that list follow the active profile (`AD-46`, *Publish tick*, *Staging*, *Switch*). A wrong write to a frozen crafting-base file then stops the tick, and does not reach the published site.

The story also extends the runbook with the switch procedure, and makes CI run the gate when only a file in `ops/` changes. Nobody touches the real host in this story.

## Requirements

- **E01-REQ-06 — Owned files:** `ops/pi/tick.sh` shall own the three output files of the active profile and `data/currencies.json`.
- **E01-REQ-06 — Profile source:** `ops/pi/tick.sh` shall extract the `POE_SYNC_PROFILE` line from `.env` without sourcing the file.
- **E01-REQ-06 — Default and refusal:** IF the value is absent or blank, THEN the tick shall use `crafting-bases`.
- **E01-REQ-06 — Unknown profile:** IF the value is unknown, THEN the tick shall exit `2` before it changes any file.
- **E01-REQ-06 — Staging:** WHEN the tick commits, the tick shall stage each owned path that exists or that git tracks.
- **E01-REQ-06 — Same paths as the sync:** The owned list of each profile shall equal its output paths in the path map of `packages/sync`.
- **E01-REQ-07 — Drift guard:** IF another path is dirty or untracked, THEN the tick shall exit `3`, name the path and commit nothing.
- **E01-REQ-11 — Runbook:** `ops/pi/README.md` shall list the owned files of each profile and the switch steps of `AD-46`, in both directions.
- **E01-REQ-11 — Allowance in the runbook:** `ops/pi/README.md` shall describe the profile line and the limits line of `pnpm sync:auth-status`.
- **E01-REQ-12 — CI trigger:** WHEN a pull request changes a file in `ops/`, the `Tests` workflow shall run the complete gate.

## Invariants & Boundaries

- Binding invariants:
  - `INV-13` (Frozen crafting-base snapshot)
  - `INV-15` (Crafting Bases and Advisor untouched)
- Touched files: `ops/pi/tick.sh`, `ops/pi/README.md`, `test/pi-tick-sandbox.ts`, `.github/workflows/test.yml`, and four new test files in `test/pi-tick/`: `pi-tick-profiles.test.ts`, `pi-tick-owned-paths.test.ts`, `pi-tick-ci-filter.test.ts` and `pi-tick-runbook.test.ts`. In `test/pi-tick.test.ts`, only the name of one case changes. The review of the pull request adds one message in `ops/pi/set-poesessid.sh`, the omitted tick in AD-46, and the CI step in `AGENT-WORKFLOW.md`.
- Must not change: the systemd units, the order of the tick steps, the exit codes `2` to `6`, `packages/`, `data/`.
- Secret rule: the tick and its tests never print another line of `.env`. The tests write their own `.env` in the sandbox.
- Non-goal: a run on the real host. Story 3.3 does that.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E01-REQ-06, INV-13 | Sandbox with `rare-jewels` and changes in its three output files | One commit with only these files and the rates. Each root data file keeps its bytes | Vitest, `pi-tick-profiles.test.ts`, Linux |
| E01-REQ-06, INV-15 | Sandbox with no `.env`, a blank value, and `crafting-bases` | The present behaviour, with the four present files | Vitest, `pi-tick.test.ts` and `pi-tick-profiles.test.ts`, Linux |
| E01-REQ-06 | `.env` with a quoted value, a commented profile line, and a line that would run a command if sourced | The right profile. The command does not run | Vitest, `pi-tick-profiles.test.ts`, Linux |
| E01-REQ-06 | An unknown value | Exit `2`, no commit, no rates refresh | Vitest, `pi-tick-profiles.test.ts`, Linux |
| E01-REQ-06 | An owned file that git tracks is deleted, and an owned file that never existed | The deletion is committed. The missing file causes no error | Vitest, `pi-tick-profiles.test.ts`, Linux |
| E01-REQ-07, INV-13 | `rare-jewels` active and `data/dataset.json` dirty. Then the reverse | Exit `3`, the path in the output, no commit | Vitest, `pi-tick-profiles.test.ts`, Linux |
| E01-REQ-07 | `data/rare-jewels/tracked.json` dirty, under each profile | Exit `3`, no commit | Vitest, `pi-tick-profiles.test.ts`, Linux |
| E01-REQ-06 | The owned lists in `tick.sh` against the path map of `packages/sync` | Equal for both profiles | Vitest, `pi-tick-owned-paths.test.ts`, every platform |
| E01-REQ-11 | The runbook text | Owned files of both profiles, the four switch steps, the five status lines | Read by the reviewer |
| E01-REQ-12 | The pull request of this story | The `Tests` job runs `pnpm check` on Linux, and its last step names each test of the `pi-tick` files as passed, not skipped | CI log. `pnpm check` prints only a summary, so the workflow has an extra step for these tests |

Verify: `pnpm exec vitest run --project root pi-tick` on Linux, or the CI log of the pull request. Then `pnpm check`.

## References

- parent — docs/initiative-rare-jewels/tickets/epic-pacer-and-sync-profiles/epic-pacer-and-sync-profiles.md, Requirements
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md, AD-46
- architecture — docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md, AD-3
- ops — ops/pi/README.md, 3. Operate

## Notes

- Decision: 2026-12-31, `test/pi-tick.test.ts` skips itself on Windows, so a local pass on Windows proves nothing. The builder runs it in WSL or a Linux container if one is available. Otherwise the story stays in review until the `Tests` job of its pull request is green.
- The path map is in `packages/sync/src/rare-jewels/profile-selection.ts`, which story 1.2 adds. It takes the crafting-base paths from `CRAFTING_BASES_PROFILE.paths`. `pi-tick-owned-paths.test.ts` loads it with a computed `import()`, as `test/hand-listed-coverage.test.ts` does. A static import breaks the type check of the tools project.
- The new tests stand in their own folder, because `test/` already holds the maximum of 25 files.
- Assumption: exit `2` is the status for an unknown profile, because the tick already uses it for a wrong setup.
- Assumption: where `.env` holds the line twice, the last one counts, as Node reads the file.
- Story 1.2 made sync:auth-status print five lines and read both progress files. The runbook still says three lines and one file. An .env edit that only switches the profile also marks the last outcome with (before the last .env change).
- Story 1.2 also changed what a broken progress file does, and the runbook must say it:
  - `sync:auth-status` prints `unreadable <path>` in its hold-off line for each progress file that it cannot read.
  - A broken progress file of either profile stops the sync of both profiles.
  - The repair is to restore that file from git. A running session continues at its next poll if the file is of the other profile. If the file is of the active profile, the session can wait up to six hours, and a restart ends the wait.
- The tick must read `POE_SYNC_PROFILE` from `.env` as Node does. Node drops an inline comment and the spaces around an unquoted value. It keeps the spaces inside quotes, and the sync commands refuse a value with such spaces.
