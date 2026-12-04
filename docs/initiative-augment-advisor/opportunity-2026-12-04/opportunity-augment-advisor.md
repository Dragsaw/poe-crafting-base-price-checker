---
title: "Augment advisor: is the item-in-hand decision worth an initiative?"
template: opportunity
version: 1.3.0
status: final
created: "2026-12-04"
updated: "2026-12-04"
sources:
  - PRODUCT.md
  - docs/prds/prd-poe-crafting-base-price-checker-2026-09-12/prd.md (§2.2, §6, FR-26, FR-35, FR-36)
  - docs/domain/game-mechanics.md
  - docs/reviews/investigations/crafted-ev-2026-11-30/crafted-ev-2026-11-30.md (F1, F2)
  - packages/core/src/probability.ts (combinationSplit, secondDraw)
  - data/weights.json (Staves prefix pool)
---

# Augment advisor: is the item-in-hand decision worth an initiative?

Stage: exploration. The owner's answers in an interview on 2026-12-04 are the evidence. This document states the problem only. Solution ideas are parked at the end.

## Table of Contents

- [Problem](#problem): two decisions on one item, made in a batch at the vendor
- [Who has it](#who-has-it): the owner alone
- [How big](#how-big): about 7 min of each hour, about 3 s per item
- [Alternatives](#alternatives): memory, a slow trade tool, the trade site
- [Why us](#why-us): precomputed prices and odds already exist
- [Why now](#why-now): the Pick-up Filter works, and the vendor is the bottleneck
- [Success measures](#success-measures): 30 s to 5 s per inventory
- [Critical success factors](#critical-success-factors): fast in-game read, terms of service
- [Recommendation](#recommendation): go, with a kill condition
- [Parked solution ideas](#parked-solution-ideas)

## Problem

There are two decisions on one item, in sequence (owner, 2026-12-04):

1. **One modifier:** augment it, or vendor it.
2. **Two modifiers, after the augment:** sell it to another player, or vendor it.

A one-modifier item is not sold to players. "Sell to players" is the outcome of the second decision.

Where the item comes from (owner, 2026-12-04):

- Mostly the player's own transmute on a white base the Pick-up Filter marked *craft* (FR-36).
- Less often, a magic drop marked *check the rolls* (FR-36) that has one modifier when identified.
- Less often, another magic drop picked up for a different reason.

When the decision happens (owner, 2026-12-04): in a batch, at the vendor, never inside a map.

What a good decision is (owner, 2026-12-04): a fast one. Any reasonable answer is good if it comes quickly. The player's time matters more than the last fraction of a divine.

## Who has it

The owner alone, as for the price checker (owner, 2026-12-04; price checker PRD §2.2). Other players are not designed for.

## How big

| Step | Figure | Source |
| --- | --- | --- |
| Items decided per hour | about 144 | owner, 2026-12-04; same figure as the price checker's PRD §6 |
| Time to sort one full inventory at the vendor today | about 30 s | owner, 2026-12-04 |
| Inventories per hour | about 14 | owner's estimate, 2026-12-04 |
| Items per inventory | about 10 | 144 / 14 |
| Time per item at the vendor today | about 3 s | 30 s / 10 |
| Sorting time per hour of play | about 7 min (about 12% of the hour) | 14 × 30 s |

A tool must decide one item in under about 3 s, the time it takes today, or it saves nothing.

## Alternatives

How the player decides today (owner, 2026-12-04): from memory. When memory fails, the player uses a trade tool or the trade site.

| Alternative | What it costs the player | Where it falls short |
| --- | --- | --- |
| Memory | Nothing, when it holds | It fails on items the player does not remember. |
| A trade tool | Time: it queries the trade site live for each item (owner, 2026-12-04) | Much slower than 3 s. It prices the item as it is and says nothing about augmenting (owner, 2026-12-04). |
| The trade site by hand | More time than the tool | Slower still, and also silent on augmenting. |

No alternative answers decision 1 (augment or vendor) except the player's memory.

## Why us

The answer can come from data synced in advance, with no live query. The price checker already has that data and the model:

- Prices for tracked two-modifier Combinations, which answer decision 2 for those Combinations (FR-1).
- The odds model. For a known first modifier, core already computes which tracked Combinations the augment can still complete, and with what probability. This is the "useful transmute" test of the stop-early rule (FR-26; `combinationSplit` and `secondDraw` in `packages/core/src/probability.ts`). That test answers decision 1.
- The weights file resolves the game's item text to a modifier tier. Example: "Tier 8, 50–68% increased Lightning Damage" on Staves matches exactly one prefix tier in `data/weights.json`.

The trade tool the owner uses has neither precomputed prices nor odds.

## Why now

The condition that the price checker's PRD set for this work holds: "the strongest v2 candidate if the pickup list proves its value" (PRD §6). The owner says the Pick-up Filter works, and sorting items at the vendor is now the bottleneck (owner, 2026-12-04).

## Success measures

| Measure | Today | Target | Source |
| --- | --- | --- | --- |
| Time to sort one full inventory at the vendor | about 30 s | about 5 s | owner, 2026-12-04 |

At about 10 items per inventory, the target is about 0.5 s per item. That wins back about 6 min per hour of play (14 × 25 s). The idea has not worked if sorting a full inventory still takes much more than 5 s.

## Critical success factors

| # | Factor | True today? |
| --- | --- | --- |
| 1 | The tool reads an item's modifiers from the game and shows its mark in about 0.5 s per item, without the player leaving the game window. | No. Unknown whether it is possible. |
| 2 | That way of reading and showing, and any vendoring by the tool, is allowed by the game's terms of service. | No. Not checked. |
| 3 | Decision 1 is answerable from precomputed data, given the first modifier. | Yes. Core's stop-early test (FR-26). |
| 4 | Decision 2 is answerable from precomputed data. | Partly. Tracked Combinations have prices. An untracked two-modifier item has none, so the tool needs a rule for it. |
| 5 | The data is fresh enough to act on. | Partly. As fresh as the price checker's last sync. |

Factors 1 and 2 are the risks.

## Recommendation

**Go** to the next stage, options and risks (owner, 2026-12-04).

Kill condition: if no way within the terms of service exists to read and mark an item in about 0.5 s inside the game, stop. A slower tool loses to the player's memory. Evidence that would change this to a no-go: the terms-of-service check fails, or reading item text that fast is not possible.

## Parked solution ideas

- Read the item from the clipboard (the game's advanced copy of an item), and say what to do with it.
- Batch mode at the vendor (owner, 2026-12-04): with the vendor window open and a full inventory, the player presses a hotkey and hovers over each item. The tool marks each item, or sells it to the vendor itself. The second form automates an in-game action and goes to the terms-of-service check in the options stage.
