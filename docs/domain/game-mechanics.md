---
title: PoE2 game mechanics — reference
type: domain-reference
status: living
created: 2026-11-30
updated: 2027-01-02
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
- A fact that no source confirms names the document that first stated it, with that date,
  and is marked **unconfirmed** until the owner or a measurement confirms it.
- Add a newly confirmed fact here, not in an AD, an FR or a memlog entry. Then cite its
  id from the decision that relies on it.
- Do not add a fact from general knowledge. A fact needs a source that a reader can check.
- A fact marked **unconfirmed** is a working belief. A decision that relies on it says so.
  An **assumption** is a rule the model needs that no source confirms; it is marked
  **assumption, unconfirmed** and names any competing belief.
- **In scope:** how the game rolls and levels modifiers, what the crafting orbs do, item
  classes and base types, drops, the item text the game copies, the in-game search box, the in-game item filter, the trade site's search
  semantics, and leagues. **Out of scope:** the trade API's HTTP plumbing (endpoints,
  rate-limit headers, authentication), which AD-8, AD-25 and AD-30 own; counts measured on
  the current weights file, which stay with the AD they support.

## Crafting orbs and recipes

| Id | Fact | Source | Confirmed |
| --- | --- | --- | --- |
| GM-1 | A craft starts with an Orb of Transmutation. It makes a normal item magic and adds one modifier. An Orb of Augmentation then adds the second modifier. | owner | 2026-11-30 |
| GM-2 | The transmute picks one modifier from all eligible prefixes and suffixes together, by spawn weight. So the first modifier is a prefix with probability `W_prefix / (W_prefix + W_suffix)`. A competing player belief is that the transmute first picks prefix or suffix 50/50. An owner in-game test supports the joint draw: 20 Perfect Orbs of Transmutation on Spears of item level 82 or more gave 5 prefixes and 15 suffixes. The joint draw predicts about 17.8% prefixes, the 50/50 rule 50%. Under the 50/50 rule, 5 or fewer prefixes out of 20 has probability about 0.021, so the test rejects that rule at about the 2% level. The result is consistent with the joint draw, and its likelihood is about 10 times that under the 50/50 rule. This is evidence, not a proof. `core`'s odds depend on this rule (AD-17). | owner in-game test, sized in the [odds-sensitivity report](../reviews/investigations/odds-sensitivity-2026-11-30/odds-sensitivity-2026-11-30.md) §4 and *Result*; no official or wiki source was found | supported by an owner in-game test (2026-12-03) |
| GM-3 | The augment adds a modifier to the slot that is still open. A modifier that the first modifier excludes cannot roll (GM-15, GM-16). | owner | 2026-11-30 |
| GM-4 | The player sees the transmute's result before using the augment, so he can stop after the transmute. | owner | 2026-11-30 |
| GM-5 | Greater Orbs of Transmutation and Augmentation impose a Minimum Modifier Level of 44: they cannot roll a modifier tier whose level is below 44. A poe2wiki search summary and a guide give 55; that value does not apply. | owner | 2026-09-19, again 2026-11-30 |
| GM-6 | Perfect Orbs of Transmutation and Augmentation impose a Minimum Modifier Level of 70. | owner | 2026-09-19 |
| GM-7 | A plain Orb of Transmutation or Augmentation imposes no Minimum Modifier Level. | owner | 2026-11-30 |
| GM-8 | A Minimum Modifier Level never removes a modifier. Where every tier of a modifier that can roll on the item is below the level, the highest of those tiers can still roll. "Modifier" means one modifier, not the family (GM-15) it shares with others. | owner (sprint change proposals) | 2026-10-10, per modifier 2026-11-14 |
| GM-9 | Greater and perfect currency does not affect jewel modifiers. Jewels are crafted with basic currency. | owner | 2026-11-30 |
| GM-10 | A magic item carries at most one prefix and one suffix. | owner | 2026-09-12, again 2026-11-30 |
| GM-45 | A corrupted magic item cannot take an Orb of Augmentation. | owner | 2026-12-06 |
| GM-87 | The modifiers of `Ruby`, `Emerald` and `Sapphire` jewels are not weighted. Each orb that adds a modifier takes one of all modifiers that can still join the jewel, prefixes and suffixes together, and each is equally likely. | owner's belief: the owner is fairly sure. No source confirms it with a test. poe2db says that weights cannot be read from the game files. The Craft of Exile data of 0.5.5 gives every jewel modifier the weight 1. One guide says "no modifiers are weighted" and shows no test. GM-2 supports the joint draw for the transmute only | **assumption, unconfirmed**, stated 2027-01-01. Competing belief: jewel modifiers have spawn weights that no source publishes, as GM-2 has for other items |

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
| GM-20 | Every modifier tier has a maximum roll. | owner | 2026-11-30 |
| GM-55 | In patch 1.0, "+# to Level of all Spell Skills", its per-element variants (Chaos, Cold, Fire, Lightning, Physical) and "+# to Level of all Minion Skills" are prefixes on Wands, Staves, Foci and Sceptres. In patch 0.5 they were suffixes. | measured (poe2db via the weights producer, `data/weights.json` `gamePatch` 1.0.0, and its `release/mod-diff-0.5.5.4.2-to-1.0.0.md`) | 2026-12-13 |
| GM-56 | In patch 1.0, Wands, Staves and Foci roll "#% more Spell Damage", alone and in the hybrid with "+# to maximum Mana", in place of "#% increased Spell Damage". The per-element "#% increased <element> Damage" prefixes of these classes are gone. | measured (poe2db via the weights producer, `data/weights.json` `gamePatch` 1.0.0, and its `release/mod-diff-0.5.5.4.2-to-1.0.0.md`) | 2026-12-13 |
| GM-57 | In patch 1.0, weapons roll "#% increased Critical Hit Chance" in place of "+#% to Critical Hit Chance", in the same mod group. Gloves no longer roll "#% increased Critical Damage Bonus" and roll "#% increased Critical Hit Chance" instead. | measured (poe2db via the weights producer, `data/weights.json` `gamePatch` 1.0.0, and its `release/mod-diff-0.5.5.4.2-to-1.0.0.md`) | 2026-12-13 |
| GM-66 | In patch 1.0, `Ruby`, `Emerald` and `Sapphire` jewels carry one tier (`T1`) and one stat line per modifier, at item level 75. poe2db publishes no spawn weights for them. Some modifiers share a mutual-exclusion mod group (GM-15), such as `DamageForm` on `Ruby` and `Sapphire`, `SpecificWeaponDamage` on `Ruby` and `Emerald`, and `FlaskChargeGenerationPercent` on `Emerald`. | measured (`data/weights.json`, `gamePatch` 1.0.0) | 2026-12-30 |
| GM-70 | In patch 1.0, a `Sapphire` jewel can roll the suffix `of Barriers`: add (8 to 12)% of maximum Energy Shield to Stun Threshold (`explicit.stat_3102607795`). | poe2db: the modifier record has the spawn tag `intjewel: 1`, the same tag and value as other `Sapphire` modifiers, and the `Sapphire` page lists the record without its text. The committed trade catalogue lists the stat. No trade listing was measured. | 2026-12-31 |

## Base types and item classes

| Id | Fact | Source | Confirmed |
| --- | --- | --- | --- |
| GM-21 | An armour item class is set by its defence types, and they decide the class's pool. In the body armour, boots, gloves and helmet families, each class is a distinct non-empty subset of {armour, evasion, energy shield}, and poe2db writes the subset in the class name, for example `Body_Armours_str_dex`. The shield classes `Targes` and `Tower_Shields` also differ by their defence types, but their names do not show them (GM-58). | measured (`data/weights.json`, `gamePatch` 1.0.0) | 2027-01-02 |
| GM-22 | A jewel class's name is a jewel base type name. | owner | 2026-09-20 |
| GM-23 | The game shows a magic gear drop's unidentified tier. Tiers 4 and 5 are the two best. Jewels always drop at least magic, with at least one modifier, so they show no unidentified tier the way plain gear does. | owner (loot-filter forge) for the tiers; owner for the jewel clause | 2026-10-31; jewel clause 2026-11-30 |
| GM-24 | Magic items show in blue and normal items in grey, in the game and on the trade site. | owner | by 2026-10-09 |
| GM-25 | `ilvl` is the game's own short form of "item level". | owner | 2026-11-30 |
| GM-58 | In patch 1.0, poe2db lists the shield classes `Targes`, `Tower_Shields` and `Crest_Shields`, and no Shields_str, Shields_str_dex or Shields_str_int. `Targes` roll armour with evasion, and `Tower_Shields` roll armour alone. `Crest_Shields` had no modifier table on 2026-12-13. All three are in the one trade category `armour.shield`. A class name is not a trade base type: the base types are names such as Golden Targe, Tawhoan Tower Shield and Blacksteel Crest Shield. | measured (poe2db via the weights producer, `data/weights.json` `gamePatch` 1.0.0; `data/catalogue/*.json` from trade2) | 2027-01-02; the `Crest_Shields` table 2026-12-13 |
| GM-59 | Traps are an item class in patch 1.0, with the trade category `weapon.trap`. Their pool has three prefixes (flat cold, fire and lightning damage) and five suffixes (Dexterity, Intelligence, +# to Level of all Trap Skills, trap cooldown recovery, trap limit). | measured (poe2db via the weights producer; `data/catalogue/filters.json` from trade2) | 2026-12-13 |
| GM-63 | poe2db lists the base types of an item class, each with its required level, on the class page (for example `poe2db.tw/us/Daggers#DaggersItem`). The trade site's item list has no base level. Two bases that poe2db lists in patch 1.0 are not trade base types: Temporal Blade (One_Hand_Swords, level 76) and Primordial Blade (Two_Hand_Swords, level 90). | measured (poe2db class pages; live trade2 `/data/items` and `data/catalogue/*.json`) | 2026-12-13 |
| GM-67 | A rare `Ruby`, `Emerald` or `Sapphire` jewel holds at most two prefixes and two suffixes. GM-86 names a possible exception. A jewel with exactly three modifiers therefore holds two prefixes and one suffix (`2P+1S`), or one prefix and two suffixes (`1P+2S`). | owner; the same 49 listings match "one empty modifier slot" and "three modifiers" on `Sapphire` (GM-69) | 2026-12-30 |
| GM-86 | Potent Liquid Contempt removes a random modifier from a rare `Ruby`, `Emerald` or `Sapphire` and adds a crafted, fractured one: the prefix `+1 Suffix Modifier allowed`, or the suffix `+1 Prefix Modifier allowed`. That modifier takes a slot itself. If the limit rises as the text says, such a jewel is an exception to GM-67: it can hold five modifiers, this one and at most four others, in the split 1+3 or 3+1. Nobody has checked a full jewel of this kind. | poe2db, item page `Potent_Liquid_Contempt`; the trade catalogue lists both modifiers as fractured (`data/catalogue/stats.json`) | item text 2027-01-01; the full jewel **unconfirmed** |

## Item filter

| Id | Fact | Source | Confirmed |
| --- | --- | --- | --- |
| GM-26 | The game's item filter stops at the first block that matches an item. | owner | 2026-11-30 |
| GM-27 | `Import` resolves a file in the same folder as the importing filter. `Optional` loads the importing filter when that file is absent. A `Show` block of the file imported first overrides the style of a later file. | owner, in-game test | 2026-11-01 |
| GM-28 | A filter whose `Import` names a file that does not exist is refused, and the game shows its own error. | owner | 2026-11-30 |
| GM-29 | The trade site's base type string equals the game's base type name, so `BaseType ==` matches it. Checked for all 90 tracked raw base types against a filter the game loads. | owner, in-game check | 2026-11-01 |
| GM-30 | Every item drops unidentified, so its modifiers are unknown on the ground. The item filter therefore cannot express any modifier condition, and so no modifier Combination. | owner | 2026-11-30 |
| GM-43 | In an item filter file, a line that starts with `#` is a comment. The game ignores it when it loads the filter. | measured: NeverSink's PoE2 filter, which the game loads and the owner plays with (PRD FR-37), holds 1,102 such lines in `NeverSink's filter 2 - 3-STRICT.filter` v0.10.4 ([NeverSink-Filter-for-PoE2](https://github.com/NeverSinkDev/NeverSink-Filter-for-PoE2)) | 2026-12-05 |
| GM-47 | The game loads item filter files from the `My Games\Path of Exile 2` folder under the player's Documents folder. | owner, on a Documents folder that is not redirected. A Documents folder that Windows redirects, such as to OneDrive, is **untested** | 2026-12-06 |

## Item text

| Id | Fact | Source | Confirmed |
| --- | --- | --- | --- |
| GM-41 | Ctrl+Alt+C on an item copies its advanced text. The text gives `Item Class`, `Rarity` and `Item Level`. For each explicit modifier it gives a header, `{ Prefix Modifier "<name>" (Tier: <n>) — <tags> }` or the same with `Suffix`, then the modifier's stat lines. Each value shows its roll range in brackets, for example `+20(17-20) to Intelligence`. A modifier with two stat lines lists both under one header. | owner (two copies of magic Wands) | 2026-12-04 |
| GM-42 | The tier number in the advanced copy is the same as poe2db's tier label: T1 is the best tier. One slot of one item class can hold two mod groups with the same tier number. Example (patch 0.5): on Wands, prefix T4 is both the spell damage and mana hybrid (30–34%) and flat spell damage (65–74%). The tier number together with the roll ranges identifies one tier. | measured (the owner's copies against `data/weights.json`, which comes from poe2db) | 2026-12-05 |
| GM-44 | The game binds no action to Ctrl+A. | owner | 2026-12-06 |
| GM-46 | The advanced copy of an armour item shows one property line for each defence type of its base: `Armour`, `Evasion Rating` or `Energy Shield`. Example: a body armour with an evasion and energy shield base shows `Evasion Rating: 237` and `Energy Shield: 73`. | owner captures of a magic body armour and a magic jewel (`docs/initiative-augment-advisor/arch-spine-2026-12-06/captures/`) | 2026-12-06 |
| GM-48 | Ctrl+Alt+C with no item under the cursor copies nothing, and the clipboard keeps what it held before. | owner | 2026-12-06 |
| GM-49 | In the advanced copy, lines of `--------` separate the sections. The name line follows `Rarity`. Property lines (such as defences) and `Requires:` lines come in their own sections before `Item Level`. A value can be a decimal, and so can its range, for example `14.6(13.1-18) Life Regeneration per second`. A jewel's copy ends with an instruction section after its modifiers. A magic item's name line is its base type with the names of its modifiers around it, and a base type name can itself look like a prefix name: in `Hawker's Jacket of Convalescence`, which has only a suffix, `Hawker's Jacket` is the base type. | owner captures of a magic body armour and a magic jewel (`docs/initiative-augment-advisor/arch-spine-2026-12-06/captures/`) | 2026-12-06 |
| GM-50 | In the advanced copy, an item's implicit modifiers come in their own section after `Item Level` and before the explicit modifiers, under a header with no name and no tier: `{ Implicit Modifier — <tags> }`. An implicit's text can equal the text of an explicit stat: the crossbow implicit `Loads an additional bolt` does. | owner capture of a magic crossbow (`magic-crossbow.txt` in the captures folder above); the explicit text checked against the 2026-12-06 trade stat catalogue | 2026-12-06 |
| GM-51 | In the advanced copy, a stat line with two `#` (GM-18) shows each value with its own range, for example `Adds 3(1-3) to 36(31-43) Lightning Damage`. A value whose tier range is one number shows no range: `Grants 3 Life per Enemy Hit` is a tier whose range is 3–3. | owner capture of a magic crossbow, against `data/weights.json` (Crossbows prefix T8, suffix T3) | 2026-12-06 |
| GM-52 | In the advanced copy, a property line can end with a bracketed word after its value. Observed: `Armour: 311 (augmented)` and `Evasion Rating: 283 (augmented)` on a body armour with a prefix that adds to those defences, and `Lightning Damage: 3-36 (lightning)` on a weapon. Only these forms are seen; their full set is unconfirmed. | owner captures of a magic body armour and a magic crossbow | 2026-12-06 |
| GM-53 | A stat that the trade catalogue writes as `#% increased …` and that rolls negative in a tier shows in the advanced copy as `reduced`, with the number's absolute value and its range in reverse order. Example: `46(50-46)% reduced Poison Duration on you` is stat `#% increased Poison Duration on you` at -46, in the tier range -50 to -46. Every negative range in the 2026-12-06 Weights File belongs to an `increased` text. Some stats are written `reduced` in the catalogue itself and roll positive, for example `#% reduced Ignite Duration on you` at 46 to 50. | owner capture of a magic body armour, against `data/weights.json` (Body Armours str/dex suffix T3) and `data/catalogue/stats.json`, 2026-12-06 | 2026-12-06 |
| GM-54 | The advanced copy of an unidentified item says in its text that the item is unidentified. The exact line and its place are not yet captured. | owner | 2026-12-06 |

## Stash search box

The owner tested five search texts in the game on 2027-01-01, in a stash tab. The texts and the results are in `docs/initiative-rare-jewels/tickets/epic-stash-search/stash-search-test-guide.md`. A row without the owner as a source rests on outside sources only.

| Id | Fact | Source | Confirmed |
| --- | --- | --- | --- |
| GM-74 | The search box of the stash takes at most 250 characters. Before 0.5.0 the limit was 50. | GGG, 0.5.0 patch notes (forum thread 3932540); the limit of 50: poe2.re issue 41, 2025-01-27. The owner's test: the game read a text of exactly 250 characters to its end | 2027-01-01 |
| GM-75 | The search matches the advanced description of an item (GM-41). It thus also matches the modifier header with the affix name, the tier and the tags, and the roll range. | GGG, 0.5.0 patch notes (forum thread 3932540); false hits on header words: poe2.re issues 189, 190 (2026-06-23) and 201 (2026-06-29) | 2026-05-22 |
| GM-76 | The rolled value stands directly before its range, for example `+32(30-33)`. A search for digits followed directly by `% increased` therefore fails on a modifier with a range. | poe2.re issues 189 and 190 | 2026-06-23 |
| GM-77 | Groups with a space between them must all match. Inside one group, `\|` means "or". Quotes keep a group with spaces together. Without quotes, each space starts a new group. | poe2.re issues 21 (2025-01-14), 152 (2026-05-29), 171 and 188 (2026-06-22); allthings.how, 2026-12-23. The owner's test: a type word with a group, a piece with a space, and ten groups after the type word all work | 2027-01-01 |
| GM-78 | The search ignores upper and lower case, and it matches the language of the game client. | allthings.how, 2026-12-23 (case); manualdoexilado, 2026-12-26 (language) | 2026-12-26 |
| GM-79 | The search also reads the item name, the base type, the rarity line and the item level. One guide (allthings.how, 2026-12-23) says that rarity does not work. | poe2.re issues 106 (2025-12-10), 214 (2026-07-11) and 598 (2026-12-12), and the texts that poe2.re makes | 2026-12-12 |
| GM-80 | A `!` at the start of a group, inside its quotes, means "must not match". | allthings.how | 2026-12-23 |
| GM-81 | Inside a choice in quotes, `$` at the end of a piece binds to the end of a modifier line, and `^\d.+` at the start of a piece binds to a line that starts with a number: `"ent speed$\|^\d.+ck speed$"` marked the Emeralds with `increased Movement Speed` and with `increased Attack Speed`. | owner, in-game test (text 4); poe2.re issue 21, 2025-01-14 | 2027-01-01 |
| GM-82 | The search tests each line of an item on its own. One pattern does not match text on two lines: `^\d.+x modifier` marked nothing. A search therefore cannot count modifiers. | owner, in-game test (text 5); the author of poe2.re, issues 133 (2026-05-25) and 210 (2026-07-10) | 2027-01-01 |
| GM-83 | What the game does with a pasted text above 250 characters. Two sources disagree: the text is cut (allthings.how, 2026-12-23), or the paste fails (poe2.re issues). | the two sources named | **unconfirmed** |
| GM-84 | The search box of a merchant tab and the search of the inventory take the same search texts as the stash search box. | owner, in-game test with the copied searches Emerald Jackpot, Emerald Good and Ruby Good | 2027-01-01 |
| GM-85 | `^emerald$ "m lev"` marked the same items as `emerald "m lev"`: both Emeralds and an Emerald Ring. An exact base type line thus did not narrow the search. The reason is not known, and GM-81 shows that `$` works on a modifier line. | owner, in-game test (texts 1 and 2) | 2027-01-01 |

## Trade site and pricing

| Id | Fact | Source | Confirmed |
| --- | --- | --- | --- |
| GM-31 | For a stat whose text carries two `#`, the trade stat filter compares the average of the two values. | owner (operator) | 2026-11-15 |
| GM-32 | The trade stat filter accepts non-integer edges, for example `"min": 4.5`. | measured (captured request) | 2026-09-19 |
| GM-33 | The trade site sums one stat id across an item's modifiers. A filter on that stat id compares the sum. | measured (the summed-filter fetch capture, `fixtures/README.md`) | by 2026-10-09 |
| GM-34 | The trade price option `exalted_divine` is a filter: it returns only listings that ask exalted or divine. It is not PoE1's denomination-only reading. | owner | 2026-09-19 |
| GM-35 | The trade search's ascending price sort is per listing currency. A result set that spans currencies is not sorted by value across them. | owner | 2026-11-30 |
| GM-64 | The trade site's *Buyout Price* filter has a price option. Its default option has the id `null` and the label "Exalted Orb Equivalent". The other options are `exalted_divine` ("Exalted or Divine Orbs"), `aug`, `transmute`, `exalted`, `regal`, `chaos`, `vaal`, `alch`, `divine`, `annul` and `mirror`, each labelled with its currency's name. | measured (trade2 `/data/filters`, `data/catalogue/filters.json`) | 2026-12-13 |
| GM-65 | A trade search that names no price option returns listings in every currency. | owner | 2026-12-17 |
| GM-36 | The PoE2 trade site publishes no currency exchange. Exchange rates between the main currencies move slowly. | owner | 2026-09-19 |
| GM-37 | The trade stat catalogue is a flat list of stat ids and texts. It carries no tiers, no weights, no item-level requirement and no link to a base type or class. A modifier pool cannot be derived from the trade site. | measured | 2026-09-12 |
| GM-40 | A trade search identifier expires after about six months without use. Opening a linked search uses it. An expired search shows the trade site's *"search is no longer valid"* page. | GGG staff, forum thread 3524729, for PoE1; owner for PoE2 | 2026-11-30 |
| GM-88 | The trade site opens a search that the address holds as JSON, in the form `trade2/search/poe2/<league>?q=<JSON>`. The JSON is the body of a search request, with `query` and `sort`. | the source code of Exiled Exchange 2 builds such links (`CheckedItem.vue`, `TradeListing.vue`, read 2027-01-01). No official document was found. In-browser test of 2027-01-01, signed in: a sample search for magic Emeralds with two modifiers opened with each filter set and 26 results, and the site then changed the address to the form of GM-89. Each load costs the visitor one search. Test of 2027-01-02, signed in, same form: a search with one modifier and the filter of GM-90 opened for `Emerald` and for `Ruby` | confirmed 2027-01-01 and 2027-01-02. Not tested: a `Sapphire`, a `Ruby` with two modifiers, a visitor without a sign-in |
| GM-90 | On magic `Emerald` and `Ruby` jewels, the `trade2` stat filter `# Empty Modifiers` (`pseudo.pseudo_number_of_empty_affix_mods`) with `{ min: 1 }` keeps only jewels with one modifier. `Sapphire` is not tested. | in-browser test, signed in, in the form of GM-88: `Emerald` with Movement Speed gave 155 jewels and `Ruby` with Maximum Rage gave 118. Each of the first ten of both shows only the chosen modifier and "1 Empty Modifiers" | 2027-01-02 |
| GM-89 | The identifier of a `trade2` search is its query: JSON, compressed with gzip, in URL-safe base64 without padding. It holds no `sort`. An address with an identifier that the site did not make itself opens too (same test as GM-88). | measured (each of the 1,459 stored identifiers of `data/rare-jewels/dataset.json` decodes to such a query) | 2027-01-01 |
| GM-60 | The trade stat catalogue can give one modifier text a separate stat id per item class. In patch 1.0, "#% increased Critical Hit Chance" is `explicit.stat_2375316951` on weapons and `explicit.stat_587431675` on armour and jewellery. "#% more Spell Damage" is `explicit.stat_586295982` on Wands, `explicit.stat_2886964002` on Staves and `explicit.stat_3217704906` on Foci. | measured (live trade2 search counts in Conquerors of Wraeclast on non-unique items, by the weights producer, its `release/README.md` decision 6) | 2026-12-13 |
| GM-61 | A trade stat can carry fewer numbers than the modifier rolls. `explicit.stat_2910761524` ("#% chance for Spell Skills to fire # additional Projectiles") has one `#`; the modifier rolls two numbers, and the first is the one trade filters. `explicit.stat_1434716233` ("Warcries Empower # additional Attacks") rolls 1 and shows no number on trade. | measured (by the weights producer, its `release/README.md` decision 7) | 2026-12-13 |
| GM-68 | In a `trade2` search, an explicit stat filter accepts an unbounded roll with either `"value": {}` or an omitted `value` key (with `"disabled": false`); both forms return HTTP 200 and the identical listing set. | measured (live trade2 search on `Sapphire` in `Conquerors of Wraeclast`, `fixtures/trade-rare-jewel-exact3-search.json`) | 2026-12-30 |
| GM-69 | On `Sapphire`, a `trade2` search for uncorrupted rare jewels can keep only jewels with exactly three modifiers. The filter is `pseudo.pseudo_number_of_affix_mods` with `{ min: 3, max: 3 }`. GM-73 has `Emerald`. `Ruby` is not measured. | measured (live trade2 search and fetch in `Conquerors of Wraeclast`: 49 of 2,835 matches, and all 10 fetched listings have three explicit modifiers and no crafted, fractured, desecrated or implicit one; `fixtures/trade-rare-jewel-exact3-search.json`, `fixtures/trade-rare-jewel-exact3-fetch.json`) | 2026-12-30 |
| GM-73 | On `Emerald`, the filter of GM-69 returned only jewels with exactly three modifiers. | measured (owner's check of one live trade2 search with four listings) | 2026-12-31 |
| GM-71 | The rate-limit headers of a trade search answer name one rule, `Ip`, for a request without a login, and two rules, `Account` and `Ip`, for a request with a live session cookie. A login raises the limits of the `Ip` rule. On 2026-12-31 its longest window allowed 300 searches in 21600 s without a login and 600 with one; these numbers change over time. | measured (rule names: the 2026-10-02 header capture, source [30] of `docs/research/technical-poesessid-vs-oauth-for-trade-api-rate-li-2026-10-02/research.md`, and the operator's sync host on 2026-12-31; limits of 2026-12-31: the same host) | 2026-12-31 |
| GM-72 | The trade site can block an address for about one hour. Its `429` then has a `retry-after` of 3565 s. | measured (the operator's sync host, one block) | 2026-12-31 |

## Leagues and patches

| Id | Fact | Source | Confirmed |
| --- | --- | --- | --- |
| GM-38 | Three or four leagues start each year. A new league starts with an empty economy: prices of the last league do not carry over. | owner (brief) | 2026-09-12 |
| GM-39 | A game patch can change the modifier data: modifiers, tiers and weights can be added, removed or changed. | owner (brief) | 2026-09-12 |
| GM-62 | Patch 1.0 started the trade leagues `Conquerors of Wraeclast` (softcore) and `HC Conquerors of Wraeclast`, beside `Standard` and `Hardcore`. | measured (trade2 `/data/leagues`) | 2026-12-13 |
