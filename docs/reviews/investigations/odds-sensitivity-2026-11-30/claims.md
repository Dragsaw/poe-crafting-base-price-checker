---
type: codebase
repository: .
commit: 4cbfa02
topic: sensitivity of crafted EV to the transmute draw rule
created: 2026-11-30T15:30
---

- (assumption) Headless run for the coordinator; investigation only, no product code changes.
- (assumption) Single agent; no separate verifier ran. status=verified means checked by the harness gates or by this agent's arithmetic.
- (assumption) Scope: every crafted row, both recipes, Crafting Item Level 82 and 79, data/ at 4cbfa02, dataset generatedAt 2026-11-30T10:59:05Z, threshold 0.25.
- (assumption) The 50/50 rule keeps the AD-17 augment rule, scope, floor and exclusions; only the transmute's slot choice changes.
- (source) imports/harness.md: untracked Vitest harness, deleted after the run
- (source) poe2db.tw/us/Orb_of_Transmutation, /us/Orb_of_Augmentation, accessed 2026-11-30
- (source) pathofexile.com/forum/view-thread/3172894 and /3839410/page/2, accessed 2026-11-30
- (source) poe2wiki.net/wiki/Modifier, poewiki.net/wiki/Modifier, poewiki.net/wiki/Exalted_Orb: Anubis bot wall, not read
- (claim) ref=[1] status=verified kind=code — the joint-draw column equals core's p, grossPayout, craftCost and ev for all 160 crafted rows (harness gates)
- (claim) ref=[2] status=verified kind=data — 4 of 160 rows change sign under 50/50, all perfect at level 79, all + to −: Spears, Talismans, Quarterstaves, Wands
- (claim) ref=[3] status=verified kind=math — without an exclusion both rules give w_P·w_S/(T_P·T_S); all 60 Bows lines at perfect 82 are unchanged
- (claim) ref=[4] status=verified kind=data — Wands lines at perfect 82 move by −5% to +4%: 2,609→2,712, 5,219→5,424, 2,433→2,401, 5,526→5,237
- (claim) ref=[5] status=verified kind=data — the largest ΔEV is −0.056 div per attempt (Spears, perfect, 79), driven by the stop-early cost (useful share 0.162→0.408)
- (claim) ref=[6] status=verified kind=data — the forum figures 44,755 and 2,255 equal the Bows and the Crossbows prefix totals in data/weights.json at level 82 (no floor; perfect floor)
- (event) Correction after review: §3 mechanism restated (an exclusion boosts the order whose augment pool it shrinks); the test sized against the floor reading, then cited to the owner-confirmed GM-8 after rebase; greater max ΔEV attributed to gross payout.
- (claim) ref=[7] status=unverified kind=rule — which transmute rule the game uses: no source read this run states it
- (event) Closed: rankings change little; 4 sign flips at perfect 79; in-game test proposed (40 perfect transmutes on ilvl 82+ Spears, cut at 13 prefixes, under GM-8; 80 with a cut at 32 holds under every floor reading).
- (source) docs/domain/game-mechanics.md GM-2 (transmute rule, unconfirmed), GM-3, GM-4, GM-8 (floor keeps the top tier), on master at 0d181a4
- (event) 2026-12-03 Result: owner ran 20 Perfect Transmutes on ilvl 82+ Spears, 5 prefixes / 15 suffixes; 50/50 rejected at about the 2% level (P=0.021), LR about 9.9 for the joint draw; GM-2 updated.
