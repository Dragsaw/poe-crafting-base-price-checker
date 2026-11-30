---
title: 'Codebase research: per-line odds of crafted Combinations'
type: codebase
ask: |-
  Since PR #234 every expansion line shows "1 in N", and nearly all Wands lines read 1 in 2,000
  or more. Are these odds right? Derive two or three Wands Combinations (perfect recipe, item
  level 82) from first principles, check the inputs against an outside source, compare with what
  core prints, check one more class the same way, and give a verdict.
follow_up_of: 'docs/reviews/investigations/crafted-ev-2026-11-30/crafted-ev-2026-11-30.md'
repository: '.'
commit: '5b701f4c768f9c196e194721746d88c70ea60d83'
branch: 'Dragsaw/recheck-odds-report'
status: complete
validation: 'normal'
claims: {verified: 8, unverified: 1}
created: '2026-11-30'
updated: '2026-11-30'
---

# Codebase research: per-line odds of crafted Combinations

## Verdict

**The odds are correct.** The Wands and Bows inputs are the same as poe2db, tier for tier, and a
hand derivation gives the same number as `core` for every line checked. Wands lines read
1 in 2,000 or more because every top-tier caster modifier is rare. A perfect transmute picks
T2 Spell Damage about 1 time in 120 (weight 100 of 12,050), and T1 Spell Damage about 1 time
in 240 (weight 50). A line needs two such picks in one transmute-and-augment act, so its odds
are roughly the product of two small shares. Two picks near 1% each give a pair in the low
thousands.

One quoted figure belongs to the next line. The running app (perfect, level 82, committed data)
prints "T2 Spell Dmg · T1 Phys Spells — 1 in 2,600" as the first Wands line and
"T2 % Chaos · T1 Spells — 1 in 5,500" as the second. Core gives 2,609 and 5,526 for them. The
second line's suffix is +4 to Level of all Spell Skills, weight 50 (§3).

No bug was found, so this run opens no fix PR and adds no ledger entry. Three game rules have no
outside source, and two inputs stay as known limits; none of them is a defect (§4).

## Questions

1. How does `core` compute the odds of one Combination under a recipe? (how)
2. Do the inputs match the game as poe2db publishes it: pool, weights, tiers, tags, floor? (how)
3. What does a derivation by hand give, and does `core` print the same? (how)
4. What do the odds depend on that no outside source settles? (how)

The run was a single agent, so the research firewall was not in force. The hand derivation is
independent of the code: it uses only the pool figures, the poe2db data and the transmute and
augment rules below. The earlier EV run recomputed the same formula from the same file, so it
could not catch a wrong input. This run checks the inputs against poe2db. No separate verifier
agent ran: a `verified` claim in `claims.md` was checked by the hand derivation, the poe2db
comparison or the running app, by this same agent.

## 1. How core computes one line

The line's figure is `1 / p`, with `p` from `combinationSplit`
(`packages/core/src/probability.ts:291 (combinationSplit) @ 5b701f4`).

- The eligible set of each slot holds the tiers at or below the Crafting Item Level whose level
  is at or above the recipe floor. A modifier whose top tier is below the floor keeps that top
  tier (`packages/core/src/probability.ts:134 (eligible) @ 5b701f4`).
- The perfect recipe's floor is 70 (`data/recipes.json`, recipe `perfect`, `modifierLevelMin`).
- The transmute draws one tier from both slots together, by weight, over `T_P + T_S`. The
  augment draws from the other slot only, without the tiers that share the first tier's
  `modGroup` or that a tag of the first tier blocks
  (`packages/core/src/probability.ts:219 (isExcludedBy) @ 5b701f4`,
  `packages/core/src/probability.ts:249 (orderedTerm) @ 5b701f4`).

As a formula, for a prefix set `C_P` and a suffix set `C_S`:

    p = Σ_{a∈C_P} w_a/(T_P+T_S) · W(C_S \ excl(a)) / W(E_S \ excl(a))
      + Σ_{b∈C_S} w_b/(T_P+T_S) · W(C_P \ excl(b)) / W(E_P \ excl(b))

This is the AD-17 model. It rests on three game rules that the sources read here do not state
(§4).

## 2. The inputs against poe2db

Source: the mod data embedded in https://poe2db.tw/us/Wands and https://poe2db.tw/us/Bows,
accessed 2026-11-30, latest league banner "Runes of Aldur v0.5"; the weights file states
`gamePatch` 0.5.5.4.2. The comparison and its output are in
`imports/poe2db-pools-2026-11-30.md`.

- **Pool.** poe2db lists 185 natural tiers for Wands (84 prefix, 101 suffix) in 132
  (slot, family, level) groups. `data/weights.json` holds the same 185 tiers in the same 132
  groups, with the same weight in every group: 0 mismatches. Bows: 140 tiers, 0 mismatches.
- **No foreign modifiers.** poe2db's natural list holds only prefix and suffix generation types.
  Essence, desecrated, corrupted and rune modifiers are separate lists on the page, and none of
  them is in the weights file.
- **Tier bands.** On poe2db, Wands Spell Damage level 70 is 90-104% (weight 100) and level 80 is
  105-119% (weight 50). Spell Physical Damage level 70 is 90-104% (100), level 81 is 105-119%
  (50). +5 to Level of all Physical Spell Skills is level 81 (100), and +4 to Level of all Spell
  Skills is level 78 (50). The tracked bands and tier labels (T2 = 90-104, T1 = 105-119, T1 Phys
  Spells = +5) select those tiers.
- **Blocking tags.** For every Wands and Bows tier, the weights file's `addsTags` equal poe2db's
  `adds_no`, and its `blockedByTags` equal the `no_*` tags in poe2db's `spawn_no`. For example,
  +5 Physical Spell Skills and Spell Physical Damage each add
  `no_fire/cold/lightning/chaos_spell_mods`, and Freeze Buildup is blocked by
  `no_cold_spell_mods`.
- **Floor.** poe2db: Perfect Orbs of Transmutation and Augmentation have Minimum Modifier Level
  70. "Added random Modifiers are at least this level or higher, except if a specific Modifier
  type would be excluded entirely from being able to roll" (https://poe2db.tw/us/Minimum_Modifier_Level).
  That is the top-tier exception `eligible` applies.

## 3. Hand derivation against core

Wands at item level 82, floor 70. The eligible tiers:

| Slot | Modifier | Eligible tiers (level, weight) | Weight |
| --- | --- | --- | --- |
| prefix | Extra Cold / Fire / Lightning Damage | T1 (80, 500) each | 1,500 |
| prefix | +maximum Mana | T1 (70, 1,000) | 1,000 |
| prefix | Spell Damage + Mana (hybrid) | T1 (80, 100) | 100 |
| prefix | Spell Damage | T1 (80, 50), T2 (70, 100) | 150 |
| prefix | Chaos/Cold/Fire/Lightning/Spell Physical Damage | T1 (81, 50) ×5, T2 (70, 100) ×5 | 750 |
| | **T_P** | | **3,500** |
| suffix | Critical Spell Damage Bonus | T1 (73, 125) | 125 |
| suffix | Freeze / Flammability / Shock | T1 (75, 500) each | 1,500 |
| suffix | +Level of Spell Skills | +5 element/chaos/physical (81, 100) ×5, +4 all (78, 50) | 550 |
| suffix | Cast Speed | T1 (80, 250), T2 (70, 500) | 750 |
| suffix | Intelligence | T1 (74, 1,000) | 1,000 |
| suffix | Life per kill / Mana per kill | T1 (77, 750), T1 (78, 750) | 1,500 |
| suffix | Mana Regeneration | T1 (79, 1,000) | 1,000 |
| suffix | Light Radius + Mana Regeneration | T1 (30, 1,000), top tier below floor | 1,000 |
| suffix | Reduced Attribute Requirements | T1 (60, 1,000), top tier below floor | 1,000 |
| suffix | Critical Hit Chance for Spells | T1 (76, 125) | 125 |
| | **T_S** | | **8,550** |

`T_P + T_S` = 12,050. `core`'s eligible totals are the same: 3,500 and 8,550.

Exclusions in the augment: a physical spell tier first removes the four non-physical damage-type
prefixes (4 × 50 + 4 × 100 = 600), so `E_P` falls to 2,900. Spell Physical Damage first removes
Freeze, Flammability, Shock (3 × 500) and the four non-physical +5 tiers (4 × 100), so `E_S`
falls to 6,650. Plain Spell Damage adds no tag.

- **T2 Spell Dmg + T1 Phys Spells.** 100/12,050 × 100/8,550 + 100/12,050 × 100/2,900 =
  0.0082988 × (0.011696 + 0.034483) = 3.832e-4, **1 in 2,609**. Core: 2,609. App: 1 in 2,600.
- **T1 Spell Dmg + T1 Phys Spells.** 50/12,050 × 100/8,550 + 100/12,050 × 50/2,900 =
  4.853e-5 + 1.4308e-4 = 1.916e-4, **1 in 5,219**. Core: 5,219. Owner: 1 in 5,200.
- **T2 Spell Phys Dmg + T1 Phys Spells.** 100/12,050 × 100/6,650 + 100/12,050 × 100/2,900 =
  0.0082988 × (0.015038 + 0.034483) = 4.110e-4, **1 in 2,433**. Core: 2,433. Owner: 1 in 2,400.
- **T2 % Chaos + T1 Spells (+4 all Spell Skills).** Chaos Damage first adds
  `no_cold/fire/lightning/physical_spell_mods`, which removes Freeze, Flammability, Shock and the
  four non-chaos +5 tiers (1,900), so `E_S` is 6,650. +4 all Spell Skills adds no tag.
  100/12,050 × 50/6,650 + 50/12,050 × 100/3,500 = 6.240e-5 + 1.1855e-4 = 1.810e-4,
  **1 in 5,526**. Core: 5,526. The app prints 1 in 5,500 on the line under
  "T2 Spell Dmg · T1 Phys Spells": this is the figure the owner quoted. Its suffix weight is 50,
  half that of +5 Physical Spell Skills, so it reads about twice as long.

**Bows**, same recipe and level. Eligible `T_P` = 2,255 (Adds Cold 80+200, Fire 80+200,
Lightning 120+300, Accuracy 100+200, Elemental Damage with Attacks 500, Physical + Accuracy
100+200, Physical Damage % 25+50, Adds Physical 100). Eligible `T_S` = 6,377, including the
below-floor top tiers of Attack Speed (37, 400), Life per Enemy Hit (40, 1,000), Light Radius +
Accuracy (30, 1,000), Attribute Requirements (60, 1,000) and the two leech tiers (65, 1 each).
`core`'s totals are the same. No exclusion applies to these lines.

- **T1 Elemental Damage with Attacks (500) + T1 Attack Speed (400).** 500/8,632 × 400/6,377 +
  400/8,632 × 500/2,255 = 0.0036334 + 0.0102747 = 0.013908, **1 in 72**. Core: 72.
- **T1 Elemental Damage with Attacks (500) + +4 Projectile Skills (100).** 500/8,632 × 100/6,377
  + 100/8,632 × 500/2,255 = 9.083e-4 + 2.5687e-3 = 3.477e-3, **1 in 288**. Core: 288.

Bows lines are shorter because their best modifiers carry weights of 400-500 and the prefix
pool is small. On Wands every top caster tier carries 50-100.

## 4. What no source settles

- **Three rules without a source.** poe2db says only that a magic item has "up to two"
  modifiers. These three rules come from the AD-17 model, not from a source read here: a magic item holds
  at most one prefix and one suffix; the augment adds to the open slot only; and the transmute
  draws one tier by weight from the prefix and suffix tiers together, not a slot first. The
  poe2wiki pages that could state them were behind a bot wall.
- **The floor exception.** poe2db states it in general words, and they allow two readings other
  than the one `eligible` takes (only the top tier of a below-floor modifier rolls). If the game
  dropped such modifiers, Wands `T_S` would fall to 6,550 and the three derived Wands lines would
  read 1 in 2,020, 1 in 4,040 and 1 in 1,795: about 23-26% shorter. If every tier of such a modifier
  rolled (Light Radius 3 × 1,000, Attribute Requirements 5 × 1,000), `T_S` would rise to 14,550
  and the lines would read 1 in 4,365, 1 in 8,729 and 1 in 4,258: about 67-75% longer. Every
  reading keeps the Wands lines in the thousands.
- **Filler weights.** poe2db gives no weight for the level-65 LifeLeech and ManaLeech tiers on
  Bows, and the file carries the filler weight 1 for each (`weightSource: "absent"`). AD-10 maps
  that to the `uniform-prior` provenance. If each real weight were 1,000, Bows `T_S` would be
  8,375 and the two Bows lines would read 1 in 94 and 1 in 378. Wands has no filler tier.

## Confirmed game facts

Each fact is sourced from poe2db, accessed 2026-11-30. `docs/domain/game-mechanics.md` is not
on master yet (PR #236), so the facts are listed here.

- Perfect Orb of Transmutation and Perfect Orb of Augmentation have Minimum Modifier Level 70;
  the Greater orbs have 44.
- Minimum Modifier Level keeps a modifier type that the floor would otherwise exclude entirely.
- A magic item has at most two random modifiers; the transmutation gives a normal item one.
- Wands natural pool: 185 tiers, 84 prefix and 101 suffix. Bows: 140 tiers, 71 prefix and 69
  suffix.
- Wands Spell Damage: level 70 is 90-104% (weight 100), level 80 is 105-119% (weight 50).
- +Level of all Physical Spell Skills +5 (level 81, weight 100) and Spell Physical Damage add
  `no_fire_spell_mods`, `no_cold_spell_mods`, `no_lightning_spell_mods` and
  `no_chaos_spell_mods`.

## Prior documents

- `docs/reviews/investigations/crafted-ev-2026-11-30/crafted-ev-2026-11-30.md`: the EV run.
  It reached the same odds from the same formula; this run checks the inputs and the formula
  against poe2db and a hand derivation.
