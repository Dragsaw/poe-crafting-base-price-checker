---
title: PoE2 game mechanics — reference
type: domain-reference
status: living
created: 2026-11-30
updated: 2026-11-30
---

# PoE2 game mechanics

This document owns the facts about how Path of Exile 2 and its trade site work. The PRD,
the architecture spine, its companions and `EXPERIENCE.md` state product and system
decisions. When a decision relies on a game fact, it cites the fact here by its id
(`GM-n`) and does not restate it.

**Read this document before you work on the valuation model, the tracked list, the trade
search or the Pick-up Filter.**

## Rules for this document

- A fact stays true if this product is deleted. A sentence that says what `core`, `sync`,
  `web` or the player's tool does is a decision. It goes to its owner document (AGENTS.md,
  *Known pitfalls*), not here.
- Each fact has one id. Ids are stable: never renumber or reuse one. A fact that stops
  being true is marked **retired**, with the date and the reason, and keeps its id.
- Each fact names its source and the date the source confirmed it. Sources are: **owner**
  (the product owner, from game knowledge or an in-game test), **measured** (a recorded
  trade-API response or committed data), or a named external source.
- Add a newly confirmed fact here, not in an AD, an FR or a memlog entry. Then cite its
  id from the decision that relies on it.
- Do not add a fact from general knowledge. A fact needs a source that a reader can check.
- A fact marked **unconfirmed** is a working belief. A decision that relies on it says so.
- **In scope:** how the game rolls and levels modifiers, what the crafting orbs do, item
  classes and base types, drops, the in-game item filter, the trade site's search
  semantics, and leagues. **Out of scope:** the trade API's HTTP plumbing (endpoints,
  rate-limit headers, authentication), which AD-8, AD-25 and AD-30 own; counts measured on
  the current weights file, which stay with the AD they support.

## Crafting orbs and recipes

| Id | Fact | Source | Confirmed |
| --- | --- | --- | --- |
| GM-1 | A craft starts with an Orb of Transmutation. It makes a normal item magic and adds one modifier. An Orb of Augmentation then adds the second modifier. | owner | 2026-11-30 |
| GM-2 | The transmute draws its modifier from the prefix pool and the suffix pool combined, by weight. So the first modifier is a prefix with probability `W_prefix / (W_prefix + W_suffix)`. | owner | 2026-09-26 |
| GM-3 | The augment draws from the pool of the slot the transmute left empty. A modifier that the first modifier excludes cannot roll (GM-14, GM-15). | owner | 2026-09-26 |
| GM-4 | The player sees the transmute's result before using the augment, so he can stop after the transmute. | owner | 2026-11-30 |
| GM-5 | Greater Orbs of Transmutation and Augmentation impose a Minimum Modifier Level of 44: they cannot roll a modifier tier whose level is below 44. A poe2wiki search summary and a guide give 55; that value does not apply. | owner | 2026-09-19, again 2026-11-30 |
| GM-6 | Perfect Orbs of Transmutation and Augmentation impose a Minimum Modifier Level of 70. | owner | 2026-09-19 |
| GM-7 | A plain Orb of Transmutation or Augmentation imposes no Minimum Modifier Level. | owner | 2026-09-19 |
| GM-8 | A Minimum Modifier Level never removes a modifier. Where every tier of a modifier that can roll on the item is below the level, the highest of those tiers can still roll. "Modifier" means one modifier, not the family (GM-14) it shares with others. | owner | 2026-10-10 |
| GM-9 | Greater and perfect currency does not affect jewel modifiers. Jewels are crafted with basic currency. | owner | 2026-10-23 |
| GM-10 | A magic item carries at most one prefix and one suffix. | owner (brief) | 2026-09-12 |

## Item level and modifier levels

| Id | Fact | Source | Confirmed |
| --- | --- | --- | --- |
| GM-11 | Each modifier tier has a level. The tier can roll only on an item whose item level is at or above it. A Minimum Modifier Level (GM-5, GM-6) compares against the same level. | owner | 2026-09-19 |
| GM-12 | No modifier requires an item level above 82. | owner | 2026-11-30 |
| GM-13 | The last-but-one map tier drops items at item level 79. Item level 82 is the endgame level. | owner | 2026-11-14 |

## Modifiers and pools

| Id | Fact | Source | Confirmed |
| --- | --- | --- | --- |
| GM-14 | The game draws a modifier, not a stat line. Every stat line of one modifier rolls together, in one draw, with one weight. | measured (poe2db, by the weights producer) | 2026-09-13 |
| GM-15 | A modifier belongs to one mod group (family). The group is a mutual-exclusion group: an item that holds a modifier of a group cannot roll another modifier of that group. | poe2db `ModFamilyList` | 2026-09-26 |
| GM-16 | A modifier can add `no_*` tags to an item. A tag sets the weight of some modifiers of other groups, in either slot, to 0. The game reads a modifier's spawn tags in order, and the first tag the item has decides the weight. The tag set and the families that carry it are in `docs/research/technical-poe2-no-tag-mod-blocking-2026-10-23/research.md`. | research, patch 0.5.5.4.2 | 2026-10-23 |
| GM-17 | Modifier pools belong to an item class, such as Body Armour (dex) or Belt, not to a base type. Every base type of a class rolls from the class's pool. | owner | 2026-09-19 |
| GM-18 | A stat line carries at most two `#`. | owner | 2026-09-19 |
| GM-19 | A line with two `#` rolls two numbers. Measured as the average of the two, the value ranges of adjacent tiers overlap. Example: Bows, *Adds # to # Lightning Damage*, T7 43.0–56.5 and T8 56.0–80.0. | measured (poe2db, by the weights producer) | 2026-09-13 |
| GM-20 | Every modifier tier has a maximum roll. | architecture spine, rev 3 | 2026-09-13 |

## Base types and item classes

| Id | Fact | Source | Confirmed |
| --- | --- | --- | --- |
| GM-21 | An armour item class is set by its defence types. The classes of an armour family are the distinct non-empty subsets of {armour, evasion, energy shield}, and the defence types decide the class's pool. | measured (`data/weights.json`, patch 0.5.5) | 2026-09-20 |
| GM-22 | A jewel class's name is a jewel base type name. | owner | 2026-09-20 |
| GM-23 | The game shows a magic gear drop's unidentified tier. Tiers 4 and 5 are the two best. Jewels drop with no unidentified tier. | owner (loot-filter forge) | 2026-11-01 |
| GM-24 | Magic items show in blue and normal items in grey, in the game and on the trade site. | owner | by 2026-10-09 |
| GM-25 | `ilvl` is the game's own short form of "item level". | owner | 2026-11-29 |

## Item filter

| Id | Fact | Source | Confirmed |
| --- | --- | --- | --- |
| GM-26 | The game's item filter stops at the first block that matches an item. | owner (loot-filter forge) | 2026-11-01 |
| GM-27 | `Import` resolves a file in the same folder as the importing filter. `Optional` loads the importing filter when that file is absent. A `Show` block of the file imported first overrides the style of a later file. | owner, in-game test | 2026-11-01 |
| GM-28 | A filter whose non-optional `Import` names a file that does not exist is refused, and the game shows its own error. | owner (loot-filter forge) | 2026-11-01 |
| GM-29 | The trade site's base type string equals the game's base type name, so `BaseType ==` matches it. Checked for all 90 tracked raw base types against a filter the game loads. | owner, in-game check | 2026-11-01 |
| GM-30 | The item filter cannot express a modifier Combination of an item on the ground. | owner (loot-filter forge) | 2026-11-01 |

## Trade site and pricing

| Id | Fact | Source | Confirmed |
| --- | --- | --- | --- |
| GM-31 | For a stat whose text carries two `#`, the trade stat filter compares the average of the two values. | owner (operator) | 2026-11-15 |
| GM-32 | The trade stat filter accepts non-integer edges, for example `"min": 4.5`. | measured (captured request) | 2026-09-19 |
| GM-33 | The trade site sums one stat id across an item's modifiers. A filter on that stat id compares the sum. | measured (fixture capture, `fixtures/README.md`) | 2026-10-03 |
| GM-34 | The trade price option `exalted_divine` is a filter: it returns only listings that ask exalted or divine. It is not PoE1's denomination-only reading. | owner | 2026-09-19 |
| GM-35 | The trade search's ascending price sort is per listing currency. A result set that spans currencies is not sorted by value across them. | architecture spine, initial | 2026-09-12 |
| GM-36 | The PoE2 trade site publishes no currency exchange. Exchange rates between the main currencies move slowly. | owner | 2026-09-19 |
| GM-37 | The trade stat catalogue is a flat list of stat ids and texts. It carries no tiers, no weights, no item-level requirement and no link to a base type or class. A modifier pool cannot be derived from the trade site. | measured | 2026-09-12 |

## Leagues and patches

| Id | Fact | Source | Confirmed |
| --- | --- | --- | --- |
| GM-38 | Three or four leagues start each year. A new league starts with an empty economy: prices of the last league do not carry over. | owner (brief) | 2026-09-12 |
| GM-39 | A game patch can change the modifier data: modifiers, tiers and weights can be added, removed or changed. | owner (brief) | 2026-09-12 |
