---
id: 1
type: story
title: "Compute the craft chances of a magic jewel"
parent: epic-craft-tab
covers: [E07-REQ-01, E07-REQ-02, E07-REQ-03, E07-REQ-04, E07-REQ-05]
okrs: []
invariants: [INV-8, INV-12, INV-19, INV-25]
context:
  - docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/domain/game-mechanics.md
  - packages/core/src/rare-jewels/jewel-pool.ts
  - packages/core/src/rare-jewels/priced-triples.ts
  - packages/core/src/rare-jewels/stash-search.ts
after: ["4.1", "6.1"]
refined: true
hitl: false
risk: medium
---

# Compute the craft chances of a magic jewel

## Description

Before this story, no code can say how often a magic jewel ends as a valuable one. After it, two pure functions give the chances of each magic jewel and the ranked list. This story changes nothing on screen.

## Requirements

- **E07-REQ-01 — Exact chance:** The calculation shall give the chance of a hit at the Payout Threshold by the PRD's *Craft tab* rule.
- **E07-REQ-01 — Jackpot chance:** The calculation shall give a second chance at the jackpot limit of `AD-53`.
- **E07-REQ-01 — No random number:** The same pool, prices and threshold shall give the same chances on each run.
- **E07-REQ-01 — Limit included:** A triple with a price equal to the limit shall count as a hit.
- **E07-REQ-02 — Every legal jewel:** The calculation shall return one row for each modifier and for each pair of one prefix and one suffix that can stand together.
- **E07-REQ-02 — Excluded pair:** IF two modifiers exclude each other, THEN no row and no finished jewel shall hold both.
- **E07-REQ-02 — One-way block:** IF a jewel modifier of the committed data blocks another one in one order only, THEN a data test shall fail (GM-16).
- **E07-REQ-02 — Small pool:** IF no more modifier can join before the jewel has four, THEN the jewel shall count as finished.
- **E07-REQ-03 — Minimum:** IF a finished jewel without a hit can hold an active triple without a price, THEN the calculation shall return the chance with that jewel as a hit as the upper bound.
- **E07-REQ-04 — Order:** The board shall order by the chance of a hit, then by the chance of a jackpot.
- **E07-REQ-04 — No chance:** IF a magic jewel has no chance of a hit, THEN the board shall leave it out.
- **E07-REQ-04 — Filters:** The Jewel Type, Archetype and modifier filters shall remove rows without a change to a chance.
- **E07-REQ-04 — Best third modifiers:** Each row shall hold up to three completions of its magic jewel at or above the Payout Threshold, the dearest first, each with its price trust.
- **E07-REQ-04 — Still being priced:** IF a Jewel Type is over the bound of PA-15, THEN the board shall return it apart from the ranked list, with its counts.
- **E07-REQ-05 — Budget:** The calculation shall meet the budget of `AD-54` for the three types together.

## Invariants & Boundaries

- Binding invariants:
  - `INV-8` (A missing price is never zero)
  - `INV-12` (Active league only)
  - `INV-19` (Pruned is out)
  - `INV-25` (A chance without all prices is a minimum)
- Touched files: `packages/core/src/rare-jewels/` and the exports of `packages/core`.
- Must not change: `packages/web`, `packages/sync`, `packages/advisor`, and every file in `data/`.
- The legality comes from the pool of `AD-53`. This story writes no second rule for it.

## Verification

| Check | How |
| --- | --- |
| The worked example of the PRD | Unit tests: 50%, and 37.5% with the excluded pair |
| The sum over all ways to finish | A second, naive calculation on random small pools with exclusions gives the same chances |
| Real data | Row by row against the Python prototype for Emerald at 1 Divine, and a table against the coordinator's rough script |
| No price, one price, no legal completion | Unit tests with small fixtures |
| Budget of `AD-54` | A timed test under the `RANK_BUDGET_TIMING` rule |
| Rule 6 of the review brief | Count the rows of each type on the committed data |

## References

- epic — docs/initiative-rare-jewels/tickets/epic-craft-tab/epic-craft-tab.md
- prd — docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md, *Craft tab*, PA-15
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md, AD-54
- domain — docs/domain/game-mechanics.md, GM-15, GM-16, GM-87

## Notes

- Decision: 2027-01-01, the coordinator asked for one more code review at high depth after this story, because the whole tab rests on the calculation.
