# poe2db natural mod pools vs data/weights.json

Source: poe2db.tw (https://poe2db.tw/us/Wands, https://poe2db.tw/us/Bows), the ModsView JSON embedded in the page, `normal` list (ModGenerationTypeID 1 = prefix, 2 = suffix). Accessed 2026-11-30. The page shows league banners up to "Runes of Aldur v0.5" and no patch number; data/weights.json states gamePatch 0.5.5.4.2.

Comparison key: (slot, ModFamilyList, Level) -> sorted DropChance list vs (slot, modGroup, itemLevelMin) -> sorted weight list.

## Wands
```
poe2db normal mods 185 gen1/2 185 other gen {'1', '2'}
types in normal {'-': 185}
keys db 132 repo 132 mismatches 0
db entries 185 repo entries 185
top<70 ('suffix', ('LightRadiusAndManaRegeneration',)) 30
top<70 ('suffix', ('LocalAttributeRequirements',)) 60
```

## Bows
```
poe2db normal mods 140 gen1/2 140 other gen {'2', '1'}
types in normal {'-': 140}
keys db 140 repo 140 mismatches 0
db entries 140 repo entries 140
top<70 ('suffix', ('IncreasedAttackSpeed',)) 37
top<70 ('suffix', ('LifeGainPerTarget',)) 40
top<70 ('suffix', ('LifeLeech',)) 65
top<70 ('suffix', ('LightRadiusAndAccuracy',)) 30
top<70 ('suffix', ('LocalAttributeRequirements',)) 60
top<70 ('suffix', ('ManaLeech',)) 65
```

## Blocking tags (Wands, level >= 70, Physical)
```
1 70 100 (90-104)% increased Spell Physical Damage adds ['no_fire_spell_mods', 'no_cold_spell_mods', 'no_lightning_spell_mods', 'no_chaos_spell_mods']
1 81 50 (105-119)% increased Spell Physical Damage adds ['no_fire_spell_mods', 'no_cold_spell_mods', 'no_lightning_spell_mods', 'no_chaos_spell_mods']
2 81 100 +5 to Level of all Physical Spell Skills adds ['no_fire_spell_mods', 'no_cold_spell_mods', 'no_lightning_spell_mods', 'no_chaos_spell_mods']
prefix T2 ['no_chaos_spell_mods', 'no_cold_spell_mods', 'no_fire_spell_mods', 'no_lightning_spell_mods'] ['no_physical_spell_mods']
prefix T1 ['no_chaos_spell_mods', 'no_cold_spell_mods', 'no_fire_spell_mods', 'no_lightning_spell_mods'] ['no_physical_spell_mods']
suffix T1 ['no_chaos_spell_mods', 'no_cold_spell_mods', 'no_fire_spell_mods', 'no_lightning_spell_mods'] ['no_physical_spell_mods']
```

## Minimum Modifier Level

Source: https://poe2db.tw/us/Minimum_Modifier_Level, accessed 2026-11-30: "Added random Modifiers are at least this level or higher, except if a specific Modifier type would be excluded entirely from being able to roll." Perfect Orb of Transmutation and Perfect Orb of Augmentation (https://poe2db.tw/us/Perfect_Orb_of_Transmutation, https://poe2db.tw/us/Perfect_Orb_of_Augmentation): "Minimum Modifier Level: 70". Greater orbs: 44. Transmutation: "Upgrades a Normal item to a Magic item with 1 modifier". Augmentation: "Augments a Magic item with a new random modifier". poe2wiki.net returned a bot wall (Anubis) and was not read.

## Filler weights (Bows)

poe2db publishes `DropChance` as a JSON string for a real weight and as the number `1` where it has none. On Bows, the level-65 tier of LifeLeech ("of the Vampire") and of ManaLeech ("of the Desperate") carry the number `1`; every other natural Bows and Wands tier carries a string. data/weights.json marks both tiers `weightSource: "absent"`, weight 1.
