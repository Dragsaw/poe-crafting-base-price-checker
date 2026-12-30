---
id: 1
type: story
title: "Tune shared spread pacer to 88 percent utilization"
parent: epic-pacer-and-sync-profiles
covers: [E01-REQ-01, E01-REQ-02, E01-REQ-03]
okrs: [OKR-1]
invariants: [INV-7, INV-15]
context:
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md
  - packages/sync/src/trade/ledger.ts
  - packages/sync/src/trade/ledger.test.ts
  - packages/sync/src/sync/wait-and-pacing.test.ts
  - test/no-hardcoded-rate-limits.test.ts
after: []
refined: true
hitl: false
risk: medium
---

# Tune shared spread pacer to 88 percent utilization

## Description

Implements `AD-45` inside `packages/sync/src/trade/ledger.ts`: replaces the 50% equilibrium remaining-slot formula in `spreadBeforeNext` with a piecewise ~88% utilization target plus a final 12% deceleration cushion. Touches only `packages/sync/src/trade/ledger.ts` and pacing unit tests (`packages/sync/src/trade/ledger.test.ts`, plus `packages/sync/src/sync/wait-and-pacing.test.ts` where spread numbers are asserted). Leaves root crafting-base data files and `packages/advisor` untouched.

## Requirements

- **E01-REQ-01 — Utilization constant:** `packages/sync/src/trade/ledger.ts` shall define `TARGET_UTILIZATION = 0.88` without hardcoding any GGG policy, rule name or bucket limit (`AD-8`, `AD-45`).
- **E01-REQ-01 — Steady-state gap:** WHEN `limit.hits >= 2` and `used.hits < Math.floor(limit.hits * 0.88)`, `spreadBeforeNext` shall compute `(limit.seconds * 1000) / (limit.hits * 0.88) - elapsedMs` (`AD-45`).
- **E01-REQ-02 — Cushion fallback:** WHEN `used.hits >= Math.floor(limit.hits * 0.88)` or `limit.hits < 2`, `spreadBeforeNext` shall compute `(limit.seconds * 1000) / (limit.hits - used.hits) - elapsedMs` (`AD-45`).
- **E01-REQ-02 — Tightest bucket governs:** `spreadBeforeNext` shall return the largest positive delay across `paceBeforeNext` and every rule bucket with `cause: 'spread'` when spread governs (`AD-8`).
- **E01-REQ-03 — Hard-window and penalty parity:** `paceBeforeNext`, `evenIntervalMs` and `derivedYieldDelayMs` shall retain their exact existing behaviour for saturated windows, penalties and cold starts (`AD-8`, INV-7).
- **E01-REQ-03 — Cross-process safety parity:** The tuned pacer shall preserve `Retry-After` `notBefore`, `INVALID_REQUEST_THRESHOLD` and `AD-30` session-cookie downgrade resets unchanged (`AD-7`, `AD-8`, INV-7).

## Invariants & Boundaries

- Binding invariants: `INV-7` (governed pacer safety), `INV-15` (untouched Crafting Bases and `packages/advisor`).
- Touched packages/directories: `packages/sync/src/trade/` (existing files only; does not add files to `packages/sync/src/`, respecting `test/directory-structure.test.ts` `OVER_CAP = 27`).
- Dependency boundary: `depcruise.rules.mjs` unchanged; `test/no-hardcoded-rate-limits.test.ts` must pass with zero offences.
- Must not change: `data/*.json`, `packages/advisor/`, `packages/core/`, `packages/web/`, `ops/pi/`.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E01-REQ-01 | `300:21600` (`used=100`), `600:21600` (`used=100`), `1200:21600` (`used=100`) | Constant ~88% gap (`~81.8s`, `~40.9s`, `~20.5s`) minus `elapsedMs` | Vitest, `ledger.test.ts` |
| E01-REQ-01 | Elapsed time past target gap | `delayMs === 0` (clamped at zero via `paceBeforeNext` base) | Vitest, `ledger.test.ts` |
| E01-REQ-02 | `used.hits === Math.floor(limit.hits * 0.88)` (e.g., `5:10` at `used=4`, `30:300` at `used=26`, `600:21600` at `used=528`) | Switches to `(limit.seconds * 1000) / (limit.hits - used.hits) - elapsedMs` | Vitest, `ledger.test.ts` |
| E01-REQ-02 | 1-hit bucket `1:10` at `used=0` | Uses remaining-slot spread `10_000 ms`, never `NaN` or division by zero | Vitest, `ledger.test.ts` |
| E01-REQ-03 | Full bucket (`used === limit`) or active penalty (`penalty > 0`) | Returns `paceBeforeNext` `window` or `penalty` decision verbatim | Vitest, `ledger.test.ts` |
| E01-REQ-03 | Non-test source scan and session pacing suite | Zero hardcoded rate limits; `wait-and-pacing.test.ts` passes | Vitest, `no-hardcoded-rate-limits.test.ts` |

Verify: `pnpm --filter @poe/sync exec vitest run src/trade/ledger.test.ts src/sync/wait-and-pacing.test.ts && pnpm exec vitest run test/no-hardcoded-rate-limits.test.ts && pnpm check`.

## References

- parent — docs/initiative-rare-jewels/tickets/epic-pacer-and-sync-profiles/epic-pacer-and-sync-profiles.md
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md (`AD-45`)
- architecture — docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md (`AD-7`, `AD-8`, `AD-30`)
