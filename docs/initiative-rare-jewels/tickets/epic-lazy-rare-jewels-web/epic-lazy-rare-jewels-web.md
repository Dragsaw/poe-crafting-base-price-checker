---
type: epic
title: "Lazy-loaded Rare Jewels web mode and Pages delivery"
parent: initiative-rare-jewels
covers: [CAP-4, CAP-5, CAP-6]
okrs: [OKR-3]
invariants: [INV-8, INV-10, INV-12, INV-13, INV-15, INV-16, INV-18, INV-19, INV-20, INV-21, INV-22]
sources:
  - docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md
companions:
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md
  - docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/EXPERIENCE.md
  - docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/DESIGN.md
after: []
refined: true
risk: high
---

# Lazy-loaded Rare Jewels web mode and Pages delivery

## Description

Delivers PRD E05 (CAP-6, and the visible part of CAP-4 and CAP-5). The published page gets a second mode with three views: Leaderboard, Synergy and Jackpots. Crafting Bases stays as it is, except after a league change: the prices of the previous league stay under a label until the first price of the new league.

## Outcome

Before a session, the player finds the best triples, anchors and jackpots for one jewel type on one page (OKR-3). Crafting Bases costs nothing extra.

## OKRs

OKR-3, as the PRD's *OKRs* section states. The owner times it after stories 5.3 and 3.3.

## Invariants

- **INV-8 — A missing price is never zero:** The epic shall obey the PRD's `INV-8`.
- **INV-10 — Inferred is visible:** The epic shall obey the PRD's `INV-10`.
- **INV-12 — Active league only:** The epic shall obey the PRD's `INV-12`.
- **INV-13 — Frozen crafting-base snapshot:** The epic shall obey the PRD's `INV-13`.
- **INV-15 — Crafting Bases and Advisor untouched:** The epic shall obey the PRD's `INV-15`.
- **INV-16 — No cost to Crafting Bases:** The epic shall obey the PRD's `INV-16`.
- **INV-18 — Never colour alone:** The epic shall obey the PRD's `INV-18`.
- **INV-19 — Pruned is out:** The epic shall obey the PRD's `INV-19`.
- **INV-20 — Tracked constituents only:** The epic shall obey the PRD's `INV-20`.
- **INV-21 — Links open the active league:** The epic shall obey the PRD's `INV-21`.
- **INV-22 — Frozen prices carry their label:** The epic shall obey the PRD's `INV-22`.

## Requirements

- **E05-REQ-01 — Published files:** The build shall keep the three rare-jewels files of `AD-50` and never publish the progress file.
- **E05-REQ-02 — No cost to Crafting Bases:** WHILE Crafting Bases is open, the page shall load no rare-jewels code or data.
- **E05-REQ-03 — Mode in the address:** The page shall open and change the mode through `?mode`, as `AD-51` states.
- **E05-REQ-04 — Own loader:** Rare Jewels shall load and check only its own files and the shared files of `AD-51`.
- **E05-REQ-05 (OKR-3) — Leaderboard view:** The page shall show the 3-Mod Leaderboard with trust marks, links and a group without a price.
- **E05-REQ-06 (OKR-3) — Synergy view:** The page shall show the Mod-Synergy Summary with the hit rate beside the median, in two orders.
- **E05-REQ-07 — Design entries:** The mode shall use the tokens and marks of `DESIGN.md`, *Rare Jewels mode*.
- **E05-REQ-08 (OKR-3) — Jackpots view:** The page shall show inferred jackpots with their count of priced triples and the lift of each modifier.
- **E05-REQ-09 — Final check:** The epic shall end with a browser check of both modes on the built page.
- **E05-REQ-10 — Frozen prices:** After each league change, Crafting Bases shall show, label and end the old prices as price checker FR-31 states.
- **E05-REQ-11 — Independent failure:** IF data or code of one mode fails, THEN the other mode shall still open.
- **E05-REQ-12 — Filters and states:** The mode shall apply the PRD's filters, row limit and stored threshold, and show the states of `EXPERIENCE.md`.

## Story Coverage Matrix

| Story | Slice | Requirements covered | Binding invariants | OKRs |
| --- | --- | --- | --- | --- |
| 5.1 | Published files, router, frame and failure states | E05-REQ-01, E05-REQ-02, E05-REQ-03, E05-REQ-04, E05-REQ-07, E05-REQ-11 | INV-15, INV-16, INV-18 | OKR-3 |
| 5.2 | Leaderboard, synergy and filters | E05-REQ-05, E05-REQ-06, E05-REQ-12 | INV-8, INV-12, INV-18, INV-19, INV-21 | OKR-3 |
| 5.4 | Label on the old Crafting Bases prices after a league change, and their end | E05-REQ-10 | INV-13, INV-15, INV-18, INV-22 | none |
| 5.3 | Jackpots and the final check | E05-REQ-08, E05-REQ-09 | INV-8, INV-10, INV-12, INV-15, INV-16, INV-18, INV-20, INV-21 | OKR-3 |

## Done when

- The browser check on the built page completes UJ-11 to UJ-13 and finds no change in Crafting Bases.
- A test proves that the plain address loads no rare-jewels code or data.
- With another active league, Crafting Bases shows its prices under the frozen label. With one price of that league, it shows only that price and no label.
- Owner step, after stories 5.3 and 3.3: the owner completes UJ-11 to UJ-13 on the published page and times OKR-3.

## Boundaries

- Non-goal: a change of Crafting Bases ranking, Pick-up Filter or Settings Line (INV-15).
- Non-goal: rare-jewel advice in the Advisor.
- Non-goal: a router dependency or a change of `packages/web/vite.config.ts` (`AD-51`).
- Touch point: `packages/web/src/App.tsx` belongs to Crafting Bases. Only story 5.4 changes it.
- Touch point: tests pin the revisions of `DESIGN.md` and `EXPERIENCE.md`. A story that changes one of them changes its test in the same commit. Story 5.1 changes both. Stories 5.2, 5.4 and 5.3 change `EXPERIENCE.md`.

## References

- parent — docs/initiative-rare-jewels/initiative-rare-jewels.md, Capabilities
- prd — docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md, *Epic map* E05, UJ-11 to UJ-13, UJ-16
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md, AD-50, AD-51
- architecture — docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md, AD-19, AD-24
- ux — docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/EXPERIENCE.md, Rare Jewels mode
- ux — docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/DESIGN.md, Rare Jewels mode

## Notes

- Decision: 2026-12-31, story 5.1 needs only story 2.1, so the frame can start before the valuation exists.
- Decision: 2026-12-31, story 5.3 is last, because its final check covers all three views and the frozen label.
- Decision: 2026-12-31, the owner decided that the first price of the active league ends the frozen prices (story 5.4), and that the threshold control of this mode ends at 2 Divine (story 5.2).
- Decision: 2026-12-31, story 5.4 follows story 5.1, because both change `EXPERIENCE.md` and its revision.
- Decision: 2026-12-31, the owner settled OQ-53 and PA-4 (story 5.4) and the lift warning, PA-7 (story 5.3). Story 5.3 also follows the new story 4.3, so that its filter and rows use the new jackpot rules.
- Assumption: PA-1, PA-3, PA-5, PA-6, PA-10 and PA-11 are working defaults that the owner can change. Each story names those that affect it.
- Assumption: the *Rare Jewels mode* sections of `EXPERIENCE.md` and `DESIGN.md` are provisional.
