---
title: 'gh-201: in-process ESLint tests load the repo config once per run'
type: bugfix
ticket: ''
created: '2026-11-29'
status: built
baseline_revision: 'c840066b6f70cf42c0ef3a11ce17eca9d747a637'
route: oneshot
route_source: auto
risk: low
review: quick
review_source: auto
lenses_ran: [quick, deferred-ledger-audit, must-discharge-audit, ocr-delegate]
review_loop_iteration: 0
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The pre-push gate runs the full `pnpm check`. When two checks run on the machine at once, `test/css-comment-run-lint.test.ts`, `test/core-purity-lint.test.ts` and `test/hand-listed-coverage.test.ts` hit their 20 s and 30 s limits. Each of these files runs in its own isolated worker. Each one cold-imports the plugin graph of `eslint.config.mjs` inside its first test body. That graph is about 3,200 modules, and two thirds of the load time is filesystem calls. The load took about 3 s alone and 14 to 17 s under two concurrent checks. A lint after the load takes milliseconds (GitHub issue #201, ledger entry dw-18ce9ef782; the owner decided to fix it).

**Approach:** Load the config once per run, and do not charge that load to a test's timeout. A shared helper owns one `LINT_FAST` ESLint instance. A dedicated Vitest project runs the three files in one reused worker (`isolate: false`, one worker), so later files find the plugin graph already loaded. Each file warms the instance in `beforeAll`, under one named timeout that is sized from measurement. The per-test limits then go back to the default.

**Success signal:** `pnpm check` passes 3 times when it runs alone. It also passes 2 times when two checks start at once in two separate worktrees. In the after-timings, only one of the three files pays a multi-second load.

</frozen-after-approval>

## Implementation Notes

The route is oneshot because the change is about 60 lines across five files and is mechanical once the cause is known. Measurements (Windows 11, 12 logical cores):

- **Cause.** The first `calculateConfigForFile` costs about 3,000 ms and loads about 3,200 modules. `@vitest/eslint-plugin`, `eslint-plugin-sonarjs` and `eslint-plugin-unicorn` take about 1 s each. In the CPU profile, `readFileUtf8`, `internalModuleStat`, `lstat` and `open` hold about 2 of the 3 s. The Node compile cache gave no gain. A later lint costs 3 to 240 ms.
- **`LINT_FAST` is safe to share.** `typeAwareBlock` sets no global ignores and no `max-lines`, so the `hand-listed-coverage` assertions (`isPathIgnored`, `max-lines` from the main block) do not depend on it. It must be set for all three files: in a shared process the config module is evaluated once, and a virtual probe file would then reach the project service.
- **`test/setup.ts` already supports reused workers.** Its guard state lives on `globalThis` (see `test/guard-reuse.test.ts`).
- **Files.** New: `test/repository-eslint.ts`, a memoized warm instance named under `unicorn/name-replacements`. Changed: the three test files and `vitest.config.ts`. The `root` project excludes the three files, and a new `eslint-config` project runs them.
- **Surprise.** Vitest 5 refuses projects that differ in `maxWorkers` and share a `sequence.groupOrder`. So `eslint-config` takes `groupOrder: 1` and runs after the other projects. That adds about 4 s of wall time to `pnpm test`. In exchange, the cold load runs after the busiest part of the suite.
- **Proof of sharing.** With a temporary timing log in the helper, a run of `--project=eslint-config` showed one warm-up of about 3,100 ms for all three files.
- **Same pattern elsewhere: none.** `tools/eslint-rules/*.test.ts` uses `RuleTester` and loads no config. `tools/lint-on-edit/lint-on-edit.e2e.test.ts` spawns the hook as a child process under a 90 s budget, and under load it took at most 7 s.
- **Timeout.** `WARM_UP_TIMEOUT_MS` is 60 s. After the fix, the single cold load took 3.1 s alone and 3.2 to 4.4 s under two concurrent checks. Before the fix, three loads contending under two checks took 13 to 17 s each. The ledger saw failures at about 28 to 32 s, but those were the 30 s limit firing, so the true worst case is unknown. 60 s is a wide margin over every measured load, not a multiple of a known worst case. The per-test 20 s and 30 s limits are removed, so each test is back to the default.
- **Unrelated flake.** One of four paired after-runs failed two tests in `packages/sync/src/shell-fetch.test.ts` on the 5 s default timeout. That file is slow under load before this change too. It is recorded in the ledger, not fixed here.

## Review Triage Log

Pass 1 (quick, deferred-ledger-audit, must-discharge-audit, ocr-delegate): 4 low, 0 false. The other three lenses had no findings.

- low, patched: the timeout comment called a cut-off sample (the 30 s limit firing) a measured worst case. The comment now cites this plan, and the Timeout note states what 60 s rests on.
- low, patched: the timeout comment narrated measurements, which breaks the AGENTS.md comment rule. It now cites this plan.
- low, patched: the `eslint-config` comment said Vitest groups the project by itself. It now says Vitest refuses a shared `groupOrder`, so the setting must stay.
- low, patched: a rejected warm-up stayed cached for the other files of the shared worker. `warmRepositoryEslint` now clears it on rejection.

## Verification

**Commands:**
- `pnpm exec vitest run --project=eslint-config --reporter=verbose` -- expected: all pass; exactly one file shows a multi-second warm-up.
- `pnpm check` 3 times alone, and 2 times with two concurrent checks in separate worktrees -- expected: all green.
