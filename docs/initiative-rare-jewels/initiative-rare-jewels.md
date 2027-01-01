---
type: initiative
title: "Rare jewels price intelligence"
parent: none
okrs: [OKR-1, OKR-2, OKR-3]
sources:
  - docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md
  - docs/initiative-rare-jewels/forge-rare-jewels/forge-rare-jewels.md
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
companions:
  - docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/domain/game-mechanics.md
  - docs/initiative-rare-jewels/seed/README.md
  - fixtures/trade-rare-jewel-exact3-search.json
  - fixtures/trade-rare-jewel-exact3-fetch.json
risk: medium
---

# Rare jewels price intelligence

## Description

Prices for curated rare `Ruby`, `Emerald` and `Sapphire` jewels in Path of Exile 2, as a second mode of the existing web page. The [PRD](prd-rare-jewels/prd-rare-jewels.md) owns what the player gets. The [architecture spine](arch-spine-rare-jewels/arch-spine-rare-jewels.md) owns how (`AD-44` to `AD-54`). Game facts are cited by `GM-n` from [game-mechanics.md](../domain/game-mechanics.md). This file holds only the contract that epics and stories build against.

## Outcome

The player finds valuable sets of three jewel modifiers, the magic jewels that are worth a craft, and inferred four-modifier jackpots before a session. The frozen crafting-base snapshot and the Augment Advisor stay as they are (OKR-1 to OKR-3, INV-13, INV-15).

## OKRs

The bands and the measurement rules live in the PRD's *OKRs* section.

| ID | Measure | Owning children | Measured by |
| --- | --- | --- | --- |
| OKR-1 | Full-pass time for the 2,982 active triples | E01, E02, E03 | Published price times |
| OKR-2 | Curated signal yield | E02, E03 | Published price states |
| OKR-3 | Pre-session lookup time | E04, E05, E07 | Owner's timed check, first week of E05 use |

## Capabilities

| ID | Capability | Owning children | OKRs moved |
| --- | --- | --- | --- |
| CAP-1 | Faster safe pace and one-switch host | E01 | OKR-1 |
| CAP-2 | Curated list | E02 | OKR-1, OKR-2 |
| CAP-3 | Live prices for triples | E03 | OKR-1, OKR-2 |
| CAP-4 | Leaderboard | E04, E05 | OKR-3 |
| CAP-5 | Jackpot inference | E04, E05 | OKR-3 |
| CAP-6 | Rare Jewels mode | E05 | OKR-3 |
| CAP-7 | Stash search | E06 | none |
| CAP-8 | Craft tab | E07 | OKR-3 |

## Invariants

The PRD's *Invariants* section binds every child. Each line gives the handle and the decision that carries it. The PRD holds the text.

- **INV-1 — Three jewel types only:** Every child shall keep PRD INV-1 (AD-47).
- **INV-2 — Legal triples only:** Every child shall keep PRD INV-2 (AD-46, AD-47).
- **INV-3 — One price per triple:** Every child shall keep PRD INV-3 (AD-47).
- **INV-4 — Curated workload only:** Every child shall keep PRD INV-4 (AD-47).
- **INV-5 — At least the three modifiers:** Every child shall keep PRD INV-5 (AD-48).
- **INV-6 — Every currency, shown in Divine:** Every child shall keep PRD INV-6 (AD-48).
- **INV-7 — Trade limits hold across a switch:** Every child shall keep PRD INV-7 (AD-45, AD-46).
- **INV-8 — A missing price is never zero:** Every child shall keep PRD INV-8 (AD-48, AD-49).
- **INV-9 — Derived on read:** Every child shall keep PRD INV-9 (AD-49).
- **INV-10 — Inferred is visible:** Every child shall keep PRD INV-10 (AD-49, AD-51).
- **INV-11 — Equal odds, and the page says so:** Every child shall keep PRD INV-11 (AD-54).
- **INV-12 — Active league only:** Every child shall keep PRD INV-12 (AD-49).
- **INV-13 — Frozen crafting-base snapshot:** Every child shall keep PRD INV-13 (AD-44, AD-46).
- **INV-14 — One sync at a time:** Every child shall keep PRD INV-14 (AD-46).
- **INV-15 — Crafting Bases and Advisor untouched:** Every child shall keep PRD INV-15 (AD-44, AD-50, AD-51).
- **INV-16 — No cost to Crafting Bases:** Every child shall keep PRD INV-16 (AD-51).
- **INV-17 — Offline AI only:** Every child shall keep PRD INV-17 (AD-52).
- **INV-18 — Never colour alone:** Every child shall keep PRD INV-18 (AD-51).
- **INV-19 — Pruned is out:** Every child shall keep PRD INV-19 (AD-47, AD-49).
- **INV-20 — Tracked constituents only:** Every child shall keep PRD INV-20 (AD-49).
- **INV-21 — Links open the active league:** Every child shall keep PRD INV-21 (AD-51).
- **INV-22 — Frozen prices carry their label:** Every child shall keep PRD INV-22 (price checker FR-31, AD-19).
- **INV-23 — Results of the present search only:** Every child shall keep PRD INV-23 (AD-47).
- **INV-24 — A search never claims more than it covers:** Every child shall keep PRD INV-24 (AD-53).
- **INV-25 — A chance without all prices is a minimum:** Every child shall keep PRD INV-25 (AD-54).

## Done when

- Tests prove that both sync profiles share one lock, and that a trade pause holds across a switch (E01).
- The curated list matches the [approved seed](seed/README.md) and passes the legality check (E02, `AD-47`).
- The operator completes one full live rare-jewels pass within the Passable band of OKR-1, and no crafting-base data file changes (E03).
- The player completes UJ-11 to UJ-13 on the published site within the Passable band of OKR-3 (E04, E05).
- The player completes UJ-17 in the game (E06).
- The player completes UJ-18 on the published site (E07).
- `pnpm check` passes with the Crafting Bases and Advisor suites unchanged, except where INV-22 applies.

## Boundaries

- Non-goal: every item under *Never* in the PRD's *Scope and non-goals*.
- Non-goal: a second run of the curation tool to make the first list (`AD-52`).
- Touch point: the shared pacer and the publish tick of the sync host. Owner: E01 (`AD-45`, `AD-46`).
- Touch point: the shared chunk runner, made general for two profiles. Owner: E01 (`AD-46`).
- Touch point: the published file list and the mode switch above the page. Owner: E05 (`AD-50`, `AD-51`).
- Touch point: the label on frozen Crafting Bases prices. Owner: E05 (price checker `AD-19`).

## References

- prd — docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md, *Invariants*, *Price and view rules*, *Epic map*
- forge — docs/initiative-rare-jewels/forge-rare-jewels/forge-rare-jewels.md
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md, `AD-44` to `AD-54`
- architecture — docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md, `AD-1` to `AD-31`
- seed — docs/initiative-rare-jewels/seed/README.md
- ux — docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/EXPERIENCE.md, *Rare Jewels mode*
- design — docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/DESIGN.md, *Rare Jewels mode*
- domain — docs/domain/game-mechanics.md, GM-10, GM-15, GM-16, GM-65 to GM-70, GM-87 to GM-89
- fixture — fixtures/trade-rare-jewel-exact3-search.json
- fixture — fixtures/trade-rare-jewel-exact3-fetch.json
- ops — ops/pi/README.md

## Notes

- Decision: 2026-12-30, the owner approved the seed with 2,982 active triples and 25 archetypes.
- Decision: 2026-12-31, the OKR table cites the PRD bands and does not copy them, because `AGENTS.md` gives each fact one owner.
- Decision: 2026-12-31, build commands take `docs/initiative-rare-jewels` as an explicit argument, because the active initiative setting names another folder.
- Decision: 2026-12-31, the owner settled four points: no alert for a stopped sync, the missing-rate rule, the end of the frozen Crafting Bases prices, and the range of the threshold control. The PRD's *Owner decisions* holds them.
- Decision: 2026-12-31, the owner settled five more points: the drop at the first new price, later league changes (OQ-53), the lift warning, jackpots with a price of almost 0, and the Archetype filter on jackpots. The PRD's *Owner decisions* holds them. Story 4.3 is new for two of them.
- Decision: 2026-12-31, the owner lowered the target share of the trade pace from 88% to 65%. `AD-45` holds the reason and the rates. Without the session cookie a pass is now longer than the Passable band of OKR-1.
- Assumption: the PRD's *Assumptions* are defaults that the owner did not decide.
- Open question: OQ-49, the search allowance with the session cookie in patch 1.0. The operator answers it in the first live pass.
- Decision: 2026-12-31, the owner replaced the search for exactly three modifiers with a search for at least the three modifiers of a triple. Story 3.4 builds it, before the live pass of story 3.3 can count.
- Decision: 2026-12-31, the owner settled OQ-54: the Mirror rate is for rare jewels only. The PRD's *Owner decisions* holds it.
- Decision: 2027-01-01, the owner asked for a stash search and said that separate searches for Ruby, Emerald and Sapphire are fine. The in-game test ran on the same day, and GM-74, GM-77, GM-81, GM-82 and GM-85 hold its results. The stash tab of the test and of the use holds only jewels.
- Decision: 2027-01-01, the owner settled OQ-55 to OQ-57: 10 Divine, about 1 in 5, and always all builds. The PRD's *Owner decisions* holds them.
- Decision: 2027-01-01, the owner accepted epic E06 after a test in the game. The record is in the [epic](tickets/epic-stash-search/epic-stash-search.md).
- Decision: 2027-01-01, the owner replaced the synergy summary with the Craft tab (E07). This reverses the earlier decision against a value from crafting on this page. The PRD's *Owner decisions* holds it.
