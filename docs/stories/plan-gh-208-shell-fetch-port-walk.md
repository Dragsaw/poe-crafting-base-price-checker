---
title: 'gh-208: shell-fetch tests draw a loopback port without walking the ephemeral range'
type: bugfix
ticket: ''
created: '2026-11-30'
status: built
baseline_revision: 'dd93695b593b3e61bede7ad4d34f5fdfd01937bb'
route: oneshot
route_source: auto
risk: low
review: quick
review_source: auto
lenses_ran: [quick, deferred-ledger-audit, must-discharge-audit, ocr-delegate]
review_loop_iteration: 0
followup_review_recommended: false
context: []
warnings: []
deferred: []
---

<intent-contract>

## Intent

**Problem:** Tests in `packages/sync/src/shell-fetch.test.ts` fail on the 5 s default timeout when two `pnpm check` runs share the machine (GitHub issue #208, ledger entry dw-a916c16e97). `startServer` calls `listen(0)` again until the port is above 10080, the highest WHATWG bad port. On this machine the TCP dynamic range is 1024–15000. Windows gives `listen(0)` ports almost in sequence from one cursor for the whole machine. When the cursor is low, the loop walks thousands of ports before it returns.

**Approach:** Keep `listen(0)`. Draw again only when the port is on the WHATWG bad-port list, which is the list the runtime `fetch` refuses. Cap the draws, and when the cap is hit, throw an error that names the ports drawn. Pin the predicate with a test.

</intent-contract>

## Implementation Notes

Oneshot: the change sits in one test file and is under 60 lines. No production code changes.

Measurements (Windows 11, 12 logical cores, `netsh int ipv4 show dynamicport tcp` gives start 1024, 13,977 ports). A copy of the file with timing marks showed these results:

- **Where the time goes.** In one solo run, `startServer` drew 2,524 ports, and one call took 1,190 ms. In another run it drew 4,134 ports. Under a concurrent `pnpm check` in a second worktree, 12 runs drew from 6 to 2,379 ports. One draw cost 0.75–1.5 ms under load and about 0.25 ms solo. The time from `send` to settle never exceeded 115 ms in any run. A walk from 1024 to 10081 is about 9,000 draws, which is 7–13 s under load.
- **Ledger evidence explained.** "The 100 ms `AbortSignal.timeout` did not reject and the loopback GET did not complete" happened because the test was still inside `startServer`. The request and its signal did not exist yet.
- **Before.** A `pnpm check` on `origin/master` in a second worktree ran while this worktree drew ports. It failed 3 tests of the file at 5,007–5,039 ms.
- **The list.** The runtime `fetch` (Node 24.22.1, bundled undici 7.30.1) was probed over all 65,535 ports. It refuses exactly the 82 ports of undici's `badPorts` (`lib/web/fetch/constants.js`). The test file copies that list. A test calls the real `fetch` against each listed port, so a port that leaves the runtime's list fails that test, which names the port. A port the runtime adds is not caught there. `startServer` would still draw it, and the request would fail with `fetch failed` (cause `bad port`).
- **Paired checks.** `pnpm check` on `9cef944` ran in this worktree and in a second worktree, started at the same time, for two rounds. All four were green (166–180 s).
- **Timeouts.** No timeout changed. The cause is the walk, not slow I/O.
- **Files.** `packages/sync/src/shell-fetch.test.ts` only: the bad-port set, `isFetchablePort`, a draw cap of 20 with an error that names the ports drawn, and two tests (the predicate, and the real `fetch` refusing each listed port).
- **After.** 50 runs ran while a second worktree looped `pnpm check`. Before each of 25 of them the cursor was forced to 1024–1098. All 50 runs were green, and the slowest test took 168 ms. Before, under the same protocol, 10 runs of the old file had their slowest test at 110–1,881 ms.

## Review Triage Log

### 2026-11-30 — Review pass
- verdicts: 5 findings — high 0, medium 0, low 4, false 1, maybe-false 0
- findings:
  - `[false]` `[reject]` quick: the ledger entry dw-a916c16e97 is still in `deferred-work.md` — AGENTS.md puts the removal in the last commit of the branch, and that commit comes after this review.
  - `[low]` `[patch]` quick: the drift test catches only a port that leaves the runtime's list, and the plan and commit message claimed more — the plan note now states the one direction it covers. Proving the other direction would take a real `fetch` on each drawn port, which adds a branch for a rare case.
  - `[low]` `[patch]` quick: the comment above `BAD_PORTS` narrates the old loop and cites the plan file — the comment now gives only the why.
  - `[low]` `[patch]` ocr-delegate: same comment finding — fixed by the same patch.
  - `[low]` `[patch]` ocr-delegate: the bad-port assertion did not name the failing port — the test now asserts that the list of ports not refused is `[]`. The lens's claim that MSW would record such a request is false: `test/setup.ts` `isNonRemote` passes loopback through.
- deferred-ledger-audit and must-discharge-audit had no findings.

## Verification

**Commands:**
- `pnpm exec vitest run --project=sync packages/sync/src/shell-fetch.test.ts` -- expected: all pass.
- The file run 50 times while a `pnpm check` runs in a second worktree, part of them right after the Windows port cursor is forced low (scratch `wrap-cursor.mjs`) -- expected: no failure, and at most a few draws per `startServer`.
- `pnpm check` twice, started at the same time in two worktrees -- expected: both green.

## Auto Run Result

Status: built

- **Change.** `startServer` in `packages/sync/src/shell-fetch.test.ts` draws `listen(0)` again only on the 82 WHATWG bad ports, not on every port up to 10080. It stops after 20 draws with an error that names the ports drawn. Two tests pin the predicate and check the list against the runtime `fetch`. No production code or timeout changed.
- **Files.** `packages/sync/src/shell-fetch.test.ts` (fix and tests). `docs/stories/plan-gh-208-shell-fetch-port-walk.md` (this plan). The ledger entry is removed in the last commit of the branch.
- **Review.** 4 low patched (comment wording, assertion names the port, coverage wording in the plan). 1 false rejected (ledger removal is in the last commit). Nothing deferred. Follow-up review recommended: false, because no high and no medium was patched.
- **Verification.** The file passes, 8 of 8. 50 runs under a looping `pnpm check` in a second worktree, 25 of them from a cursor forced to about 1024: all green, slowest test 168 ms (the old file under the same protocol: up to 1,881 ms). Two rounds of two `pnpm check` runs started at the same time in two worktrees: 4 of 4 green.
- **Residual risk.** A port that a future runtime adds to its bad-port list is not in `BAD_PORTS`, so `startServer` could draw it, and the request would then fail with `bad port`.
