---
type: epic
title: "Shared pacer speedup and sync profile plumbing"
parent: initiative-rare-jewels
covers: [CAP-1]
okrs: [OKR-1, OKR-4]
invariants: [INV-7, INV-13, INV-14, INV-15]
sources:
  - docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md
companions:
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md
  - ops/pi/README.md
after: []
refined: true
risk: medium
---

# Shared pacer speedup and sync profile plumbing

## Description

Delivers PRD E01 (CAP-1): tunes `spreadBeforeNext` in `packages/sync/src/trade/ledger.ts` from 50% equilibrium to ~88% bucket-ceiling utilization (`AD-45`) and adds `POE_SYNC_PROFILE` path routing, shared `data/sync.lock` coexistence, and expanded `OWNED` drift-guard ownership in `ops/pi/tick.sh` (`AD-46`). Both stories touch disjoint files and can run in parallel.

## Outcome

The shared trade pacer sustains ~1.76× higher steady-state throughput across dynamic GGG buckets without violating hard windows, and the Pi publish tick switches cleanly between `crafting-bases` and `rare-jewels` while keeping root crafting-base snapshots untouched (OKR-1, OKR-4).

## OKRs

OKR-1 and OKR-4, as the initiative table states.

## Invariants

- **INV-7:** This epic shall enforce PRD INV-7 (`AD-8`, `AD-45`).
- **INV-13:** This epic shall enforce PRD INV-13 (`AD-44`, `AD-46`).
- **INV-14:** This epic shall enforce PRD INV-14 (`AD-7`, `AD-46`).
- **INV-15:** This epic shall enforce PRD INV-15 (`AD-44`, `AD-46`).

## Requirements

- **E01-REQ-01 (OKR-1) — Target utilization spread:** `spreadBeforeNext` shall target `TARGET_UTILIZATION = 0.88` below `Math.floor(limit.hits * 0.88)` for buckets with `limit.hits >= 2` (`AD-45`).
- **E01-REQ-02 — Cushion deceleration:** WHEN `used.hits` reaches the final 12% cushion or `limit.hits < 2`, `spreadBeforeNext` shall apply remaining-slot spread (`AD-45`).
- **E01-REQ-03 — Header and safety preservation:** The tuned pacer shall preserve `paceBeforeNext`, `evenIntervalMs`, `derivedYieldDelayMs`, `Retry-After` safety and `no-hardcoded-rate-limits` (`AD-8`, `AD-30`).
- **E01-REQ-04 — Profile resolution:** `sync` shall parse `POE_SYNC_PROFILE` as `'crafting-bases'` (default) or `'rare-jewels'` and exit `1` on any other value (`AD-46`).
- **E01-REQ-05 (OKR-4) — Isolated profile paths:** Profile path resolution shall map each profile to its own tracked, dataset, report and progress files beside shared `data/sync.lock` (`AD-46`).
- **E01-REQ-06 — Pi tick ownership:** `ops/pi/tick.sh` shall expand `OWNED` to both profiles' sync files and stage only existing owned paths (`AD-46`).
- **E01-REQ-07 — Drift guard:** IF an unowned tracked or untracked path is dirty, THEN `ops/pi/tick.sh` shall exit `3` without committing (`AD-46`).

## Story Coverage Matrix

| Story | Slice | Requirements covered | Binding invariants | OKRs |
| --- | --- | --- | --- | --- |
| 1.1 | Shared ~88% spread pacer tuning | E01-REQ-01, E01-REQ-02, E01-REQ-03 | INV-7, INV-15 | OKR-1 |
| 1.2 | `POE_SYNC_PROFILE` path map and Pi `tick.sh` coexistence | E01-REQ-04, E01-REQ-05, E01-REQ-06, E01-REQ-07 | INV-13, INV-14, INV-15 | OKR-4 |

## Done when

- Unit tests prove ~88% steady-state spread pacing across multiple dynamic bucket shapes and conservative deceleration inside the last 12% cushion (CM-1).
- `test/no-hardcoded-rate-limits.test.ts` and `test/pi-tick.test.ts` pass with both profile path sets covered.
- `pnpm check` passes with Crafting Bases and `packages/advisor` suites unchanged.

## Boundaries

- Non-goal: rare-jewels search body or rare-jewels pricing execution (owned by E03).
- Non-goal: adding a second systemd unit on the Pi (`AD-46`).
- Touch point: `packages/sync/src/trade/ledger.ts`, `packages/sync/src/rare-jewels/sync-profile.ts`, `ops/pi/tick.sh`, `ops/pi/README.md`.

## References

- prd — docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md, Epic map E01, OKR-1, OKR-4, CM-1
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md, AD-45, AD-46
- architecture — docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md, AD-7, AD-8, AD-30
- ops — ops/pi/tick.sh, ops/pi/README.md

## Notes

- Decision: 2026-12-30, stories 1.1 and 1.2 have no `after` and touch disjoint files so they can run in parallel alongside E02 story 2.1.
