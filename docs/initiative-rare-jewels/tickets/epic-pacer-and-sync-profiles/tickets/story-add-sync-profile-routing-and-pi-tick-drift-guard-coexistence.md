---
id: 2
type: story
title: "Add sync profile routing and Pi tick drift-guard coexistence"
parent: epic-pacer-and-sync-profiles
covers: [E01-REQ-04, E01-REQ-05, E01-REQ-06, E01-REQ-07]
okrs: [OKR-4]
invariants: [INV-13, INV-14, INV-15]
context:
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - packages/sync/src/chunk/run-chunk/data-paths.ts
  - packages/sync/src/sync/session-inputs.ts
  - ops/pi/tick.sh
  - ops/pi/README.md
  - test/pi-tick.test.ts
  - test/directory-structure.test.ts
after: []
refined: true
hitl: false
risk: medium
---

# Add sync profile routing and Pi tick drift-guard coexistence

## Description

Implements `AD-46` profile resolution and Pi publish-tick coexistence. Adds `packages/sync/src/rare-jewels/sync-profile.ts` (and its co-located unit test) defining `SyncProfile`, `resolveSyncProfile(env)` and the per-profile data path map beside the single shared `data/sync.lock`. Expands `OWNED` in `ops/pi/tick.sh` to cover both profiles' sync outputs while staging only owned files that exist on disk, extends `test/pi-tick.test.ts`, and documents `POE_SYNC_PROFILE` switching in `ops/pi/README.md`.

## Requirements

- **E01-REQ-04 — Profile parser:** `resolveSyncProfile` shall accept unset or blank `POE_SYNC_PROFILE` as `'crafting-bases'`, accept `'rare-jewels'`, and return a typed refusal on any other value (`AD-46`).
- **E01-REQ-05 — Per-profile paths:** `syncPathsFor(profile)` shall return `data/{tracked,dataset,sync-report,sync-progress}.json` for `'crafting-bases'` and `data/rare-jewels/{tracked,dataset,sync-report,sync-progress}.json` for `'rare-jewels'` (`AD-46`).
- **E01-REQ-05 — Single shared lock:** Both profiles shall resolve `lockPath` to `data/sync.lock` and keep shared read-only config, currencies, weights and catalogue paths at `data/` (`AD-46`, INV-14).
- **E01-REQ-05 — Session input signature:** `session-inputs.ts` shall accept a profile path set so `inputSignature` and `pendingNotBefore` read the active profile's tracked and progress files (`AD-46`).
- **E01-REQ-06 — Expanded Pi `OWNED`:** `ops/pi/tick.sh` shall list both `data/{dataset,sync-progress,sync-report}.json` and `data/rare-jewels/{dataset,sync-progress,sync-report}.json` plus `data/currencies.json` in `OWNED` (`AD-46`).
- **E01-REQ-06 — Existing-only staging:** `commit_owned` in `ops/pi/tick.sh` shall run `git add` only over owned paths present on disk so absent rare-jewel files never fail a tick (`AD-46`).
- **E01-REQ-07 — Drift guard preserved:** IF any tracked or untracked file outside `OWNED` (including `data/rare-jewels/tracked.json`) is dirty, THEN `ops/pi/tick.sh` shall exit `3` (`AD-46`, INV-13).

## Invariants & Boundaries

- Binding invariants: `INV-13` (frozen crafting-base snapshot), `INV-14` (single shared sync lock), `INV-15` (untouched Crafting Bases and `packages/advisor`).
- Touched packages/directories: new files strictly in `packages/sync/src/rare-jewels/` (never in `packages/sync/src/`, which sits at `OVER_CAP = 27`, and zero nested `index.ts`), plus `packages/sync/src/sync/session-inputs.ts`, `ops/pi/tick.sh`, `ops/pi/README.md`, `test/pi-tick.test.ts`.
- Must not change: `ops/pi/poe-sync.service` (no second systemd unit), `data/*.json`, `packages/advisor/`, `packages/web/`.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E01-REQ-04 | `POE_SYNC_PROFILE` unset, `""`, `"crafting-bases"`, `"rare-jewels"`, `"invalid"` | Defaults to `'crafting-bases'`; accepts `'rare-jewels'`; refuses `"invalid"` with error message | Vitest, `sync-profile.test.ts` |
| E01-REQ-05 | `syncPathsFor('crafting-bases')` vs `syncPathsFor('rare-jewels')` | Disjoint tracked/dataset/report/progress paths; identical `data/sync.lock` | Vitest, `sync-profile.test.ts` |
| E01-REQ-06 | `tick.sh` when only `data/rare-jewels/{dataset,sync-progress,sync-report}.json` change | Commits and pushes only those rare-jewel files; root `data/*.json` has zero diff | Vitest, `test/pi-tick.test.ts` |
| E01-REQ-06 | `tick.sh` when `data/rare-jewels/` does not yet exist on disk | Stages existing root owned files and exits `0` | Vitest, `test/pi-tick.test.ts` |
| E01-REQ-07 | `tick.sh` with dirty `data/rare-jewels/tracked.json` or stray untracked file | Exits `3` before committing or calling `currencies:refresh` | Vitest, `test/pi-tick.test.ts` |

Verify: `pnpm --filter @poe/sync exec vitest run src/rare-jewels/sync-profile.test.ts && pnpm exec vitest run test/pi-tick.test.ts test/directory-structure.test.ts && pnpm check`.

## References

- parent — docs/initiative-rare-jewels/tickets/epic-pacer-and-sync-profiles/epic-pacer-and-sync-profiles.md
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md (`AD-44`, `AD-46`)
- ops — ops/pi/tick.sh, ops/pi/README.md
