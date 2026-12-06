---
id: 1
type: story
title: "Local Data refreshes every hour and a day-old set marks its Badges stale"
parent: epic-stays-current
covers: [E04-REQ-01, E04-REQ-02, E04-REQ-03, E04-REQ-04, E04-REQ-07]
okrs: [OKR-3]
invariants: [INV-6, INV-16, INV-17]
context:
  - docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md
  - docs/initiative-augment-advisor/prd-2026-12-05/prd-augment-advisor.md
  - docs/domain/game-mechanics.md
after: ["2.4", "2.5"]
refined: true
hitl: true
risk: low
---

# Local Data refreshes every hour and a day-old set marks its Badges stale

## Description

AD-36's cadence and staleness clock on top of story 2.4's start-up fetch and swap: an hourly timer with conditional `GET`s and backoff, and a stale mark on the Badge past INV-17's bound. Advisor code only. The owner runs the Advisor for a day (E04-REQ-07).

## Requirements

- **E04-REQ-01 — Timer:** WHILE the Advisor runs, the shell shall start a refresh of the AD-36 set every hour, on a timer outside the tap path (INV-16, INV-6).
- **E04-REQ-01 — Conditional GET:** Each request shall send the `If-None-Match` of the last good copy, and a `304` shall count as that artifact unchanged (AD-36).
- **E04-REQ-01 — Swap:** WHEN a refresh yields a whole valid set with a change, the shell shall swap it in with story 2.4's whole-set swap and rebuild the indices.
- **E04-REQ-02 — Failure keeps data:** IF any request fails or an artifact does not validate, THEN the shell shall keep the current set and retry with backoff, never past the next hourly start.
- **E04-REQ-03 — Staleness clock:** WHEN a whole set validates, all `304`s included, the shell shall set and persist the last-successful-fetch time (AD-36).
- **E04-REQ-04 — Stale mark:** IF the last-successful-fetch time is more than 24 h before the tap, THEN the shell shall send the Badge its stale flag (INV-17, OQ-34).
- **E04-REQ-04 — Mark only:** The stale flag shall not change the Verdict or the cause (AD-36, AD-39).
- **E04-REQ-04 — Words:** The stale mark shall come from story 2.5's copy module (OQ-35).
- **E04-REQ-07 — Day run:** WHEN the owner runs the Advisor for a day, the log shall show hourly checks and no restart shall be needed.

## Invariants & Boundaries

- Binding invariants: `INV-6` (no network on the tap), `INV-16` (refresh interval), `INV-17` (stale mark).
- Must not change: the start-up order of story 2.4 (persisted set first, then fetch).
- Out of scope: a fetch on resume from sleep (spine *Explicitly deferred*); the *other league* cause (story 4.2).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E04-REQ-01 | fake clock: 3 h of running | three refreshes; no tap awaits one | Vitest, fake ports |
| E04-REQ-01 | fake HTTP: all six `304` | no swap; fetch time updated | Vitest |
| E04-REQ-01 | fake HTTP: `dataset.json` 200 changed, others `304` | one swap with the new dataset | Vitest |
| E04-REQ-02 | fake HTTP: network error, then success | the old set in use until success; retries with growing delay | Vitest, fake clock |
| E04-REQ-03, E04-REQ-04 | last good fetch 23 h 59 min ago; then 24 h 1 min | no stale flag; stale flag | Vitest, fake clock |
| E04-REQ-04 | a stale set and a sell pair | sell with the stale flag | Vitest |
| E04-REQ-03 | a restart after a good fetch | the persisted fetch time, not the start time | Vitest |
| E04-REQ-07 | the built executable for a day on the owner's PC | no restart; hourly lines in the log | owner |

Verify: the owner leaves the Advisor running for a day and reads the hourly checks in the log; a fake-clock test shows the stale flag after 24 h.

## References

- parent — docs/initiative-augment-advisor/tickets/epic-stays-current/epic-stays-current.md, Requirements
- architecture — docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md (AD-36, AD-42, Explicitly deferred)
- prd — docs/initiative-augment-advisor/prd-2026-12-05/prd-augment-advisor.md (INV-16, INV-17, OQ-34)

## Notes

- Assumption: the backoff doubles from one minute and stops at the next hourly start. AD-36 fixes only that a failure retries with backoff and keeps the set.
