---
type: epic
title: "Pure valuation core for leaderboard, synergy and jackpots"
parent: initiative-rare-jewels
covers: [CAP-4, CAP-5]
okrs: [OKR-3]
invariants: [INV-2, INV-6, INV-8, INV-9, INV-10, INV-11, INV-12, INV-15, INV-18, INV-19, INV-20]
sources:
  - docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md
companions:
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md
  - docs/domain/game-mechanics.md
after: []
refined: true
risk: high
---

# Pure valuation core for leaderboard, synergy and jackpots

## Description

Delivers the calculation part of PRD E04 (CAP-4, CAP-5). Three pure functions turn the published triple prices into the 3-Mod Leaderboard, the Mod-Synergy Summary and the 4-Mod Jackpot rows. Nothing is stored, and nothing is visible until E05.

## Outcome

The page can answer the three questions of the player without delay and without an invented figure (OKR-3).

## OKRs

OKR-3, as the PRD's *OKRs* section states. This epic supplies the answers. The owner measures the time after E05.

## Invariants

- **INV-2 — Legal triples only:** The epic shall obey the PRD's `INV-2`.
- **INV-6 — Every currency, shown in Divine:** The epic shall obey the PRD's `INV-6`.
- **INV-8 — A missing price is never zero:** The epic shall obey the PRD's `INV-8`.
- **INV-9 — Derived on read:** The epic shall obey the PRD's `INV-9`.
- **INV-10 — Inferred is visible:** The epic shall obey the PRD's `INV-10`.
- **INV-11 — No crafting value:** The epic shall obey the PRD's `INV-11`.
- **INV-12 — Active league only:** The epic shall obey the PRD's `INV-12`.
- **INV-15 — Crafting Bases and Advisor untouched:** The epic shall obey the PRD's `INV-15`.
- **INV-18 — Never colour alone:** The epic shall obey the PRD's `INV-18`.
- **INV-19 — Pruned is out:** The epic shall obey the PRD's `INV-19`.
- **INV-20 — Tracked constituents only:** The epic shall obey the PRD's `INV-20`.

## Requirements

- **E04-REQ-01 (OKR-3) — 3-Mod Leaderboard:** `rankRareJewels` shall return the priced active triples that pass the filters, in the order of `AD-49`.
- **E04-REQ-02 — Honest gaps:** `rankRareJewels` shall return the triples without a price by state, the counts, and a trust result for each row.
- **E04-REQ-03 — Mod-Synergy Summary:** `summariseModSynergy` shall return the PRD's figures for each single modifier and each pair.
- **E04-REQ-04 — Two orders:** `summariseModSynergy` shall order by `median` with `MIN_SYNERGY_SUPPORT`, or by `count`.
- **E04-REQ-05 (OKR-3) — Jackpot sets:** `inferFourModJackpots` shall form each legal set whose four triples are active on the list.
- **E04-REQ-06 — Jackpot figures:** `inferFourModJackpots` shall compute the score, the ratio and the lift with the PRD's formulas.
- **E04-REQ-07 — Inferred and scarce:** `inferFourModJackpots` shall mark each row as inferred and return scarce rows only on request.
- **E04-REQ-08 — Time budget:** The three functions together shall stay inside the budget of `AD-49`.
- **E04-REQ-09 — Pure code:** `packages/core/src/rare-jewels/` shall do no input, output or clock read of its own.
- **E04-REQ-10 — Near-zero price:** `inferFourModJackpots` shall make no row from a set with a price at the published minimum of `AD-49`.
- **E04-REQ-11 (OKR-3) — Build filter:** A jackpot shall match a chosen archetype only when all four of its triples carry that archetype.
- **E04-REQ-12 — Mirror rate:** The rare-jewels sync shall convert a Mirror listing with the `mirror` rate of `AD-48`.

## Story Coverage Matrix

| Story | Slice | Requirements covered | Binding invariants | OKRs |
| --- | --- | --- | --- | --- |
| 4.1 | Leaderboard and synergy | E04-REQ-01, E04-REQ-02, E04-REQ-03, E04-REQ-04, E04-REQ-09 | INV-8, INV-9, INV-11, INV-12, INV-18, INV-19 | OKR-3 |
| 4.2 | Jackpots and the time budget | E04-REQ-05, E04-REQ-06, E04-REQ-07, E04-REQ-08 | INV-2, INV-8, INV-9, INV-10, INV-11, INV-12, INV-19, INV-20 | OKR-3 |
| 4.3 | Near-zero prices, the build filter and the Mirror rate | E04-REQ-10, E04-REQ-11, E04-REQ-12 | INV-6, INV-8, INV-9, INV-15 | OKR-3 |

## Done when

- Tests reproduce both worked examples of the PRD's *Price and view rules*.
- Tests prove an equal result for shuffled input and for a changed `weight`.
- All rules work with no Weights File.
- The timed gate passes in `pnpm test:budget`.
- Tests prove that no jackpot holds a price of 0.0001 Divine, and that a mixed set matches no chosen archetype.
- A test proves that the crafting-bases profile publishes the same prices and rates with and without a `mirror` rate in the file.

## Boundaries

- Non-goal: an expected value of Regal or Exalted Orbs (INV-11, GM-66).
- Non-goal: a stored ranking (INV-9).
- Non-goal: a sentence or a colour for the page. `epic-lazy-rare-jewels-web` owns both.
- Touch point: `packages/core/src/price-trust.ts` also serves crafting bases. Story 4.1 widens one parameter type.
- Touch point: only story 4.3 changes files outside `packages/core`. They are in `packages/contracts`, `packages/sync` and `tools/currencies-refresh/`.

## References

- parent — docs/initiative-rare-jewels/initiative-rare-jewels.md, Capabilities
- prd — docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md, *Epic map* E04, *Price and view rules*
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md, AD-44, AD-48, AD-49, A-2, A-5
- domain — docs/domain/game-mechanics.md, GM-15, GM-16, GM-66

## Notes

- Decision: 2026-12-31, both stories need only story 2.1, so the epic can run beside E03.
- Decision: 2026-12-31, story 4.2 follows story 4.1, because both share the input and the filter.
- Decision: 2026-12-31, story 4.3 is new. The owner changed two jackpot rules and asked for a Mirror rate after story 4.2 was built. The Mirror rate is here, because its purpose is a correct jackpot.
- Assumption: PA-3, PA-5 and PA-6 are working defaults that the owner can change. They affect stories 4.1 and 4.2. PA-9 affects story 4.3.
- Open question: OQ-54, whether the Mirror rate also applies to crafting bases. Story 4.3 builds the default, which is no.
