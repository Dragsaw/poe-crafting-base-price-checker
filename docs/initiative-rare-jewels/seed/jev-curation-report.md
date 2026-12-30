# TypeSafe Jev (`jev-1.16.0`) Offline Rare Jewel Curation Report

**Date:** 2026-12-30  
**Model:** `jev-1.16.0` (`POST https://api.typesafe.ai/v1/systemone`, batched 100 triples = 200 atomic `Noul` questions per shared-state call)  
**Scope:** Strictly `Ruby`, `Emerald`, and `Sapphire` (Broad Meta + Duelist `Banner AoE`, `Banner Glory`, `Sand Disk AoE`; other 6 borderline mods excluded).  
**Output artifact:** `curated-jewel-pools-final.json` (untracked, ready to promote to `data/rare-jewels/tracked.json`).

---

## 1. Executive Summary & Sync Budget Impact

| Metric | Pre-Jev (Broad + Duelist) | Post-Jev (`active`) | Delta / Notes |
|---|---:|---:|---|
| **Total Deduped 3-Mod Triples** | **3,892** | **2,982** | **-910 pruned (-23.4%)**, incl. **+24** deterministic S-tier 4-mod hole-heals |
| Ruby (7 archetypes) | 1,240 | **858** (480 `2P1S` / 378 `1P2S`) | -382 (69.2% kept) |
| Emerald (9 archetypes) | 1,275 | **1,162** (649 `2P1S` / 513 `1P2S`) | -113 (91.1% kept) |
| Sapphire (9 archetypes) | 1,377 | **962** (500 `2P1S` / 462 `1P2S`) | -415 (69.9% kept) |
| **Full `4/4` 4-Mod Jackpots** | 5,800 | **3,627** (+ 416 `3/4` scarce candidates) | Zero single-triple holes in S-tier (`avg3 >= 0.92`) 4-mod combos |
| **Sync Time @ `44/hr` Unauth** *(new `300:21600` limit, ~88% pacer)* | 88.5h (3.69d) | **67.8h (2.82d)** | **Saves 20.7h** — fits strictly under 3 days unauthenticated |
| **Sync Time with `POESESSID`** *(`88/hr` / `158/hr` / `180/hr`)* | 44.2h / 24.6h / 21.6h | **33.9h / 18.9h / 16.6h** | < 1.5 days at 88/hr; < 19h at 158–180/hr |
| **Jev API Spend (All Calibrations + Full Run + State-Fix Slice)** | — | **1,170,818 input tokens** (54 requests) | **$0.02459** (Dec 30 promo) / **$0.04917** (std) vs $0.08 / 2M cap |

---

## 2. Duelist Banner & Sand Disk Additions (Pre-Jev Delta: +256 Triples)

- **Ruby — Added 7th archetype `ruby-duelist-banner-sand` (8P × 7S = 364 triples, +211 net new after deduplication against `ruby-sword-phys-bleed` & `ruby-block-armour-tank`):**
  - Added `explicit.stat_429143663` (*Banner Skills have #% increased Area of Effect*), `explicit.stat_1869147066` (*#% increased Glory generation for Banner Skills*), and `explicit.stat_1876670776` (*Sand Disks have #% increased Area of Effect*) surgically alongside Sword, Attack, Melee, Global Phys, Max Rage, AoE, Block, Rage on Hit, Life Leech, Life Regen, Max Fire Res, and Crit Multi.
  - Zero cross-multiplication with Maces, Warcries, Fissures, Fire/Ignite, Totems, Shapeshift, or Bleed Duration.
- **Emerald — Extended `emerald-impale-phys` (6P × 5S → 6P × 6S = 180 triples, +45 net new):**
  - Added `explicit.stat_1876670776` (*Sand Disks have #% increased Area of Effect*) surgically to Duelist Physical Impale / Sand Stance without crossing into Bows, Crossbows, Quarterstaves, Spears, Poison, or Traps.
- **Other 6 borderline modifiers kept excluded:** Ruby `MinionLife`, Emerald `ProjectileSpeed` / `Mark Effect` / `Accuracy%` / `SlowPotency`, Emerald/Sapphire `Fragment Damage`, Ruby/Sapphire `PresenceRadius`, Sapphire `Flammability`.

---

## 3. Per-Archetype Pre-Jev vs Post-Jev Breakdown

| Jewel | Archetype ID | Pre-Jev Triples | Active (`post-Jev`) | Pruned | Keep Rate | Active `4/4` Quads |
|---|---|---:|---:|---:|---:|---:|
| Ruby | `ruby-sword-phys-bleed` | 288 | **234** | 54 | 81.3% | 264 / 420 |
| Ruby | `ruby-mace-slam-warcry` | 294 | **270** | 24 | 91.8% | 350 / 441 |
| Ruby | `ruby-fire-ignite-melee` | 231 | **105** | 126 | 45.5% | 76 / 315 |
| Ruby | `ruby-block-armour-tank` | 170 | **121** | 49 | 71.2% | 106 / 200 |
| Ruby | `ruby-totem-warcry` | 100 | **58** | 42 | 58% | 38 / 100 |
| Ruby | `ruby-shapeshift-melee` | 100 | **100** | 0 | 100% | 100 / 100 |
| Ruby | `ruby-duelist-banner-sand` | 364 | **277** | 87 | 76.1% | 326 / 588 |
| **Ruby Deduped Total** | **7 archetypes** | **1240** | **858** | **382** | **69.2%** | **994 / 1898** |
| Emerald | `emerald-bow-quiver` | 231 | **198** | 33 | 85.7% | 234 / 315 |
| Emerald | `emerald-crossbow` | 231 | **231** | 0 | 100% | 315 / 315 |
| Emerald | `emerald-quarterstaff-monk` | 288 | **285** | 3 | 99% | 405 / 420 |
| Emerald | `emerald-spear-huntress` | 231 | **227** | 4 | 98.3% | 301 / 315 |
| Emerald | `emerald-poison-ambush-shadow` | 231 | **220** | 11 | 95.2% | 272 / 315 |
| Emerald | `emerald-impale-phys` | 180 | **176** | 4 | 97.8% | 207 / 225 |
| Emerald | `emerald-trap-hazard` | 135 | **78** | 57 | 57.8% | 51 / 150 |
| Emerald | `emerald-parry-buckler` | 48 | **48** | 0 | 100% | 36 / 36 |
| Emerald | `emerald-companion` | 48 | **44** | 4 | 91.7% | 26 / 36 |
| **Emerald Deduped Total** | **9 archetypes** | **1275** | **1162** | **113** | **91.1%** | **1601 / 1876** |
| Sapphire | `sapphire-es-mom-caster` | 364 | **285** | 79 | 78.3% | 351 / 588 |
| Sapphire | `sapphire-chaos-wither-es` | 231 | **166** | 65 | 71.9% | 157 / 315 |
| Sapphire | `sapphire-minion-es` | 135 | **71** | 64 | 52.6% | 43 / 150 |
| Sapphire | `sapphire-trap-shadow` | 231 | **116** | 115 | 50.2% | 84 / 315 |
| Sapphire | `sapphire-dagger-shadow` | 231 | **120** | 111 | 51.9% | 75 / 315 |
| Sapphire | `sapphire-triggered-meta` | 180 | **152** | 28 | 84.4% | 164 / 225 |
| Sapphire | `sapphire-cold-recoup-caster` | 100 | **96** | 4 | 96% | 87 / 100 |
| Sapphire | `sapphire-plant-caster` | 100 | **100** | 0 | 100% | 100 / 100 |
| Sapphire | `sapphire-ignite-caster` | 100 | **100** | 0 | 100% | 100 / 100 |
| **Sapphire Deduped Total** | **9 archetypes** | **1377** | **962** | **415** | **69.9%** | **1032 / 2026** |

---

## 4. State Design, Atomic `Noul` Questions, Calibration & Truth Table

### 4.1 Design (Following `typesafe-ai` `SKILL.md`)
- **Shared per-color `state`:** Compact JSON containing only PoE 2 1.0 sub-build archetypes and indisputable mechanical rules (Chaos ≠ Elemental, Cold ≠ Lightning split, Player damage ≠ Minion damage, CI ES-threshold vs Life-on-Kill/Recoup clash, Hybrid ES+MoM validity, Duelist Banner/Sand Disk boundaries, Invoker Monk dual-element Tempest Flurry + Herald of Ice validity).
- **Two atomic `Noul` questions per triple** (inline modifier texts in structured `instructions`, concise concrete `true`/`false` `criteria`):
  1. `no_clash`: *"Are these three jewel modifiers mechanically compatible on one build per `poe2_mechanical_rules`?"*
  2. `single_build_synergy`: *"Would a single build in `active_1_0_archetypes` want all three modifiers on an endgame rare jewel?"*
- **Calibration & State-Audit Iteration (Zero Prompt Gymnastics):**
  - **Calibration Probe 1 → 2 → 3 (25 hand-picked positive/negative/edge cases, 31,355 input tokens total):** Refined `state` to separate distinct sub-builds (e.g. Fire Hit vs Ignite DoT, Cold Trap vs Chaos Trap, Knight Banner core pair vs triple-utility overload) until **25/25** calibration cases separated cleanly (all 14 positives `>= 0.84` on both Nouls; all 7 hard negatives `<= 0.08` on synergy).
  - **Post-full-run individual-answer audit:** Caught two genuine `state` human-test defects: (1) a stray word `"threshold"` in Sapphire's negative trade-bar clause had over-penalized legitimate CI ES-to-Stun/Ailment Threshold triples, and (2) Emerald's Infiltrator description omitted Shadow Clones (`Shade duration`). Fixed both facts cleanly in `state` and re-scored only those 423 affected triples (115,606 tokens, $0.0024).

### 4.2 Final 25-Case Calibration Results

| Case | Expected | `no_clash` | `synergy` | Verdict | Modifiers |
|---|---|---:|---:|---|---|
| `R_POS_sword_rage` | keep | 0.990 | 0.990 | **ACTIVE** | # to Maximum Rage + #% increased Damage with Swords + Gain # Rage on Melee Hit |
| `R_POS_block_shield_maxfire` | keep | 0.990 | 0.930 | **ACTIVE** | #% increased Armour, Evasion and Energy Shield from Equipped Shield + #% increased Block chance + #% to Maximum Fire Resistance |
| `R_POS_knight_banner_sword` | keep | 0.990 | 0.840 | **ACTIVE** | Banner Skills have #% increased Area of Effect + #% increased Damage with Swords + #% increased Glory generation for Banner Skills |
| `R_POS_duelist_sand_sword` | keep | 0.990 | 0.920 | **ACTIVE** | #% increased Global Physical Damage + #% increased Damage with Swords + Sand Disks have #% increased Area of Effect |
| `R_NEG_totem_vs_warcry_dmg` | prune | 0.330 | 0.010 | **PRUNED** | #% increased Damage with Warcries + #% increased Totem Damage + #% increased Totem Placement speed |
| `R_NEG_triple_banner_sand_qol` | prune | 0.370 | 0.020 | **PRUNED** | Banner Skills have #% increased Area of Effect + #% increased Glory generation for Banner Skills + Sand Disks have #% increased Area of Effect |
| `R_EDGE_firepen_ignite_flam` | edge | 0.180 | 0.020 | **PRUNED** | Damage Penetrates #% Fire Resistance + #% increased Ignite Magnitude + #% increased Flammability Magnitude |
| `R_EDGE_mace_warcry_stun_qol` | edge | 0.970 | 0.580 | **ACTIVE** | #% increased Area of Effect + #% increased Warcry Speed + #% increased Stun Buildup |
| `E_POS_bow_quiver_ms` | keep | 0.990 | 0.990 | **ACTIVE** | #% increased bonuses gained from Equipped Quiver + #% increased Damage with Bows + #% increased Movement Speed |
| `E_POS_impale_trifecta` | keep | 0.990 | 0.980 | **ACTIVE** | #% Surpassing chance to extract an additional Impale + #% increased Impale Magnitude + You can apply # Maximum Impales on targets |
| `E_POS_crossbow_reload` | keep | 0.980 | 0.970 | **ACTIVE** | #% increased Projectile Damage + #% increased Damage with Crossbows + #% increased Crossbow Reload speed |
| `E_POS_poison_faster_dur` | keep | 0.980 | 0.970 | **ACTIVE** | #% increased Magnitude of Poison you inflict + #% increased Poison Duration + Damaging Ailments deal damage #% faster |
| `E_EDGE_monk_dual_ele_freeze` | keep | 0.990 | 0.990 | **ACTIVE** | Herald Skills deal #% increased Damage + #% increased Lightning Damage + #% increased Freeze Buildup with Quarterstaves |
| `E_EDGE_impale_sand_disk` | keep | 0.990 | 0.970 | **ACTIVE** | #% increased Attack Damage + #% increased Impale Magnitude + Sand Disks have #% increased Area of Effect |
| `E_EDGE_companion_spear_as` | edge | 0.960 | 0.780 | **ACTIVE** | Companions deal #% increased Damage + #% increased Damage with Spears + #% increased Attack Speed |
| `E_NEG_trap_ailment_ev_shade` | edge | 0.690 | 0.050 | **PRUNED** | #% increased Evasion Rating + #% increased Shade duration + Hazards have #% Surpassing Chance to Rearm |
| `S_POS_es_focus_mom` | keep | 1.000 | 0.990 | **ACTIVE** | #% increased maximum Energy Shield + #% increased Energy Shield from Equipped Focus + #% of Damage is taken from Mana before Life |
| `S_POS_es_recharge_spell_mom` | keep | 0.990 | 0.990 | **ACTIVE** | #% faster start of Energy Shield Recharge + #% increased Spell Damage + #% of Damage is taken from Mana before Life |
| `S_POS_minion_es_speed` | keep | 0.990 | 0.980 | **ACTIVE** | Minions deal #% increased Damage + #% increased maximum Energy Shield + Minions have #% increased Attack and Cast Speed |
| `S_POS_cold_trap_cdr` | keep | 0.990 | 0.980 | **ACTIVE** | #% increased Trap Damage + #% increased Cold Damage + #% increased Cooldown Recovery Rate for throwing Traps |
| `S_NEG_minion_corpse_playerdmg` | prune | 0.810 | 0.020 | **PRUNED** | Minions deal #% increased Damage + #% increased Damage if you have Consumed a Corpse Recently + Minions have #% increased Attack and Cast Speed |
| `S_NEG_chaos_cold_freeze` | prune | 0.010 | 0.010 | **PRUNED** | #% increased Cold Damage + #% increased Chaos Damage + #% increased Freeze Buildup |
| `S_NEG_chaos_ele_trap` | prune | 0.140 | 0.010 | **PRUNED** | #% increased Elemental Damage + #% increased Chaos Damage + #% increased Cooldown Recovery Rate for throwing Traps |
| `S_NEG_cold_shock_clash` | prune | 0.020 | 0.010 | **PRUNED** | #% increased Magnitude of Shock you inflict + #% increased Cold Damage + #% increased chance to Shock |
| `S_NEG_ci_es_thresh_lifeonkill` | prune | 0.160 | 0.080 | **PRUNED** | #% increased maximum Energy Shield + Recover #% of maximum Life on Kill + Add #% of maximum Energy Shield to your Stun Threshold |

### 4.3 Deterministic Code Truth Table
1. **Primary Gate (`SKILL.md` standard 0.70 Noul threshold):** `no_clash >= 0.70` **AND** `single_build_synergy >= 0.70` → **`active`** (`jev_pass`, `2,958` triples).
2. **S-Tier 4-Mod Single-Triple Hole-Heal Gate (pure code):** If a triple is mechanically clean (`no_clash >= 0.90`), non-negative (`single_build_synergy >= 0.55`), and is the **sole missing subset** of a 4-mod jackpot whose other 3 constituent triples ALL have `no_clash >= 0.90` and `avg(single_build_synergy) >= 0.92` → **`active`** (`4mod_hole_heal`, **`24`** triples promoted, restoring **`91`** S-tier 4-mod jackpots to full `4/4` coverage).
3. **Otherwise → `pruned`:** Recorded in `curated-jewel-pools-final.json` with exact `jevScores` and `statusReason` (`mechanic_clash`: `118`, `split_or_weak_synergy`: `147`, `borderline_synergy_below_0_70`: `645`).

---

## 5. Concrete Examples: Pruned Clashes, Kept Triples & Borderline Band

### 5.1 15 Concrete Mechanical Clashes & Weak-Synergy Triples Caught and Pruned by Jev

| # | Jewel | `no_clash` | `synergy` | Reason | Modifiers | Source Archetype(s) |
|---:|---|---:|---:|---|---|---|
| 1 | Sapphire | 0.01 | 0.01 | `mechanic_clash` | #% increased Cold Damage + #% increased Chaos Damage + #% increased Freeze Buildup | `sapphire-trap-shadow` |
| 2 | Sapphire | 0.01 | 0.01 | `mechanic_clash` | #% increased Elemental Damage + #% increased Chaos Damage + #% increased Freeze Buildup | `sapphire-trap-shadow` |
| 3 | Sapphire | 0.02 | 0.01 | `mechanic_clash` | #% increased Magnitude of Shock you inflict + #% increased Freeze Buildup + #% increased Mana Regeneration Rate | `sapphire-triggered-meta` |
| 4 | Sapphire | 0.82 | 0.02 | `split_or_weak_synergy` | Minions deal #% increased Damage + #% increased Damage if you have Consumed a Corpse Recently + Minions have #% increased Attack and Cast Speed | `sapphire-minion-es` |
| 5 | Sapphire | 0.07 | 0.07 | `mechanic_clash` | #% faster start of Energy Shield Recharge + Recover #% of maximum Life on Kill + Add #% of maximum Energy Shield to your Stun Threshold | `sapphire-dagger-shadow` |
| 6 | Sapphire | 0.02 | 0.01 | `mechanic_clash` | #% increased Trap Damage + #% increased Chaos Damage + #% increased Freeze Buildup | `sapphire-trap-shadow` |
| 7 | Ruby | 0.09 | 0.01 | `mechanic_clash` | #% increased Damage with Warcries + #% increased Totem Damage + #% increased Skill Effect Duration | `ruby-totem-warcry` |
| 8 | Ruby | 0.31 | 0.02 | `mechanic_clash` | Banner Skills have #% increased Area of Effect + #% increased Glory generation for Banner Skills + Sand Disks have #% increased Area of Effect | `ruby-duelist-banner-sand` |
| 9 | Ruby | 0.18 | 0.02 | `mechanic_clash` | Damage Penetrates #% Fire Resistance + #% increased Ignite Magnitude + #% increased Flammability Magnitude | `ruby-fire-ignite-melee` |
| 10 | Ruby | 0.79 | 0.14 | `split_or_weak_synergy` | Damage Penetrates #% Fire Resistance + #% increased Magnitude of Damaging Ailments you inflict with Critical Hits + #% of Skill Mana Costs Converted to Life Costs | `ruby-fire-ignite-melee` |
| 11 | Ruby | 0.99 | 0.55 | `borderline_synergy_below_0_70` | #% increased Armour + #% increased Block chance + Gain # Rage when Hit by an Enemy | `ruby-block-armour-tank` |
| 12 | Emerald | 0.74 | 0.10 | `split_or_weak_synergy` | #% increased Evasion Rating + #% increased Shade duration + Hazards have #% Surpassing Chance to Rearm | `emerald-trap-hazard` |
| 13 | Emerald | 0.74 | 0.12 | `split_or_weak_synergy` | #% increased Hazard Damage + #% increased Evasion Rating + #% increased Shade duration | `emerald-trap-hazard` |
| 14 | Emerald | 0.90 | 0.36 | `borderline_synergy_below_0_70` | #% increased Evasion Rating + #% increased Cooldown Recovery Rate + #% increased Cooldown Recovery Rate for throwing Traps | `emerald-trap-hazard` |
| 15 | Emerald | 0.93 | 0.43 | `borderline_synergy_below_0_70` | #% increased bonuses gained from Equipped Quiver + #% increased Cooldown Recovery Rate + #% Surpassing chance to Pierce a target | `emerald-bow-quiver` |

### 5.2 15 Concrete High-Signal Triples Kept Active

| # | Jewel | `no_clash` | `synergy` | Modifiers | Multi-Archetype Tags |
|---:|---|---:|---:|---|---|
| 1 | Ruby | 0.99 | 0.99 | # to Maximum Rage + #% increased Damage with Swords + Gain # Rage on Melee Hit | `ruby-duelist-banner-sand`, `ruby-sword-phys-bleed` |
| 2 | Ruby | 0.99 | 0.79 | Banner Skills have #% increased Area of Effect + #% increased Damage with Swords + #% increased Glory generation for Banner Skills | `ruby-duelist-banner-sand` |
| 3 | Ruby | 0.99 | 0.94 | #% increased Global Physical Damage + #% increased Damage with Swords + Sand Disks have #% increased Area of Effect | `ruby-duelist-banner-sand` |
| 4 | Ruby | 0.99 | 0.98 | #% increased Damage with Maces + Empowered Attacks deal #% increased Damage + #% Surpassing Chance to create an additional Fissure | `ruby-mace-slam-warcry` |
| 5 | Ruby | 0.99 | 0.95 | #% increased Armour, Evasion and Energy Shield from Equipped Shield + #% increased Block chance + #% to Maximum Fire Resistance | `ruby-block-armour-tank` |
| 6 | Emerald | 0.99 | 0.98 | #% increased bonuses gained from Equipped Quiver + #% increased Damage with Bows + #% increased Movement Speed | `emerald-bow-quiver` |
| 7 | Emerald | 0.99 | 0.98 | #% Surpassing chance to extract an additional Impale + #% increased Impale Magnitude + You can apply # Maximum Impales on targets | `emerald-impale-phys` |
| 8 | Emerald | 0.98 | 0.97 | #% increased Attack Damage + #% increased Impale Magnitude + Sand Disks have #% increased Area of Effect | `emerald-impale-phys` |
| 9 | Emerald | 0.99 | 0.99 | Herald Skills deal #% increased Damage + #% increased Lightning Damage + #% increased Freeze Buildup with Quarterstaves | `emerald-quarterstaff-monk` |
| 10 | Emerald | 0.98 | 0.97 | #% increased Magnitude of Poison you inflict + #% increased Poison Duration + Damaging Ailments deal damage #% faster | `emerald-poison-ambush-shadow` |
| 11 | Sapphire | 1.00 | 0.99 | #% increased maximum Energy Shield + #% increased Energy Shield from Equipped Focus + #% of Damage is taken from Mana before Life | `sapphire-chaos-wither-es`, `sapphire-es-mom-caster`, `sapphire-plant-caster` |
| 12 | Sapphire | 1.00 | 0.99 | #% faster start of Energy Shield Recharge + #% increased Spell Damage + #% of Damage is taken from Mana before Life | `sapphire-es-mom-caster` |
| 13 | Sapphire | 0.99 | 0.98 | Minions deal #% increased Damage + #% increased maximum Energy Shield + Minions have #% increased Attack and Cast Speed | `sapphire-minion-es` |
| 14 | Sapphire | 0.99 | 0.99 | #% increased Trap Damage + #% increased Cold Damage + #% increased Cooldown Recovery Rate for throwing Traps | `sapphire-trap-shadow` |
| 15 | Sapphire | 0.99 | 0.99 | #% increased Withered Magnitude + #% increased Chaos Damage + #% increased Cast Speed | `sapphire-chaos-wither-es` |

### 5.3 15 Concrete Borderline Band (`0.30–0.70` Synergy) Items (Healed S-Tier Holes vs Pruned Borderline)

*(Total items in `no_clash >= 0.70` & `0.30 <= synergy <= 0.70` band: **701** — **24** healed for S-tier 4-mod completeness, remaining **677** pruned.)*

| # | Jewel | `no_clash` | `synergy` | Final Status | Modifiers |
|---:|---|---:|---:|---|---|
| 1 | Ruby | 0.98 | 0.69 | **ACTIVE** (`4mod_hole_heal`) | #% increased Fire Damage + #% of Skill Mana Costs Converted to Life Costs + #% increased Life Regeneration rate |
| 2 | Ruby | 0.98 | 0.69 | **ACTIVE** (`4mod_hole_heal`) | #% increased Attack Damage + #% increased Elemental Damage + #% to Maximum Fire Resistance |
| 3 | Ruby | 0.99 | 0.67 | **ACTIVE** (`4mod_hole_heal`) | #% increased Global Physical Damage + #% increased Critical Damage Bonus + #% increased Life Regeneration rate |
| 4 | Ruby | 0.97 | 0.68 | **ACTIVE** (`4mod_hole_heal`) | #% increased Area of Effect + #% increased Attack Damage + #% increased Warcry Cooldown Recovery Rate |
| 5 | Ruby | 0.99 | 0.66 | **ACTIVE** (`4mod_hole_heal`) | #% increased Area of Effect + #% increased Bleeding Duration + #% increased amount of Life Leeched |
| 6 | Ruby | 0.97 | 0.66 | **ACTIVE** (`4mod_hole_heal`) | #% increased Area of Effect + #% increased Attack Damage + #% increased Warcry Speed |
| 7 | Ruby | 0.98 | 0.30 | **PRUNED** (`borderline_synergy_below_0_70`) | #% increased Elemental Damage + #% of Skill Mana Costs Converted to Life Costs + #% increased Critical Damage Bonus |
| 8 | Sapphire | 0.98 | 0.39 | **PRUNED** (`borderline_synergy_below_0_70`) | #% increased Trap Damage + #% increased Freeze Buildup + Damaging Ailments deal damage #% faster |
| 9 | Sapphire | 0.97 | 0.44 | **PRUNED** (`borderline_synergy_below_0_70`) | #% increased Area of Effect + Add #% of maximum Energy Shield to your Ailment Threshold + #% increased Cooldown Recovery Rate for throwing Traps |
| 10 | Sapphire | 0.97 | 0.49 | **PRUNED** (`borderline_synergy_below_0_70`) | #% increased Trap Damage + Add #% of maximum Energy Shield to your Stun Threshold + Hazards have #% Surpassing Chance to Rearm |
| 11 | Sapphire | 0.97 | 0.53 | **PRUNED** (`borderline_synergy_below_0_70`) | #% faster start of Energy Shield Recharge + #% increased Damage with Daggers + Add #% of maximum Energy Shield to your Ailment Threshold |
| 12 | Ruby | 0.97 | 0.57 | **PRUNED** (`borderline_synergy_below_0_70`) | #% increased Area of Effect + Banner Skills have #% increased Area of Effect + #% increased Life Regeneration rate |
| 13 | Emerald | 0.85 | 0.60 | **PRUNED** (`borderline_synergy_below_0_70`) | #% increased Projectile Damage + #% increased Attack Damage + #% increased Cooldown Recovery Rate |
| 14 | Sapphire | 0.97 | 0.63 | **PRUNED** (`borderline_synergy_below_0_70`) | #% increased Curse Magnitudes + #% increased maximum Energy Shield + Add #% of maximum Energy Shield to your Ailment Threshold |
| 15 | Sapphire | 0.99 | 0.66 | **PRUNED** (`borderline_synergy_below_0_70`) | Minions deal #% increased Damage + #% increased maximum Energy Shield + Add #% of maximum Energy Shield to your Stun Threshold |

---

## 6. Post-Pruning 4-Mod Jackpot (`4/4` Subset) Coverage Verification

| Jewel | Pre-Jev 4-Mod Quads | Post-Jev Full `4/4` Jackpots | Post-Jev `3/4` Scarce Candidates | Healed Single-Triple Holes |
|---|---:|---:|---:|---:|
| Ruby | 1,898 | **994** | 171 | +10 |
| Emerald | 1,876 | **1,601** | 95 | +6 |
| Sapphire | 2,026 | **1,032** | 150 | +8 |
| **Total** | **5,800** | **3,627** | **416** | **+24** |

### All Healed Single-Triple S-Tier 4-Mod Holes (`statusReason: "4mod_hole_heal"`)

| Jewel | `no_clash` | `synergy` | Healed Triple Modifiers |
|---|---:|---:|---|
| Ruby | 0.98 | 0.69 | #% increased Attack Damage + #% increased Elemental Damage + #% to Maximum Fire Resistance |
| Ruby | 0.98 | 0.69 | #% increased Fire Damage + #% of Skill Mana Costs Converted to Life Costs + #% increased Life Regeneration rate |
| Emerald | 0.95 | 0.69 | #% increased Evasion Rating + #% increased Poison Duration + Damaging Ailments deal damage #% faster |
| Ruby | 0.97 | 0.68 | #% increased Area of Effect + #% increased Attack Damage + #% increased Warcry Cooldown Recovery Rate |
| Emerald | 0.97 | 0.68 | #% increased Evasion Rating + #% to Maximum Lightning Resistance + #% increased Movement Speed |
| Sapphire | 0.96 | 0.68 | #% increased maximum Energy Shield + #% of Damage taken Recouped as Life + #% increased Cast Speed |
| Ruby | 0.99 | 0.67 | #% increased Global Physical Damage + #% increased Critical Damage Bonus + #% increased Life Regeneration rate |
| Ruby | 0.99 | 0.66 | #% increased Area of Effect + #% increased Bleeding Duration + #% increased amount of Life Leeched |
| Ruby | 0.97 | 0.66 | #% increased Area of Effect + #% increased Attack Damage + #% increased Warcry Speed |
| Emerald | 0.94 | 0.66 | #% increased Evasion Rating + #% increased Duration of Damaging Ailments on Enemies + Damaging Ailments deal damage #% faster |
| Sapphire | 0.99 | 0.65 | #% increased maximum Energy Shield + Add #% of maximum Energy Shield to your Ailment Threshold + #% increased Critical Damage Bonus |
| Sapphire | 0.95 | 0.65 | #% increased maximum Energy Shield + #% of Damage taken Recouped as Life + #% increased Freeze Buildup |
| Ruby | 0.99 | 0.64 | #% increased Area of Effect + #% increased Bleeding Duration + #% to Maximum Fire Resistance |
| Ruby | 0.97 | 0.63 | # to Maximum Rage + #% increased Stun Buildup + #% to Maximum Fire Resistance |
| Sapphire | 0.98 | 0.61 | #% increased Elemental Damage + #% increased Cooldown Recovery Rate for throwing Traps + Damaging Ailments deal damage #% faster |
| Ruby | 0.99 | 0.60 | #% increased Fire Damage + #% of Skill Mana Costs Converted to Life Costs + #% to Maximum Fire Resistance |
| Emerald | 0.90 | 0.59 | #% increased Evasion Rating + #% increased Cooldown Recovery Rate + #% increased Movement Speed |
| Emerald | 0.90 | 0.58 | #% increased Evasion Rating + #% increased Cooldown Recovery Rate + #% increased Attack Speed |
| Sapphire | 0.96 | 0.58 | #% increased Energy Shield from Equipped Focus + #% increased Chaos Damage + #% to Maximum Cold Resistance |
| Sapphire | 0.98 | 0.58 | #% increased Energy Shield from Equipped Focus + #% increased Withered Magnitude + #% to Maximum Cold Resistance |
| Emerald | 0.91 | 0.56 | #% increased Evasion Rating + #% increased Cooldown Recovery Rate + #% to Maximum Lightning Resistance |
| Sapphire | 0.99 | 0.56 | #% increased Energy Shield from Equipped Focus + #% increased Withered Magnitude + #% increased Mana Regeneration Rate |
| Ruby | 0.97 | 0.55 | #% increased Area of Effect + Sand Disks have #% increased Area of Effect + #% to Maximum Fire Resistance |
| Sapphire | 0.98 | 0.55 | #% increased Trap Damage + #% increased Elemental Damage + Damaging Ailments deal damage #% faster |
