---
id: 2
type: story
title: "Show the 3-Mod Leaderboard and the Mod-Synergy Summary"
parent: epic-lazy-rare-jewels-web
covers: [E05-REQ-05, E05-REQ-06, E05-REQ-12]
okrs: [OKR-3]
invariants: [INV-8, INV-12, INV-18, INV-19, INV-21]
context:
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md
  - docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/EXPERIENCE.md
  - docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/DESIGN.md
  - packages/web/src/shared/ShowMore.tsx
  - packages/web/src/shared/SegmentedGroup.tsx
  - packages/web/src/shared/money.ts
  - packages/web/src/list/trade-link.ts
  - packages/web/src/list/row/trust-words.ts
  - packages/web/src/threshold/threshold-storage.ts
  - packages/web/src/threshold/PayoutThreshold.tsx
  - packages/web/src/list/row/trust-words.test.ts
after: [1, "4.1"]
refined: true
hitl: false
risk: medium
---

# Show the 3-Mod Leaderboard and the Mod-Synergy Summary

## Description

The frame of story 5.1 gets its first two views and its filters.

**Leaderboard.** Each row shows one triple with its price, trust mark and trade link. A closed group holds the triples without a price.

**Synergy.** Two lists show single modifiers and pairs. The hit rate stands beside the median, because the median alone can mislead. One action changes the order.

**Filters.** Jewel type, archetype, modifiers and the Payout Threshold apply to every view. Only the threshold survives a reload.

`core` filters, orders and computes (story 4.1). The page prints the result with the words of `EXPERIENCE.md`.

## Requirements

- **E05-REQ-05 (OKR-3) — Leaderboard:** The Leaderboard view shall show the rows of `rankRareJewels` with the columns of `EXPERIENCE.md`.
- **E05-REQ-05 — No-price group:** The view shall show the triples without a price in one closed group, with the reason for each.
- **E05-REQ-05 — Trade link:** The view shall show a trade link only under the link rule of `AD-51`.
- **E05-REQ-05 — Trust:** Each price shall carry its trust mark with the words that Crafting Bases uses.
- **E05-REQ-06 (OKR-3) — Synergy:** The Synergy view shall show the anchors of `summariseModSynergy` in two lists, single modifiers and pairs.
- **E05-REQ-06 — Hit rate:** Each synergy row shall show the hit rate beside the median, without a hover.
- **E05-REQ-06 — Order:** One control shall change the synergy order between median price and qualifying count.
- **E05-REQ-06 — Completions:** WHEN the player opens a pair, the row shall show its best third modifiers with their prices.
- **E05-REQ-06 — Absent figure:** IF a figure is absent, THEN the cell shall show state 58.
- **E05-REQ-12 — Filters:** Each filter change shall apply at once to the open view.
- **E05-REQ-12 — Own threshold:** The mode shall store its Payout Threshold under its own storage key.
- **E05-REQ-12 — Threshold range:** The threshold control of the mode shall accept 0 to 2 Divine, on the slider and in the typed figure.
- **E05-REQ-12 — Stored threshold:** IF the stored threshold of the mode is above 2 Divine or not a number, THEN the mode shall use its default.
- **E05-REQ-12 — UX text:** `EXPERIENCE.md` shall hold the text of *Change of EXPERIENCE.md* below.
- **E05-REQ-12 — Row limit:** Each list shall show its first 20 rows and the `show-more` control.
- **E05-REQ-12 — State 53:** IF no active triple has a price in the active league, THEN the mode shall show state 53.
- **E05-REQ-12 — State 54:** IF some triples have a price and others are not yet searched, THEN the mode shall show state 54.
- **E05-REQ-12 — State 55:** IF the filters match nothing and state 53 does not hold, THEN the view shall show state 55.
- **E05-REQ-12 — Text of a stat:** IF a stat has no catalogue text, THEN the mode shall print its stat id.
- **E05-REQ-12 — Footer:** The mode shall show a footer with the meaning of each trust mark and the asking-price sentence.
- **E05-REQ-12 — Own footer:** The footer of the mode shall hold no crafting-base item.

## Invariants & Boundaries

- Binding invariants:
  - `INV-8` (A missing price is never zero)
  - `INV-12` (Active league only)
  - `INV-18` (Never colour alone)
  - `INV-19` (Pruned is out)
  - `INV-21` (Links open the active league)
- Touched files: `packages/web/src/rare-jewels/`, `threshold/PayoutThreshold.tsx` and `threshold/threshold-storage.ts` for an optional upper end, `list/row/trust-words.test.ts` for the revision, `list/FooterLegend.tsx`, `list/row/MarkSlot.tsx` and `list/expansion/ExpansionLine.tsx` for optional parameters and exports, the last line of `test/pages-build/crafting-bases-bundle.test.ts`, one entry in `docs/stories/deferred-work.md`, and their tests.
- Touched document: `EXPERIENCE.md`, only as *Change of EXPERIENCE.md* states.
- A shared component from `shared/`, `list/` or `threshold/` is imported as it is. If one needs a new parameter, add an optional one and list the file in the story record.
- Must not change: `App.tsx`, the Crafting Bases threshold, its range of 0 to 3 Divine and its storage key, `packages/core`, `packages/advisor`. One exception: `packages/core/package.json` gets `"sideEffects": false`. Without it, the bundler puts the rare-jewels code of `core` in the entry script of Crafting Bases, and `crafting-bases-bundle.test.ts` fails.
- The page computes no median, rate, order or filter of its own.
- Non-goal: the Jackpots view. Story 5.3 adds it.

## Change of EXPERIENCE.md

Make this change in *Rare Jewels mode*. Set the next revision, and change the pin in `trust-words.test.ts` in the same commit. Interaction 1 does not change.

In *Interactions*, add this text at the end of item 12:

```text
The Payout Threshold works as in Interaction 1, but its range is `0` to `2` Divine.
```

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E05-REQ-05 | A dataset with priced triples of three jewel types | Rows in the order of `core`, with the columns of `EXPERIENCE.md` | Vitest, `web` project |
| E05-REQ-05, INV-8, INV-19 | Triples in each price state, and a pruned one | The group with its count and reasons, no figure, and no pruned triple | Vitest, `web` project |
| E05-REQ-05, INV-21 | A `lastSearchLeague` that is active, another league, or absent. An absent `lastSearchId` | A link only in the first case | Vitest, `web` project |
| E05-REQ-05, INV-18 | A rough and an unreliable price | A visible mark and its words | Vitest, `web` project |
| E05-REQ-06 | The PRD example of anchors A and B | A first with `2 of 40 qualify (5%)` beside its median. After one click, B first | Vitest, `web` project |
| E05-REQ-06 | An anchor with no price, and one with none that qualifies | The two texts of state 58 | Vitest, `web` project |
| E05-REQ-12 | Two archetypes and two modifiers | Any archetype, both modifiers, in both views | Vitest, `web` project |
| E05-REQ-12, INV-15 | A new threshold, then a reload, then Crafting Bases | The mode keeps its value. The Crafting Bases value is unchanged | Vitest, `web` project |
| E05-REQ-12 | The slider at its upper end, then a typed `2.5` and a blur | `2.00` in both cases, and the views use 2 Divine | Vitest, `web` project |
| E05-REQ-12 | A stored value of `2`, then of `2.5` | 2.00, then the default | Vitest, `web` project |
| E05-REQ-12, INV-15 | The Crafting Bases control, with a stored `3` | It shows 3.00, and its slider still ends at 3 | Vitest, `web` project |
| E05-REQ-12 | A complete pass in which some triples have no listing and one is `unresolvable` | No statement | Vitest, `web` project |
| E05-REQ-12 | A narrow filter that matches only triples without a price, during and after the first pass | Never state 53 | Vitest, `web` project |
| E05-REQ-12 | A stat with no catalogue text | The stat id, and no crash | Vitest, `web` project |
| E05-REQ-12, INV-15 | The footer of the mode, then of Crafting Bases | The trust marks and the asking-price sentence only. Then the present items | Vitest, `web` project |
| E05-REQ-06 | One modifier on two jewel types, with the type filter on `All` | Two rows, each with its Jewel Type | Vitest, `web` project |
| E05-REQ-12 | 45 rows | 20, then more after the control | Vitest, `web` project |
| E05-REQ-12, INV-12 | All prices from another league. Some triples not yet searched. Filters with no match | States 53, 54 and 55 | Vitest, `web` project |
| E05-REQ-05, E05-REQ-06 | UJ-11 and UJ-12 in the browser with fixture data | Each flow completes. Text contrast is at least 4.5:1. | `agent-browser`, by the repository's check list |

Verify: `pnpm exec vitest run --project web rare-jewels`, the browser check, then `pnpm check`.

## References

- parent — docs/initiative-rare-jewels/tickets/epic-lazy-rare-jewels-web/epic-lazy-rare-jewels-web.md, Requirements
- prd — docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md, Price and view rules, UJ-11, UJ-12, UJ-16
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md, AD-49, AD-51
- architecture — docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md, AD-4, AD-24
- ux — docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/EXPERIENCE.md, Rare Jewels mode, states 53 to 55 and 58, Interactions 12 and 13
- ux — docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/DESIGN.md, Rare Jewels mode

## Notes

- Assumption: PA-5. The default order and the support bound are working defaults that the owner can change.
- Assumption: PA-6. The filter meaning and the limit of 20 rows are working defaults that the owner can change.
- Assumption: the UX section *Rare Jewels mode* is provisional. The owner can change its words and layout.
- Decision: 2026-12-31, the owner decided that the threshold control of this mode ends at 2 Divine. The Crafting Bases control does not change.
- Assumption: the threshold control keeps the default and the steps of Crafting Bases, because no document states others.
- `threshold-storage.ts` fixes the upper end in `THRESHOLD_MAX`, `clampThreshold` and `readStoredThreshold`. Each needs an optional upper end, with 3 as the default.
- Stories 5.2, 5.4 and 5.3 each set the next revision of `EXPERIENCE.md`. The one that merges second takes the revision after it.
- If state 54 and state 55 both hold, state 55 shows, because the player caused it.
- `FooterLegend` holds fixed crafting-base items. An optional parameter for the items lets this mode reuse it.
- The browser check runs on a copy of the built page with sample files, as the notes of story 5.3 describe. It never edits `data/`.
