---
id: 1
type: story
title: "Build the stash search texts from the triple prices"
parent: epic-stash-search
covers: [E06-REQ-01, E06-REQ-02, E06-REQ-03, E06-REQ-04, E06-REQ-05]
okrs: []
invariants: [INV-8, INV-10, INV-12, INV-15, INV-19, INV-24]
context:
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md
  - docs/initiative-rare-jewels/tickets/epic-stash-search/research-stash-search.md
  - docs/domain/game-mechanics.md
  - packages/core/src/rare-jewels/legality.ts
  - packages/core/src/rare-jewels/priced-triples.ts
  - packages/advisor/fixtures/magic-jewel.txt
after: ["4.2"]
refined: false
hitl: true
risk: medium
---

# Build the stash search texts from the triple prices

## Description

Before this story, no code can say which short text marks the valuable jewels. After it, a pure function gives two texts for each Jewel Type, with the count of triples that each one finds and leaves out. This story changes nothing on screen.

**Gate.** Do not start before the in-game test is done and the owner has answered OQ-55 to OQ-57. IF the test retires GM-81 or GM-82, THEN change `AD-53` first.

## Requirements

- **E06-REQ-01 — Every jackpot:** The Jackpot text shall find each triple at or above the limit.
- **E06-REQ-01 — No fit:** IF the triples do not all fit, THEN the function shall drop the lowest prices first and return the dropped triples.
- **E06-REQ-02 — Good search:** The Good text shall keep the accuracy share of the PRD and add triples by price, highest first.
- **E06-REQ-03 — Limits:** Each text shall have at most 250 characters, at most ten groups and the form of `AD-53`.
- **E06-REQ-03 — Safe pieces:** No piece shall match a fixed line of a jewel, a tag, a header word, or the affix name of a modifier whose stat line it does not match.
- **E06-REQ-03 — Same result:** The same data and filters shall give the same text on each run.
- **E06-REQ-04 — Counts:** The function shall take its counts from a second match on rebuilt item texts.
- **E06-REQ-04 — Without a price:** The function shall return the count of active triples without a price.
- **E06-REQ-05 — Pool file:** A tool shall write the jewel pool file, and a check shall fail when the file does not agree with `weights.json` or the stat catalogue.
- **E06-REQ-05 — Partial pool:** The function shall accept the `Sapphire` pool, which is `partial` (A-4).

## Invariants & Boundaries

- Binding invariants:
  - `INV-8` (A missing price is never zero)
  - `INV-10` (Inferred is visible): no Jackpot Score goes into a search.
  - `INV-12` (Active league only)
  - `INV-15` (Crafting Bases and Advisor untouched)
  - `INV-19` (Pruned is out)
  - `INV-24` (A search never claims more than it covers)
- Touched files: `packages/core/src/rare-jewels/`, `packages/contracts/src/rare-jewels/`, one tool under `tools/`, and the new pool file under `data/rare-jewels/`.
- Must not change: `packages/web`, `packages/sync`, `packages/advisor`, and every other file in `data/`.

## Verification

| Check | How |
| --- | --- |
| The layout of the rebuilt item text | It equals the real copied jewel `magic-jewel.txt` for the same modifier |
| Every claimed triple is found | A match of each text against the rebuilt text of each triple, for the three types |
| Another Jewel Type is not marked | The same modifiers under another base type line |
| Two modifiers of one group | No count holds a set that GM-15 or GM-16 forbids |
| No price, one price, all triples at one price | Unit tests with small fixtures |
| Rule 6 of the review brief | Count the texts, triples and wrong kinds on the committed data, and compare them with the research note |
| Budget of `AD-53` | A timed test under the `RANK_BUDGET_TIMING` rule |

## References

- epic — docs/initiative-rare-jewels/tickets/epic-stash-search/epic-stash-search.md
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md, AD-53
- prd — docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md, *Stash search*

## Notes

- Assumption: the builder picks a public source for the affix names, and records it with its date as a `GM-n` fact.
