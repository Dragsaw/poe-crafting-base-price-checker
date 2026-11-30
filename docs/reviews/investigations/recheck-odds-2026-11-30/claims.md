---
type: codebase
repository: .
commit: 5b701f4c
topic: per-line odds of crafted Combinations
created: 2026-11-30T14:29
---

- (assumption) Headless codebase run for the coordinator; verdict required (overrides the no-recommendation rule).
- (assumption) Single agent: research firewall not in force; hand derivation uses only pool figures, poe2db data and the transmute/augment rules.
- (assumption) Output path: the task names the investigations folder, so the run folder is docs/reviews/investigations/recheck-odds-2026-11-30.
- (assumption) Scope: perfect recipe (floor 70), Crafting Item Level 82, data/ at 5b701f4.
- (source) poe2db.tw/us/Wands and /us/Bows ModsView JSON (normal list), accessed 2026-11-30, banner Runes of Aldur v0.5; comparison in imports/poe2db-pools-2026-11-30.md
- (source) poe2db.tw/us/Minimum_Modifier_Level, /us/Perfect_Orb_of_Transmutation, /us/Perfect_Orb_of_Augmentation, /us/Greater_Orb_of_*, accessed 2026-11-30
- (source) poe2wiki.net orb pages: Anubis bot wall, not read
- (claim) ref=[1] status=verified kind=code — p comes from combinationSplit (packages/core/src/probability.ts:291 (combinationSplit) @ 5b701f4)
- (claim) ref=[2] status=verified kind=code — eligible keeps a modifier's top tier below the floor (packages/core/src/probability.ts:134 (eligible) @ 5b701f4)
- (claim) ref=[3] status=verified kind=code — the augment drops tiers sharing modGroup or blocked by a tag (packages/core/src/probability.ts:219 (isExcludedBy) @ 5b701f4)
- (claim) ref=[4] status=verified kind=code — one draw order's numerator (packages/core/src/probability.ts:249 (orderedTerm) @ 5b701f4)
- (claim) ref=[5] status=verified kind=data — Wands and Bows pools in data/weights.json equal poe2db natural pools: 185 and 140 tiers, 0 mismatches (imports/poe2db-pools-2026-11-30.md)
- (claim) ref=[6] status=verified kind=data — hand derivations equal core: Wands 2,609 / 5,219 / 2,433, Bows 72 / 288
- (event) Owner's 1 in 5,500 for T2 Spell Dmg + T1 Phys Spells matches the line T2 Spell Phys Dmg + T1 Spells (core 5,526); the named line is 2,609.
- (event) Closed: verdict correct, no fix PR, no ledger entry.
- (event) Correction: no separate verifier agent ran; status=verified on refs 1-6 means checked by this agent (hand derivation, poe2db comparison, running app).
- (event) Correction to the earlier event: the 1 in 5,500 line is T2 % Chaos + T1 Spells (core 5,526), per the running app; the earlier event named T2 Spell Phys Dmg + T1 Spells from a number match only.
- (claim) ref=[7] status=verified kind=app — pnpm dev at 5b701f4, perfect, item level 82: Wands lines print 'T2 Spell Dmg · T1 Phys Spells 1 in 2,600', then 'T2 % Chaos · T1 Spells 1 in 5,500', 'T1 Spell Dmg · T1 Phys Spells 1 in 5,200', 'T2 Spell Phys Dmg · T1 Phys Spells 1 in 2,400' (agent-browser snapshot)
- (claim) ref=[8] status=verified kind=data — addsTags equal poe2db adds_no and blockedByTags equal the no_* tags of poe2db spawn_no for every Wands and Bows tier
- (claim) ref=[9] status=unverified kind=rule — one prefix + one suffix on a magic item, augment to the open slot, joint weighted transmute draw: no source read this run states them
