---
id: 2
type: story
title: "Copy a stash search with one click"
parent: epic-stash-search
covers: [E06-REQ-06, E06-REQ-07, E06-REQ-08, E06-REQ-09]
okrs: []
invariants: [INV-15, INV-16, INV-18, INV-24]
context:
  - docs/initiative-rare-jewels/tickets/epic-stash-search/ux-epic-stash-search/ux-epic-stash-search.md
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/EXPERIENCE.md
  - packages/web/src/rare-jewels/ModeViews.tsx
  - packages/web/src/rare-jewels/mode-filters.ts
  - packages/web/src/rare-jewels/rare-jewel-artifacts.ts
  - packages/web/src/pick-up-filter/PickUpFilter.tsx
  - packages/web/src/list/row/trust-words.test.ts
  - _bmad/custom/prompts/agent-browser-checks.md
after: [1, "5.3"]
refined: false
hitl: true
risk: medium
---

# Copy a stash search with one click

## Description

Before this story, the player compares each jewel with the list by eye. After it, six buttons stand above the views: Jackpot and Good, each for Ruby, Emerald and Sapphire. One click copies the text, and one line says what it covers.

## Requirements

- **E06-REQ-09 — Pool on the page:** The mode shall get the jewel pool in a small file that the build or a tool makes, and not fetch `weights.json` for it.
- **E06-REQ-09 — Off the main thread:** The page shall build the texts without a pause that the player can notice.
- **E06-REQ-06 — One click:** WHEN the player clicks a button, the page shall copy the finished text, with no wait and no other step.
- **E06-REQ-06 — Never old:** IF the data or the Payout Threshold changed and the new text is not ready, THEN the page shall not copy the old text.
- **E06-REQ-07 — Coverage:** The strip shall show the coverage line of the UX companion for the button in use.
- **E06-REQ-07 — Every build:** A change of the Jewel Type, Archetype or modifier filter shall not change a text or its words (OQ-57).
- **E06-REQ-08 — Off with a reason:** IF a search has no text (`no-price`, `none-at-limit` or `no-text`), THEN its button shall be off and the reason shall show as text.
- **E06-REQ-08 — Missing pool:** IF the jewel pool does not load, THEN one line shall replace the strip and the views shall work.
- **E06-REQ-09 — Credit:** IF the published pool holds the affix names, THEN the strip shall name poe.re as their source, because its data terms ask for a credit.
- **E06-REQ-08 — Copy refused:** IF the browser refuses the copy, THEN the page shall show the text in a field, selected.

## Invariants & Boundaries

- Binding invariants:
  - `INV-15` (Crafting Bases and Advisor untouched)
  - `INV-16` (No cost to Crafting Bases)
  - `INV-18` (Never colour alone)
  - `INV-24` (A search never claims more than it covers)
- Touched files: `packages/web/src/rare-jewels/`, `tools/prune-pages.mjs`, and `packages/web/src/list/row/trust-words.test.ts` for the revision only. IF the pool travels as a file, THEN its schema goes into `packages/contracts/src/rare-jewels/` first, as a change of its own.
- Touched document: `EXPERIENCE.md`, with the text of the UX companion as the owner confirmed it.
- Must not change: `App.tsx`, the rows of the three views, `packages/advisor`.
- The page computes no count of its own. It shows what `core` returns.

## Verification

| Check | How |
| --- | --- |
| Each state and string of the UX companion | Component tests |
| The copied text equals the text from `core` | Component test, and a browser check that reads the clipboard |
| Crafting Bases loads nothing new | The test of `AD-51`, extended by the pool file |
| Rule 7 of the review brief | Read the strip as a player: each word, each control, each button that is off |
| The page stays quick | A change of the Payout Threshold shows its rows before the texts are ready |
| UJ-17 | Owner step: copy and paste all searches in a stash tab that holds only jewels. A jewel that holds a priced jackpot triple must light up. Then compare ten marked jewels with the leaderboard |

## References

- epic — docs/initiative-rare-jewels/tickets/epic-stash-search/epic-stash-search.md
- ux — docs/initiative-rare-jewels/tickets/epic-stash-search/ux-epic-stash-search/ux-epic-stash-search.md
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md, AD-50, AD-51, AD-53
