---
id: 1
type: story
title: "Implement pure 3-mod leaderboard and mod-synergy core derivations"
parent: epic-pure-valuation-core
covers: [E04-REQ-01, E04-REQ-02, E04-REQ-03, E04-REQ-04]
okrs: [OKR-3]
invariants: [INV-8, INV-9, INV-11, INV-12, INV-15]
context:
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md
  - packages/core/src/index.ts
  - packages/core/src/price-trust.ts
  - depcruise.rules.mjs
  - test/directory-structure.test.ts
after: ["2.1"]
refined: true
hitl: false
risk: medium
---

# Implement pure 3-mod leaderboard and mod-synergy core derivations

## Description

Implements the first two pure read-time derivations of `AD-49` under `packages/core/src/rare-jewels/`: `rankRareJewels` (3-Mod Price Leaderboard) and `summariseModSynergy` (1-mod and 2-mod Mod-Synergy Summary, `OQ-50`), exported from `packages/core/src/index.ts`. Strictly pure (`AD-1`), importing only `@poe/contracts`, accepting clock `now` as an input, computing zero crafting EV and never reading jewel spawn weights (`GM-66`).

## Requirements

- **E04-REQ-01 — Active-league leaderboard filter:** `rankRareJewels` shall admit only non-`pruned` entries with `state === 'priced'`, `observation.league === activeLeague` and `priceDivine >= threshold` (`AD-49`, INV-12).
- **E04-REQ-01 — Filter predicates and tie-breaking:** `rankRareJewels` shall filter by `jewelType`, `archetypeTags` (`any`/`all`) and required `statIds`, ordering by `priceDivine` desc, `sampleSize` desc, `entryKey` UTF-8 asc (`AD-49`).
- **E04-REQ-02 — Trust marks and secondary statuses:** `rankRareJewels` shall attach `AD-10` sample/age trust marks from passed-in `now` and return inspectable counts and rows for `no-listings`, `not-yet-synced`, `other-league` and `unresolvable` (`AD-9`, INV-8).
- **E04-REQ-03 — Single-mod anchors:** `summariseModSynergy` shall compute `qualifyingCount`, `pricedCount`, `hitRate`, `medianDivine` and `maxDivine` per `statId` across scoped non-pruned triples (`AD-49`).
- **E04-REQ-03 — Two-mod pair anchors:** `summariseModSynergy` shall compute the same metrics per unordered pair `{a, b}` (`a < b`) plus `topCompletions` ordered by triple `priceDivine` desc (`AD-49`).
- **E04-REQ-04 — Synergy sort modes:** `summariseModSynergy` shall export `MIN_SYNERGY_SUPPORT = 2` (`A-2`) and support `'median'` (default: supported anchors by `medianDivine` desc, then below-support) and `'count'` (`qualifyingCount` desc) (`OQ-50`).
- **E04-REQ-04 — Purity and no EV:** `packages/core/src/rare-jewels/` shall import only `@poe/contracts`, perform zero I/O and compute zero Regal or Exalt EV (`AD-1`, INV-9, INV-11).

## Invariants & Boundaries

- Binding invariants: `INV-8` (four-state honesty; zero-qualifying anchors omit `medianDivine`/`maxDivine`), `INV-9` (pure read-time derivation), `INV-11` (no EV or invented weights), `INV-12` (active-league isolation), `INV-15` (untouched Crafting Bases and `packages/advisor`).
- Touched packages/directories: new files strictly under `packages/core/src/rare-jewels/` (zero nested `index.ts`, respecting `test/directory-structure.test.ts` 25-file cap), plus re-exports in `packages/core/src/index.ts`.
- Dependency boundary: `depcruise` rules `no-core-to-node-builtin`, `no-core-to-npm-package`, `no-core-to-sync`, `no-core-to-web` must pass with zero violations.
- Must not change: any existing crafting-base ranking, probability or pick-up function, `packages/advisor/`, `data/*.json`.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E04-REQ-01 | Mixed `Ruby`/`Emerald`/`Sapphire` entries across two leagues, pruned entries, ties on `priceDivine` | Excludes other-league and pruned rows; filters accurately; breaks ties by `sampleSize` desc then `entryKey` asc | Vitest, `core` |
| E04-REQ-02 | Entries in `no-listings`, `not-yet-synced`, `unresolvable`, other-league `priced`, thin sample (`1`), stale age | Secondary status counts and rows match inputs; `AD-10` trust marks match `price-trust.ts` | Vitest, `core` |
| E04-REQ-03 | Scoped triples with 0, 1, 2 and 3 qualifying outcomes for 1-mod and 2-mod anchors | Exact `qualifyingCount`, `pricedCount`, `hitRate`, even/odd `medianDivine`, `maxDivine`, sorted `topCompletions`; `undefined` median when `qualifyingCount === 0` | Vitest, `core` |
| E04-REQ-04 | 1-of-1 `10 div` anchor vs 4-of-5 `3 div` anchor under `'median'` vs `'count'` sort | `'median'` places supported `3 div` anchor ahead of below-support `10 div` anchor; `'count'` orders by `qualifyingCount` desc | Vitest, `core` |
| E04-REQ-04 | `depcruise` and existing `core` suites | Zero boundary violations; all crafting-base `core` tests pass unchanged | `pnpm check` |

Verify: `pnpm --filter @poe/core exec vitest run src/rare-jewels && pnpm run depcruise && pnpm check`.

## References

- parent — docs/initiative-rare-jewels/tickets/epic-pure-valuation-core/epic-pure-valuation-core.md
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md (`AD-44`, `AD-49`, `A-2`, `OQ-50`)
- architecture — docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md (`AD-1`, `AD-4`, `AD-9`, `AD-10`, `AD-19`)
