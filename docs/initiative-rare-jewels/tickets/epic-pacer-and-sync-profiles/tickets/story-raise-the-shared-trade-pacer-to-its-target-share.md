---
id: 1
type: story
title: "Raise the shared trade pacer to its target share"
parent: epic-pacer-and-sync-profiles
covers: [E01-REQ-01, E01-REQ-02, E01-REQ-03]
okrs: [OKR-1]
invariants: [INV-7, INV-15]
context:
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md
  - packages/sync/src/trade/ledger.ts
  - packages/sync/src/trade/ledger.test.ts
  - packages/sync/src/trade/client/allowance-and-governor.test.ts
  - packages/sync/src/sync/wait-and-pacing.test.ts
  - test/no-hardcoded-rate-limits.test.ts
after: []
refined: true
hitl: false
risk: medium
---

# Raise the shared trade pacer to its target share

## Description

The `pnpm sync` session spreads its trade requests over each rate-limit bucket. The present rule in `spreadBeforeNext` divides the time by the free slots, so a steady session settles near half of each limit.

This story replaces that rule with the rule of `AD-45`. A fixed gap applies up to a threshold, and the present rule applies from the threshold up. The gap steps up at the threshold on purpose. The batch pacer, the penalty paths and the cold start stay as they are.

The faster pace also applies to a crafting-base session, because both sync profiles share the pacer.

## Requirements

- **E01-REQ-01 (OKR-1) — Gap below the threshold:** WHILE a bucket is below its threshold, `spreadBeforeNext` shall return the fixed gap of `AD-45` minus the elapsed time.
- **E01-REQ-01 — One constant:** `packages/sync/src/trade/ledger.ts` shall hold the target share as one named constant, `TARGET_UTILIZATION`.
- **E01-REQ-02 — Gap from the threshold up:** WHILE a bucket is not below its threshold, `spreadBeforeNext` shall return the free-slot gap minus the elapsed time.
- **E01-REQ-02 — One-hit bucket:** WHERE a bucket allows one hit, `spreadBeforeNext` shall use the free-slot gap.
- **E01-REQ-02 — Largest gap wins:** `spreadBeforeNext` shall return the largest delay over all buckets of the policy.
- **E01-REQ-03 — Safety paths unchanged:** The pacer shall keep its decision for a full bucket, a penalty, a cold start and an unknown policy.
- **E01-REQ-03 — No hard-coded limit:** The pacer shall read every hit count and every period from the response headers (price checker AD-8).

## Invariants & Boundaries

- Binding invariants:
  - `INV-7` (Trade limits hold across a switch)
  - `INV-15` (Crafting Bases and Advisor untouched)
- Touched files: `packages/sync/src/trade/ledger.ts`, `packages/sync/src/trade/ledger.test.ts`, `packages/sync/src/trade/client/allowance-and-governor.test.ts`, `packages/sync/src/sync/wait-and-pacing.test.ts`, and one new test file `packages/sync/src/trade/ledger.closed-loop.test.ts`.
- Must not change: `paceBeforeNext`, `evenIntervalMs`, `derivedYieldDelayMs`, the invalid-request threshold, and the cookie downgrade of price checker AD-30.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E01-REQ-01 | `300:21600`, `600:21600`, `1200:21600`, each at `used` 100, no elapsed time | Gaps of about 110.8 s, 55.4 s and 27.7 s | Vitest, `ledger.test.ts` |
| E01-REQ-01 | The same buckets with more elapsed time than the gap | Delay 0 | Vitest, `ledger.test.ts` |
| E01-REQ-02 | `5:10` at 3, `30:300` at 19, `600:21600` at 390 | The free-slot gap: 5 s, 27.3 s and 102.9 s | Vitest, `ledger.test.ts` |
| E01-REQ-02 | `600:21600` at 389, then at 390 | The gap steps up at 390 | Vitest, `ledger.test.ts` |
| E01-REQ-02 | `1:10` at 0 | 10 s, never `NaN` | Vitest, `ledger.test.ts` |
| E01-REQ-02 | Two buckets with different gaps | The larger gap, with its bucket in the decision | Vitest, `ledger.test.ts` |
| E01-REQ-01, E01-REQ-02, INV-7 | Closed loop with a sliding window for `300:21600`, `600:21600`, `1200:21600`, `30:300`, `15:60`, `5:10`, over at least three periods | `used` never reaches `hits`. The three six-hour buckets hold from 64% to 65% of their limit | Vitest, `ledger.closed-loop.test.ts` |
| E01-REQ-03 | A full bucket, an active penalty, no reading, an unknown policy | The same decision as `paceBeforeNext` | Vitest, `ledger.test.ts` |
| E01-REQ-01, INV-15 | The three `43_200` pins in `allowance-and-governor.test.ts`, the spread pins in `ledger.test.ts` and the waits in `wait-and-pacing.test.ts` | Each pin holds the new gap, derived in a comment-free expression from the bucket. The batch-pacer expectations do not change | Vitest, `sync` project |
| E01-REQ-03 | Source scan | No rate limit in source | Vitest, `test/no-hardcoded-rate-limits.test.ts` |

Verify: `pnpm exec vitest run --project sync ledger allowance-and-governor wait-and-pacing`, then `pnpm check`.

## References

- parent — docs/initiative-rare-jewels/tickets/epic-pacer-and-sync-profiles/epic-pacer-and-sync-profiles.md, Requirements
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md, AD-45
- architecture — docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md, AD-8, AD-30
- prd — docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md, OKR-1, CM-1, R-21

## Notes

- Decision: 2026-12-31, the owner lowered the target share of the trade pace from 88% to 65%. `AD-45` holds the reason and the rates. The numbers of the Verification table follow it. The plan and its record keep the numbers of the first build.
- Decision: 2026-12-31, the numbers of `AD-45` stand only in the Verification table, as test inputs.
- Assumption: PA-1. The OKR-1 bands use the modelled rates of `AD-45`. A change of the bands does not change this story.
