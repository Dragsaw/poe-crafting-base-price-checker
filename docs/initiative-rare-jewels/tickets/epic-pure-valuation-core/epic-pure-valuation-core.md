---
type: epic
title: "Pure valuation core for leaderboard, synergy and 4-mod inference"
parent: initiative-rare-jewels
covers: [CAP-4, CAP-5]
okrs: [OKR-3]
invariants: [INV-8, INV-9, INV-10, INV-11, INV-12, INV-15]
sources:
  - docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md
companions:
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/domain/game-mechanics.md
after: []
refined: true
risk: medium
---

# Pure valuation core for leaderboard, synergy and 4-mod inference

## Description

Delivers PRD E04 (CAP-4 and CAP-5): pure read-time functions in `packages/core/src/rare-jewels/` (`AD-49`) for the 3-Mod Price Leaderboard (`rankRareJewels`), 1-mod and 2-mod Mod-Synergy Summary (`summariseModSynergy`, `OQ-50`) and 4-Mod Jackpot Inference (`inferFourModJackpots`, `OQ-48` with $J(Q)$, $B(Q)$ and leave-one-out $\text{lift}(m)$). Zero I/O, zero Regal or Exalt EV, and zero spawn-weight dependency (`GM-66`). Both stories depend only on story 2.1 and can run in parallel.

## Outcome

All three rare-jewel valuation derivations compute deterministically at read time in under 100 ms over 3,600 triples while enforcing active-league isolation and dead-mod rejection (OKR-3).

## OKRs

OKR-3, as the initiative table states.

## Invariants

- **INV-8:** This epic shall enforce PRD INV-8 (`AD-9`, `AD-49`).
- **INV-9:** This epic shall enforce PRD INV-9 (`AD-1`, `AD-4`, `AD-49`).
- **INV-10:** This epic shall enforce PRD INV-10 (`AD-49`).
- **INV-11:** This epic shall enforce PRD INV-11 (`GM-66`, `AD-49`).
- **INV-12:** This epic shall enforce PRD INV-12 (`AD-19`, `AD-49`).
- **INV-15:** This epic shall enforce PRD INV-15 (`AD-44`).

## Requirements

- **E04-REQ-01 (OKR-3) — 3-Mod Price Leaderboard:** `rankRareJewels` shall filter active-league priced triples by jewel type, archetype tags, required stats and threshold, sorted by price then sample then key (`AD-49`).
- **E04-REQ-02 — Trust marks and status counts:** `rankRareJewels` shall attach `AD-10` trust marks and separate status counts and rows for non-priced and other-league triples (`AD-9`, INV-8, INV-12).
- **E04-REQ-03 — Mod-Synergy Summary:** `summariseModSynergy` shall aggregate 1-mod and unordered 2-mod pair anchors with qualifying count, priced count, hit rate, median, max and top completions (`AD-49`).
- **E04-REQ-04 — Synergy sort modes:** `summariseModSynergy` shall support `'median'` (default above `MIN_SUPPORT = 2`) and `'count'` sort modes (`OQ-50`, `A-2`).
- **E04-REQ-05 (OKR-3) — Valid 4-mod enumeration:** `inferFourModJackpots` shall enumerate tracked `2P+2S` quadruples per jewel type obeying `GM-15` and `GM-16` without reading `ModifierWeight.weight` (`AD-49`, INV-11).
- **E04-REQ-06 — J, B and leave-one-out lift:** `inferFourModJackpots` shall compute `jackpotScoreDivine` ($J$), `coherenceRatio` ($B$) and per-mod `lift` on `4/4` active-league priced quadruples (`AD-49`, `OQ-48`).
- **E04-REQ-07 — Scarce 3/4 toggle and inferred flag:** `inferFourModJackpots` shall mark every row `inferred: true`, default to `4/4` and gate `3/4` (`no-listings` only, never zero) behind `includeScarceThreeOfFour` (`A-5`, INV-8, INV-10).
- **E04-REQ-08 — Purity and read-time budget:** `packages/core/src/rare-jewels/` shall import only `@poe/contracts` and run all three derivations over 3,600 triples in under 100 ms (`AD-1`, `AD-49`).

## Story Coverage Matrix

| Story | Slice | Requirements covered | Binding invariants | OKRs |
| --- | --- | --- | --- | --- |
| 4.1 | Pure 3-Mod Leaderboard and Mod-Synergy Summary | E04-REQ-01, E04-REQ-02, E04-REQ-03, E04-REQ-04 | INV-8, INV-9, INV-11, INV-12, INV-15 | OKR-3 |
| 4.2 | Pure 4-Mod Jackpot Inference ($J$, $B$, $\text{lift}$) and `< 100 ms` benchmark | E04-REQ-05, E04-REQ-06, E04-REQ-07, E04-REQ-08 | INV-8, INV-9, INV-10, INV-11, INV-12, INV-15 | OKR-3 |

## Done when

- Unit and property tests prove leaderboard ordering, active-league isolation, synergy sort modes, dead-4th-mod collapse on $J(Q)$/$B(Q)$/$\text{lift}(m)$ and `3/4` scarce-subset exclusions.
- Benchmark test proves combined execution of all three derivations over 3,600 triples stays under 100 ms.
- `pnpm check` passes including `depcruise` core purity and unchanged crafting-base `core` suites.

## Boundaries

- Non-goal: Regal or Exalt EV calculation or reading `ModifierWeight.weight` (`INV-11`, `GM-66`).
- Non-goal: storing derived rankings or jackpots in `data/rare-jewels/dataset.json` (`INV-9`, `AD-4`).
- Touch point: `packages/core/src/rare-jewels/`, `packages/core/src/index.ts`.

## References

- prd — docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md, Epic map E04, View 1 to View 3
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md, AD-44, AD-49, A-2, A-5
- domain — docs/domain/game-mechanics.md, GM-15, GM-16, GM-66, GM-67

## Notes

- Decision: 2026-12-30, stories 4.1 and 4.2 wait only on story 2.1 and can run in parallel with E03 and story 2.2.
