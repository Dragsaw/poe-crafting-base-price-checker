---
id: 4
type: story
title: "Local Data loads at start and the Settings Line is read from the saved filter"
parent: epic-sell-or-vendor
covers: [E02-REQ-16, E02-REQ-17]
okrs: [OKR-2, OKR-3]
invariants: [INV-5, INV-6, INV-13]
context:
  - docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md
  - docs/domain/game-mechanics.md
  - packages/contracts/src/index.ts
  - tools/prune-pages.mjs
after: [1, "1.1"]
refined: true
hitl: false
risk: medium
---

# Local Data loads at start and the Settings Line is read from the saved filter

## Description

The two inputs every Verdict needs, ready in memory before a tap: Local Data fetched and swapped whole at start (CAP-5, AD-36), and the Settings Line read from the saved Pick-up Filter (CAP-4 read side, AD-37). Advisor code only. It uses the `SettingsLine` codec from story 1.1. The hourly timer, the stale mark and the league check are E04's.

## Requirements

- **E02-REQ-16 — Six artifacts:** WHEN the Advisor starts, the shell shall fetch exactly the six AD-36 artifacts from the one Pages base URL constant.
- **E02-REQ-16 — Validation:** The shell shall validate each artifact with its `contracts` schema and refuse an unknown major `schemaVersion` (AD-36, price checker AD-3).
- **E02-REQ-16 — Required set:** IF a required artifact is missing or invalid, THEN the shell shall keep the current Local Data unchanged (AD-36).
- **E02-REQ-16 — Optional weights:** IF `weights.json` alone is missing or invalid, THEN the shell shall swap in the rest and record the Weights File as absent (AD-36).
- **E02-REQ-16 — Whole swap:** WHEN a set validates, the shell shall build the indices through an injected `domain/` index builder and replace Local Data and its indices in one assignment (AD-36, AD-39).
- **E02-REQ-16 — Persistence:** WHEN a set swaps in, the shell shall write it with its fetch time to `userData`, and at start shall load that copy before fetching (AD-36).
- **E02-REQ-16 — No network on the tap:** A tap shall read only the in-memory Local Data, its indices and the cached Settings Line (INV-6, AD-36).
- **E02-REQ-17 — The file:** The shell shall read the Settings Line only from the AD-37 file path under the Documents known folder, or the path override of A-3 (GM-47).
- **E02-REQ-17 — First line only:** The shell shall parse only the file's first line, with the `contracts` codec (AD-37).
- **E02-REQ-17 — Freshness:** WHEN a tap arrives and the file's modification time differs from the cached one, the shell shall parse the first line again before the Verdict (AD-37, UJ-9).
- **E02-REQ-17 — States:** The shell shall pass the Verdict assembly a present, absent or unreadable Settings Line, so AD-40 can name its cause.
- **E02-REQ-17 — Read-only:** The shell shall never write the filter file (INV-5, AD-41).

## Invariants & Boundaries

- Binding invariants: `INV-5` (read-only toward the game), `INV-6` (no network on the tap), `INV-13` (settings from the line only).
- Must not change: the Pages build or AD-24's artifact set; the Advisor never fetches `sync-report.json` (AD-36).
- Out of scope: the hourly timer, backoff, conditional `GET`, the staleness clock (story 4.1); the *other league* check (story 4.2).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E02-REQ-16 | fake HTTP: six valid artifacts | one swap; the fake index builder called once; the set persisted with its time | Vitest, fake ports |
| E02-REQ-16 | fake HTTP: `dataset.json` invalid, a persisted set present | the persisted set stays in use | Vitest |
| E02-REQ-16 | fake HTTP: `weights.json` 404 | the set swaps in; Weights File absent | Vitest |
| E02-REQ-16 | fake HTTP: network down at start, a persisted set present | the persisted set in use | Vitest |
| E02-REQ-16 | a tap while a fetch is pending | the tap reads the old set and awaits nothing | Vitest, fake clock |
| E02-REQ-17 | `fixtures/` filter with a Settings Line formatted by the codec; then its threshold changed and its time bumped | the next tap sees the new threshold | Vitest, fake file system |
| E02-REQ-17 | no file; a first line that is a `Show`; a `v2` line | absent; absent; unreadable | Vitest |
| E02-REQ-16 | the live Pages site, once, by hand | six artifacts validate | owner or builder, `pnpm --filter advisor` dev run |

Verify: with the Advisor's dev run on the owner's PC, the log shows a Local Data version at start, and a resaved filter's new threshold appears in the next tap's record.

## References

- parent — docs/initiative-augment-advisor/tickets/epic-sell-or-vendor/epic-sell-or-vendor.md, Requirements
- architecture — docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md (AD-36, AD-37, AD-39, AD-41, A-3)
- architecture — docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md (AD-3, AD-24)
- domain — docs/domain/game-mechanics.md (GM-47)

## Notes

- Decision: 2026-12-06, the fixture filter with a Settings Line that the spine's *Directory scaffold* names is written here, from story 1.1's codec.
- Decision: 2026-12-06, this story owns the swap, not an index. Story 2.5 supplies the sell index builder and story 3.2 the augment index and memo, so this story waits on neither story 2.3 nor story 3.1.
