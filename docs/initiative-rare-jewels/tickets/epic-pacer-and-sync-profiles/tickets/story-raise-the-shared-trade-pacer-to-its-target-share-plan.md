---
title: 'Raise the shared trade pacer to its target share'
type: feature
ticket: '1'
created: '2026-12-31'
status: built
baseline_revision: '825cf7908c21e66f636356a3fcaf642d3ec2ea07'
route: full
route_source: auto
risk: medium
review: thorough
review_source: auto
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment, deferred-ledger-audit, must-discharge-audit, ocr-delegate]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - docs/initiative-rare-jewels/tickets/epic-pacer-and-sync-profiles/tickets/story-raise-the-shared-trade-pacer-to-its-target-share.md
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md
  - packages/sync/src/trade/ledger.ts
  - packages/sync/src/trade/ledger.test.ts
  - packages/sync/src/trade/client/allowance-and-governor.test.ts
  - packages/sync/src/sync/wait-and-pacing.test.ts
  - test/no-hardcoded-rate-limits.test.ts
warnings: [oversized]
deferred: []
---

<intent-contract>

## Intent

**Traces:** E01-REQ-01, E01-REQ-02, E01-REQ-03, INV-7, INV-15, OKR-1

**Problem:** `spreadBeforeNext` divides each period by the free slots, so a steady `pnpm sync` session settles near half of each trade limit.

**Approach:** Replace the per-bucket gap with the rule of `AD-45` (rare-jewels spine): a fixed gap below the threshold, the present free-slot gap from the threshold up.

## Boundaries & Constraints

**Always:** INV-7, INV-15. Read each hit count and period from the response headers (price checker AD-8). Return the largest delay over all buckets of the policy. Keep the decision of `paceBeforeNext` for a full bucket, a penalty, a cold start and an unknown policy.

**Never:** Change `paceBeforeNext`, `evenIntervalMs`, `derivedYieldDelayMs`, the invalid-request threshold or the cookie downgrade of AD-30. No smoothing of the step at the threshold. No edit to a spine, the PRD, a ticket, `openwiki/` or `data/`. No profile work (stories 1.2 and 1.3).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E01-REQ-01 | Below threshold | `300:21600`, `600:21600`, `1200:21600`, each at used 100, no elapsed time | About 81.8 s, 40.9 s, 20.5 s | No error expected |
| E01-REQ-01 | Gap already served | Same buckets, more elapsed time than the gap | Delay 0 | No error expected |
| E01-REQ-02 | At the threshold | `5:10` at 4, `30:300` at 26, `600:21600` at 528 | 10 s, 75 s, 300 s | No error expected |
| E01-REQ-02 | Step | `600:21600` at 527, then 528 | Gap steps up at 528 | No error expected |
| E01-REQ-02 | One-hit bucket | `1:10` at 0 | 10 s, never `NaN` | No error expected |
| E01-REQ-02 | Two buckets | Different gaps | The larger gap, with its bucket in the decision | No error expected |
| E01-REQ-01, E01-REQ-02, INV-7 | Closed loop, sliding window, at least three periods | `300:21600`, `600:21600`, `1200:21600`, `30:300`, `15:60`, `5:10` | `used` never reaches `hits`. Six-hour buckets reach at least 85% | No error expected |
| E01-REQ-03 | Safety paths | Full bucket, active penalty, no reading, unknown policy | Same decision as `paceBeforeNext` | No error expected |

</intent-contract>

## Code Map

- `packages/sync/src/trade/ledger.ts` -- `spreadBeforeNext` holds the one expression to change (`spreadMs`), inside the loop that already skips a full or unread bucket. Its lead comment describes the old rule. Everything else in the file stays.
- `packages/sync/src/trade/client/pacing-state.ts` -- `laneDelayMs` rounds the decision up to whole milliseconds with `Math.ceil`. Read-only. Its callers therefore see `Math.ceil(gap)`.
- `packages/sync/src/trade/ledger.test.ts` -- spread pins from the "spread pacer" comment down (`43_200`, `33_200`, `21_600_000 / 599`). `ledgerFrom` and `searchLedger` build a ledger from headers: reuse them.
- `packages/sync/src/trade/client/allowance-and-governor.test.ts` -- three `43_200` pins and one `33_200`, plus an inline comment with the old arithmetic. The state is `1:10, 20:300, 100:21600`, so `600:21600` governs.
- `packages/sync/src/sync/wait-and-pacing.test.ts` -- `20_000` for `10:100` at 5 (twice), and `3334` / `10_000 / 2` for `5:10` with a comment on the old arithmetic. With the old readings (2 and 3 of 5) both waits become the fixed gap.
- `packages/sync/src/trade/ledger.closed-loop.test.ts` -- new.
- `packages/sync/src/dry-run.test.ts`, `packages/sync/src/sync-batch.test.ts` -- pin the batch pacer. Must pass unedited.

## Tasks & Acceptance

**Execution:**
- [x] `packages/sync/src/trade/ledger.ts` -- add the named constant `TARGET_UTILIZATION`, apply the AD-45 gap in `spreadBeforeNext`, and make the lead comment cite AD-45 -- the rule itself
- [x] `packages/sync/src/trade/ledger.test.ts` -- cover the matrix rows and move the old pins to the new gap -- unit proof
- [x] `packages/sync/src/trade/ledger.closed-loop.test.ts` -- drive `recordObservation` and `spreadBeforeNext` against a simulated sliding window for the six shapes -- proves share and safety together
- [x] `packages/sync/src/trade/client/allowance-and-governor.test.ts` -- move the pins -- the governor uses the new gap
- [x] `packages/sync/src/sync/wait-and-pacing.test.ts` -- move the pins -- the session uses the new gap

**Acceptance Criteria:**
- E01-REQ-01: `packages/sync/src/trade/ledger.ts` shall hold the target share as one named constant.
- E01-REQ-01, INV-15: Each moved pin shall be an expression derived from its bucket, with no comment that explains the arithmetic, and the batch-pacer expectations shall not change.
- E01-REQ-03: The source scan `test/no-hardcoded-rate-limits.test.ts` shall pass unedited.

## Implementation Notes

- One production expression changed in `spreadBeforeNext`. The one-hit bucket needs no branch, because its threshold is 0.
- Closed-loop shares measured on the real ledger: 85.9%, 87.0% and 87.5% on `300`, `600` and `1200:21600`. The highest `used` was 264, 528 and 1056.
- The test files that the story names were the only ones that failed under the new rule.
- Two fixtures changed with their pins (see Design Notes).

## Plan Change Log

## Review Triage Log

### 2026-12-31 — Review pass
- verdicts: 23 findings — high 0, medium 4, low 17, false 2, maybe-false 0
- findings:
  - `[low]` `[patch]` blind: the short-bucket share assertion cannot fail — split into a safety-only test with an honest title.
  - `[low]` `[reject]` blind: no closed loop with three buckets in one policy — a second bucket can only lengthen the gap, so no bucket fills sooner, and the story asks for one run for each shape.
  - `[low]` `[reject]` blind: no closed loop with foreign traffic — the step itself is pinned at 527 and 528, and a traffic simulator is new complexity that the story does not ask for.
  - `[medium]` `[patch]` blind: the governing bucket is always the last one in the largest-gap tests — added a case where `30:300` governs.
  - `[low]` `[patch]` blind: a full short bucket with a longer spread gap is untested — added the case. The largest delay wins, as before this change.
  - `[low]` `[patch]` blind: the 1 ms floor does not stop a hang — the loop now ends when `used` reaches `hits`.
  - `[medium]` `[patch]` blind: elapsed time is untested on the free-slot gap — added assertions at 528.
  - `[low]` `[patch]` blind: the lead comment lost the contract of the function — restored in two lines.
  - `[low]` `[patch]` blind: near comments describe the old rule — `PaceCause` fixed. `client.ts` and `compose-chunk.ts` keep "even spread", because price checker AD-8 names the mode so.
  - `[low]` `[reject]` blind: the readings of the session fixture are hard to follow — cosmetic, and the two asserted waits are distinct.
  - `[low]` `[reject]` blind: Code Map line contradicts the change — plan text only. Wording corrected.
  - `[low]` `[reject]` blind: the plan does not record the results — plan text only, filled at this step.
  - `[low]` `[reject]` blind: 87.0% against 86.9% in AD-45 — plan text only. Both are results of a model, with different sample windows.
  - `[low]` `[patch]` edge-case: "same decision as `paceBeforeNext`" does not hold for a short full bucket — same entry as the mixed-case test above.
  - `[medium]` `[patch]` verification-gap: elapsed time on the free-slot gap — same entry as above.
  - `[low]` `[patch]` verification-gap: `minShare: 0` cannot fail — same entry as above.
  - `[low]` `[patch]` intent: the equality tests do not separate the two readings of a full bucket — same entry as the mixed-case test.
  - `[low]` `[reject]` intent: a known policy with an unread bucket is untested — the skip is older code that this change does not touch.
  - `[medium]` `[patch]` intent: no larger spread gap in an earlier bucket — same entry as above.
  - `[low]` `[reject]` intent: closed loop runs each shape alone — same reasons as the two rejected closed-loop findings.
  - `[false]` `[reject]` intent: two tests changed their input — deliberate. With the old input the two expectations of each test become equal.
  - `[false]` `[reject]` intent: the source scan does not see a bare `0.88` — the share is not a rate limit, and AD-45 requires it as a constant.
  - `[low]` `[patch]` intent: "even" wording remains — same entry as the near comments.

## Design Notes

A test writes the target share as its own literal (`0.88`), and does not import `TARGET_UTILIZATION`. A changed constant then fails the tests.

The closed loop sends a request, counts the requests inside the last period (the new one included), gives that count to the ledger as the `-State` header, asks for the delay, and advances the clock by the delay rounded up, as `laneDelayMs` does. The share is the count in the complete periods after the first one, divided by the limit. A model of this loop gave 85.9%, 87.0% and 87.5% on the six-hour buckets.

Two pins would lose their meaning if only the number moved, because both of their readings fall below the threshold. Change the fixture state so that the two expectations stay different:
- `ledger.test.ts`, "lets a later State reading ... override the ledger": put the later `600:21600` reading at or above 528.
- `wait-and-pacing.test.ts`, "spreads the fetch inside the lock ...": shift the readings so that the pre-wait reads below the threshold of `5:10` and the fetch inside the lock reads 4 of 5.

If the closed loop gives less than 85% on a six-hour bucket, stop and report it. Do not tune the share or the assertion.

The plan needs no agent browser list: the change is only in `packages/sync/` and `docs/`, and the page imports neither.

## Verification

**Commands:**
- `pnpm exec vitest run --project sync ledger allowance-and-governor wait-and-pacing` -- expected: all pass
- `pnpm exec vitest run --project sync` -- expected: all pass, with no edit to a test file outside the task list
- `pnpm exec vitest run --project root no-hardcoded-rate-limits` -- expected: all pass
- `pnpm check` -- expected: exit 0

## Auto Run Result

Status: built

**Summary:** `spreadBeforeNext` applies the AD-45 rule. Below the threshold the gap is fixed. From the threshold up, the gap comes from the free slots. The batch pacer, the penalty paths and the cold start are unchanged.

**Files changed:**
- `packages/sync/src/trade/ledger.ts` -- the rule and `TARGET_UTILIZATION`
- `packages/sync/src/trade/ledger.test.ts` -- matrix rows and moved pins
- `packages/sync/src/trade/ledger.closed-loop.test.ts` -- new closed-loop test
- `packages/sync/src/trade/client/allowance-and-governor.test.ts` -- moved pins
- `packages/sync/src/sync/wait-and-pacing.test.ts` -- moved pins and one shifted fixture

**Review:** seven lenses, 23 findings. Patched entries: 2 medium and 5 low. Deferred: none. The Review Triage Log gives the reason for each rejected finding.

**Follow-up review:** not recommended. Two medium entries were patched, both missing tests, and no unverified risk remains from them.

**Verification:** `sync` project 970 of 970, the rate-limit source scan 2 of 2, `pnpm check` 8 of 8.

**Agent browser checks:** none apply. The diff touches only `packages/sync/` and `docs/`.

**Residual risks:** the shares come from a simulation with no other traffic. Story 3.3 measures the live pace. `300:21600` clears the 85% floor by 0.9 of a point.
