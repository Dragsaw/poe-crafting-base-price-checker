---
id: 2
type: story
title: "Show the magic jewels to buy on the Craft tab"
parent: epic-craft-tab
covers: [E07-REQ-06, E07-REQ-07, E07-REQ-08, E07-REQ-09, E07-REQ-10, E07-REQ-11]
okrs: [OKR-3]
invariants: [INV-11, INV-15, INV-16, INV-18, INV-21, INV-25]
context:
  - docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/EXPERIENCE.md
  - docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/DESIGN.md
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - packages/web/src/rare-jewels/ModeViews.tsx
  - packages/web/src/rare-jewels/stash-search/build-queue.ts
  - packages/web/src/rare-jewels/stash-search/stash-search.worker.ts
  - packages/web/src/list/trade-link.ts
  - test/pages-build/crafting-bases-bundle.test.ts
  - _bmad/custom/prompts/agent-browser-checks.md
after: [1, "5.3", "6.2"]
refined: true
hitl: true
risk: medium
---

# Show the magic jewels to buy on the Craft tab

## Description

Before this story, the second view of the mode shows medians of modifiers and pairs. After it, that place holds the Craft tab, which ranks the magic jewels to buy. A person does one step: UJ-18 on the published site.

## Requirements

- **E07-REQ-06 — Tab:** The mode shall show `Craft` between `Leaderboard` and `Jackpots`.
- **E07-REQ-06 — Switch:** WHEN the player opens the tab for the first time, the tab shall show pairs.
- **E07-REQ-06 — Quick page (OKR-3):** The page shall stay usable while the chances are calculated.
- **E07-REQ-06 — New threshold:** WHEN the Payout Threshold changes, the tab shall keep the last list with its own limit in the heading until the new list arrives.
- **E07-REQ-06 — Narrow window:** IF the window is narrower than the list, THEN the tab shall stay inside the window, and the list shall scroll sideways in its own frame.
- **E07-REQ-07 — Introduction:** The tab shall show the introduction of `EXPERIENCE.md` above the list.
- **E07-REQ-07 — Every build:** WHILE an Archetype is chosen, the tab shall say that a chance counts hits of every build.
- **E07-REQ-08 — Minimum in words:** IF a chance is a minimum, THEN the row shall say so in words.
- **E07-REQ-08 — Own section:** IF a Jewel Type is still being priced, THEN the tab shall show its rows and its count below the ranked list.
- **E07-REQ-08 — No price:** IF a Jewel Type has no price, THEN the tab shall say so and show no row for it.
- **E07-REQ-09 — Failure:** IF the worker or the pool does not load, THEN the tab shall show the statement of state 72.
- **E07-REQ-09 — Impossible choice:** IF no magic jewel can hold the chosen modifiers, THEN the tab shall show the statement of state 61, 62, 75 or 76.
- **E07-REQ-10 — Link:** Each row shall link to the trade search of `AD-54` in the active league.
- **E07-REQ-10 — Only a click:** The page shall open or load no trade search before the player opens a link.
- **E07-REQ-11 — Removal:** The product shall hold no synergy view, function, string or test.

## Invariants & Boundaries

- Binding invariants:
  - `INV-11` (Equal odds, and the page says so)
  - `INV-15` (Crafting Bases and Advisor untouched)
  - `INV-16` (No cost to Crafting Bases)
  - `INV-18` (Never colour alone)
  - `INV-21` (Links open the active league)
  - `INV-25` (A chance without all prices is a minimum)
- Touched files: `packages/web/src/rare-jewels/`, and in `packages/core` only the removal of the synergy summary.
- Must not change: the rows of Leaderboard and Jackpots, the stash search texts, `packages/advisor`, `packages/sync`, and every file in `data/`.
- The page computes no chance of its own. It shows what `core` returns.

## Verification

| Check | How |
| --- | --- |
| Each state and string of *Craft tab* | Component tests |
| Crafting Bases loads nothing new | The bundle test of `AD-51` |
| The stash search strip still works while the tab calculates | Component test with both workers |
| Rule 7 of the review brief | Read the tab as a player: each word, each figure, each filter |
| Real, missing and half prices, each filter, both switches, narrow window, keyboard | Browser check with screenshots |
| The link | A test compares the address with the sample that the coordinator opened on the trade site. No agent opens it |
| UJ-18 (OKR-3) | Owner step on the published site |

## References

- epic — docs/initiative-rare-jewels/tickets/epic-craft-tab/epic-craft-tab.md
- ux — docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/EXPERIENCE.md, *Craft tab*
- design — docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/DESIGN.md, *Rare Jewels mode*
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md, AD-51, AD-53, AD-54
