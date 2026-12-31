---
id: 4
type: story
title: "Price a triple from jewels with at least its three modifiers"
parent: epic-exact3-trade-sync
covers: [E03-REQ-01, E03-REQ-08, E03-REQ-13, E03-REQ-14]
okrs: [OKR-2]
invariants: [INV-5, INV-7, INV-8, INV-13, INV-15, INV-23]
context:
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md
  - docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/EXPERIENCE.md
  - docs/domain/game-mechanics.md
  - packages/contracts/src/rare-jewels/canonical-key.ts
  - packages/sync/src/rare-jewels/search-body.ts
  - packages/sync/src/rare-jewels/run-start.ts
  - packages/web/src/rare-jewels/mode-copy.ts
  - ops/pi/README.md
  - fixtures/README.md
after: [2]
refined: true
hitl: false
risk: high
---

# Price a triple from jewels with at least its three modifiers

## Description

The first search found only jewels with exactly three modifiers, and most triples had no listing or one. The owner decided on 2026-12-31 to search for jewels with at least the three modifiers.

This story removes the filter on the number of modifiers and everything that exists only for it. It gives each price a new key, so that no result of the earlier search shows as a present one. It corrects each text of the page that says or implies exactly three modifiers.

The sync host takes the change by itself at a tick, with old results in its files. No step by hand is necessary there.

## Requirements

- **E03-REQ-01 — Body:** `buildRareJewelSearchBody` shall return the body of `AD-48`, with the three stat ids and no other stat filter.
- **E03-REQ-01 — Offline price:** The dry run shall price the captured triple from the present body.
- **E03-REQ-08 — No count gate:** The run shall start without a check for a stat that counts modifiers.
- **E03-REQ-13 — Key:** `rareJewelCanonicalKey` shall start with the element that `AD-47` states.
- **E03-REQ-13 — New pass:** WHEN the files hold only results of the earlier search, the sync shall search every active triple again, from the first one in order.
- **E03-REQ-13 — Dropped results:** The first dataset that the sync writes shall hold no key of the earlier search.
- **E03-REQ-13 — Kept pauses:** The sync shall obey a trade pause and a login hold-off that stand beside old completed keys.
- **E03-REQ-13 — Page:** The page shall show no price, no empty result and no link from the earlier search.
- **E03-REQ-13 — Deploy:** The data tests shall accept a published file with keys of the earlier search.
- **E03-REQ-14 — Meaning of a price:** Each view shall state in its footer that a priced jewel can have a fourth modifier.
- **E03-REQ-14 — Corrected words:** The jackpot statement, state 62, the hover words of `lift` and the label of ↗ shall have the words of `EXPERIENCE.md`.

## Invariants & Boundaries

- Binding invariants:
  - `INV-5` (At least the three modifiers)
  - `INV-7` (Trade limits hold across a switch)
  - `INV-8` (A missing price is never zero)
  - `INV-13` (Frozen crafting-base snapshot)
  - `INV-15` (Crafting Bases and Advisor untouched)
  - `INV-23` (Results of the present search only)
- Must not change: the price rule, the formulas of Jackpots, `data/`, the `kind` of a tracked entry, Crafting Bases, the Advisor, `ops/pi/tick.sh`.
- Non-goal: an option or a fallback for the earlier search, and a comparison of the two.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E03-REQ-01, INV-5 | One triple of each jewel type | The serialised body equals the `AD-48` text | Vitest, `sync` |
| E03-REQ-01 | The two captured files | The triple is `priced` in the dry run | Vitest, `sync` |
| E03-REQ-08 | A catalogue without the count stat | The run prices as usual | Vitest, `sync` |
| E03-REQ-13, INV-23 | Old dataset with a price, an empty result and an unresolvable entry, and old progress with each key complete | Each active triple is searched once, in key order. The new dataset and progress hold no old key | Vitest, `sync` |
| E03-REQ-13, INV-7 | Old progress with a `notBefore` ahead, and with an `authHoldOffUntil` | The run is deferred with no request. The hold-off stays in the new progress file | Vitest, `sync` |
| E03-REQ-13, INV-8 | The page with an old dataset | State 53, each triple in the no-price group, no old figure and no link | Vitest, `web`, and the built page |
| E03-REQ-13 | An old dataset, report and progress in the check of `pnpm test:data` | No problem reported. A key of a crafting base still fails | Vitest, `data` |
| E03-REQ-14 | Each of the three views | The footer sentence shows | Vitest, `web`, and the built page |
| E03-REQ-14 | An open jackpot, four chosen modifiers, a link | The words of `EXPERIENCE.md` | Vitest, `web`, and the built page |

Verify: `pnpm check`, then the browser checks of the result file at 1080 by 900 and 600 by 900.

## References

- parent — docs/initiative-rare-jewels/tickets/epic-exact3-trade-sync/epic-exact3-trade-sync.md, Requirements
- prd — docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md, INV-5, INV-23, *Price and view rules*, PA-12
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md, AD-46, AD-47, AD-48, A-12
- ux — docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/EXPERIENCE.md, *Rare Jewels mode*
- domain — docs/domain/game-mechanics.md, GM-67, GM-68

## Notes

- Decision: 2026-12-31, owner: at least three modifiers, with no comparison test first and no option for the earlier search.
- Decision: 2026-12-31, the key changes and not the file names. New file names would lose the trade pauses of the progress file, and the publish tick would stop at the old files.
- Risk high, because a mistake shows a wrong price as a right one. Check beyond the criteria: the built page with a copy of old data.
- Rule 6 of the review brief: the two worked examples stand in the PRD, *4-Mod Jackpot view*. No rule hides, marks or filters a row anew.
- Rule 7 of the review brief: the only new sentence is in the footer. A player who reads `2 prefixes, 1 suffix` on a row reads the three named modifiers, and the footer says that a jewel can have one more.
- Open question, for the owner, after the first full pass: shall a full jackpot carry a mark when its four prices are equal and rest on one listing each (PA-12)? Recommendation: count such rows first, and add the mark if they stand among the first 20.
