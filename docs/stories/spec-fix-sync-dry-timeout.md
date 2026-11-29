---
title: 'Give the sync:dry write-guard test a measured timeout'
type: 'bugfix'
created: '2026-11-29'
status: 'done'
route: 'oneshot'
review_loop_iteration: 0
baseline_commit: 'ffe4d5ccc3fef03e1d114ada6f22895ef7ccdb25'
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** `packages/sync/src/dry-run/script.test.ts`, test `pnpm sync:dry > writes nothing to disk`, times out at the 5 s vitest default under the full `pnpm check` (the pre-push hook). It passes alone in about 2.6 s. It failed 4 times on master `ffe4d5c` on 2026-11-29, and it blocks every push. The test spawns `dry-run.ts` twice, one cold node process after the other, over the live `data/`. Each child does the full live composition and prints a report of about 5 MB.

**Approach:** Give this one test a 30 s timeout, the same as the sibling write guard in `packages/sync/src/dry-run.data.test.ts` (commit `fc0a713`), with a one-line comment that gives the why. The timeout is from measurement (see Implementation Notes). The work is real and grows with the live `data/`, so a hang is not the cause, and there is no defect to fix in `dry-run.ts`.

</frozen-after-approval>

## Implementation Notes

### Measurements (Windows 11, 12 logical cores, 2026-11-29, baseline `ffe4d5c`)

- An idle `node packages/sync/src/dry-run.ts` takes about 0.9 s, and `--bogus` takes 0.34 s. About 0.35 s is node start-up and the module graph. About 0.55 s is the composition and the 5.26 MB of stdout. The test makes two runs, so about 1.8 s idle.
- Stage B of `pnpm check` runs `test`, `test:data` and `build` at the same time. With that emulation and the JSON reporter, the test took 3,684 ms and 3,686 ms (two runs), so 1.3 s of headroom at most.
- With one more concurrent `pnpm test`, the load of a second worktree that pushes at the same time, the test failed at 5,015 ms and 5,020 ms (two runs). That reproduces the failure. With the timeout lifted (`--testTimeout=120000`), it took 10,199 ms and 8,111 ms. So 30 s gives about 3× headroom at that load.
- One unfixed `pnpm check` passed in 96 s. The flake needs the extra machine load.

### Decision

- The fix is a timeout, not a speed-up. The cost of each child is the real live composition, and it grows with `data/`: master's recent commits are all dataset syncs. Running the two children concurrently would not help when the cores are already saturated. A frozen-data copy is also wrong, because AGENT-WORKFLOW.md keeps the "writes nothing" snapshot guards on the live `data/`.
- Files changed: `packages/sync/src/dry-run/script.test.ts` (the options argument of one `it`). After review, also `packages/sync/src/dry-run.data.test.ts` (the `--at` test, which has the same cause) and one entry in `docs/stories/deferred-work.md`.

### Other CLI-spawning tests

- `tools/lint-on-edit/lint-on-edit.e2e.test.ts` reached 13 s under the doubled load. It already has `SLOW_MS` (90 s) on each `it`.
- `packages/sync/src/curation/check.script.test.ts` "writes nothing to disk over the committed data/" took 1.6 s under stage-B load. It has the same live-data spawn pattern but a smaller cost, so the risk is low for now.
- `.claude/skills/tracked-json/scripts/lookup.end-to-end.test.ts` took about 0.6 s for each test, so the risk is low. `fixtures-record` and `catalogue-refresh` took about 0.5 s.
- `packages/sync/src/dry-run.data.test.ts` `--at sets the clock explicitly…` spawns one child over the live `data/` with no timeout. After review it got the same 30 s timeout, because the cause is the same. Under the doubled load it took 4,093 ms and 5,803 ms.
- Under the doubled load, three in-process ESLint tests also failed at their 30 s timeouts: `test/css-comment-run-lint.test.ts`, `test/core-purity-lint.test.ts` and `test/hand-listed-coverage.test.ts`. That cause is different: ESLint runs inside the test, and no child process starts. That load is also beyond what one `pnpm check` makes, so these are not changed here. They are deferred to a human in `deferred-work.md`. Both `pnpm test` runs shared one worktree, so interference between them is not ruled out: in one run, `lint-on-edit.e2e` failed on a lint finding in its shared temporary file.

### After the fix

- Under the same doubled load, the patched `writes nothing to disk` passed at 10,333 ms and 9,784 ms. In `test:data`, the two-child test passed at 8,783 ms and 10,183 ms, and the `--at` test passed at 4,093 ms and 5,803 ms.
- Full `pnpm check` on commit `4cd8039`, three runs: all green, in 125.9 s, 128.5 s and 126.4 s.
- The four failures on master were seen in the pre-push hook. Their machine load is not recorded.

## Review Triage Log

- Blind: the comment says every `pnpm check` overruns. Verdict low, real. A lone `pnpm check` passed. Patched: the comment now names other test runs on the machine.
- Blind: the `--at` test in `dry-run.data.test.ts` has the same risk. Verdict medium, real. It took 5,803 ms under the doubled load. Patched with the same timeout.
- Blind + ledger audit: the in-process ESLint timeouts under doubled load have no ledger entry. Verdict maybe-false (medium if true). Interference between two runs in one worktree is not ruled out. Deferred with `retry_when: never — needs a human`.
- Blind + ledger audit: `check.script.test.ts` has no ledger entry. Verdict false. It took 1.6 s under stage-B load. No work is owed, only a mention.
- Blind: spawn the write guard once, not twice. Verdict low, rejected. It would drop the `--at` write guard from `pnpm test`, and this fix needs no change of coverage.
- Blind: share the 30 s constant across the two files. Verdict low, rejected. The files are in two vitest projects, and the sibling precedent (`fc0a713`) uses a literal.
- Blind: there is no evidence the fix works. Verdict real, done. See *After the fix*. The three green `pnpm check` runs are under *After the fix*.
- Blind: the load during the four failures is unknown. Verdict low, real. Noted under *After the fix*. The pre-push hook keeps no record of the load.
- OCR: no findings above Low.
