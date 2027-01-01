---
type: epic
title: "Craft tab for magic jewels"
parent: initiative-rare-jewels
covers: [CAP-8]
okrs: [OKR-3]
invariants: [INV-8, INV-11, INV-12, INV-15, INV-16, INV-18, INV-19, INV-21, INV-25]
sources:
  - docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md
companions:
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/EXPERIENCE.md
  - docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/DESIGN.md
  - docs/domain/game-mechanics.md
after: []
refined: true
risk: medium
---

# Craft tab for magic jewels

## Description

Delivers PRD E07 (CAP-8). The owner buys magic jewels in bulk and crafts them to rare jewels. The synergy summary did not say which magic jewel to buy. The Craft tab takes its place and says it: each row is a magic jewel, with the chance that a craft ends in a valuable jewel.

## Outcome

The player opens one tab, reads the best pairs to buy, and opens the trade search for one of them (UJ-12, UJ-18).

## OKRs

- **OKR-3 — Pre-session lookup time:** The tab shall answer "which magic jewel do I buy" on its first screen. The owner's timed check of the initiative measures it.

## Invariants

- **INV-8 — A missing price is never zero:** The epic shall obey the PRD's `INV-8`.
- **INV-11 — Equal odds, and the page says so:** The epic shall obey the PRD's `INV-11`.
- **INV-12 — Active league only:** The epic shall obey the PRD's `INV-12`.
- **INV-15 — Crafting Bases and Advisor untouched:** The epic shall obey the PRD's `INV-15`.
- **INV-16 — No cost to Crafting Bases:** The epic shall obey the PRD's `INV-16`.
- **INV-18 — Never colour alone:** The epic shall obey the PRD's `INV-18`.
- **INV-19 — Pruned is out:** The epic shall obey the PRD's `INV-19`.
- **INV-21 — Links open the active league:** The epic shall obey the PRD's `INV-21`.
- **INV-25 — A chance without all prices is a minimum:** The epic shall obey the PRD's `INV-25`.

## Requirements

- **E07-REQ-01 — Chance:** The calculation shall give the exact chance of a hit and of a jackpot for each magic jewel, by the PRD's *Craft tab* rule.
- **E07-REQ-02 — Legal jewels:** The calculation shall return a row for each magic jewel that can exist, and for no other.
- **E07-REQ-03 — Minimum:** IF a finished jewel without a hit can hold an active triple without a price, THEN the calculation shall return the upper bound of the chance too.
- **E07-REQ-04 — List:** The board shall apply the filters, the order, the best third modifiers and the split by Jewel Type of the PRD.
- **E07-REQ-05 — Budget:** The calculation shall meet the budget of `AD-54`, away from the main thread.
- **E07-REQ-06 — Tab:** The page shall show the tab as `EXPERIENCE.md`, *Craft tab*, describes it, so that its first screen answers what to buy (OKR-3).
- **E07-REQ-07 — Plain words:** The tab shall say in words that the chances assume equal odds and that the prices are asking prices.
- **E07-REQ-08 — Unfinished prices:** IF a Jewel Type is still being priced, THEN the tab shall show it in its own section, below the ranked list.
- **E07-REQ-09 — Failure:** IF the calculation is not available, THEN the tab shall say so and the other views shall work.
- **E07-REQ-10 — Trade link:** The tab shall link each row to the search for that magic jewel, by the PRD's *Craft tab* rule (GM-88, GM-90).
- **E07-REQ-11 — No synergy summary:** The product shall hold no view, code or word that only the synergy summary needed.

## Story Coverage Matrix

| Story | Slice | Requirements covered | Binding invariants | OKRs |
| --- | --- | --- | --- | --- |
| 7.1 | The chances and the board in core | E07-REQ-01, E07-REQ-02, E07-REQ-03, E07-REQ-04, E07-REQ-05 | INV-8, INV-12, INV-19, INV-25 | none |
| 7.2 | The Craft tab on the page, and the end of the synergy summary | E07-REQ-06, E07-REQ-07, E07-REQ-08, E07-REQ-09, E07-REQ-10, E07-REQ-11 | INV-11, INV-15, INV-16, INV-18, INV-21, INV-25 | OKR-3 |

## Done when

- Tests prove the *Craft tab* rule of the PRD with its worked example.
- The player completes UJ-18 on the published site (OKR-3).
- A test proves that Crafting Bases loads no new code or data.

## Boundaries

- Non-goal: the most to pay for a magic jewel (PRD, *Later*).
- Non-goal: measured odds or spawn weights (PRD, *Never*).
- Non-goal: a craft that stops before four modifiers. The orbs cost nothing beside the jewel.
- Touch point: the web worker and the pool file of E06. Story 7.2 adds a second kind of request.
- Touch point: `EXPERIENCE.md` and `DESIGN.md` with their pinned revisions.

## References

- parent — docs/initiative-rare-jewels/initiative-rare-jewels.md, Capabilities
- prd — docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md, *Craft tab*, UJ-12, UJ-18, PA-15
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md, AD-53, AD-54
- ux — docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/EXPERIENCE.md, *Craft tab*
- design — docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/DESIGN.md, *Rare Jewels mode*
- domain — docs/domain/game-mechanics.md, GM-10, GM-15, GM-16, GM-66, GM-87 to GM-90

## Notes

- Decision: 2027-01-01, the owner approved the tab, its columns, its order and a mockup. The PRD's *Owner decisions* holds them.
- Decision: 2027-01-01, coordinator default: no epic PRD and no epic UX run. The initiative PRD and the UX documents hold the rule, the states and the strings.
- Decision: 2027-01-01, coordinator default: two stories. 7.1 changes nothing on screen, so its calculation gets a review of its own before the page uses it.
- Decision: 2027-01-01, coordinator default: the Archetype filter chooses the magic jewels and changes no chance. `EXPERIENCE.md`, *Craft tab*, holds the reason.
- Decision: 2027-01-01, coordinator default: a row says "at least" only when the missing prices could change the printed percent. The first draft marked each row with any missing price. That was 147 of 995 Emerald pairs, for a possible change of less than one point on most of them.
- Decision: 2027-01-01, coordinator default: a Jewel Type counts as still being priced while more than 1 in 20 of its active triples have no answer (PA-15).
- Decision: 2027-01-01, the coordinator tested a sample link in a signed-in browser. The site accepts a search in its address (GM-88), so the column shows from the start. Not tested: a visitor who is not signed in, a single modifier, Ruby and Sapphire.
- Decision: 2027-01-02, the owner decided what the link of a single modifier finds. The PRD's *Owner decisions* holds it, and GM-88 and GM-90 hold what is tested.
- Note: 2027-01-02, the owner's first reaction: the tab "does seem useful". Other comments come later. This does not accept each word of the tab.
- Open question: GM-87, are the odds of a jewel craft equal? No source confirms it.
