---
title: 'Codebase research: sensitivity of crafted EV to the transmute draw rule'
type: codebase
ask: |-
  Core assumes the transmute picks one modifier from all eligible prefixes and suffixes together,
  weighted by spawn weight (AD-17). No source confirms it. A competing player belief is that the
  game first picks prefix or suffix 50/50, then a weighted modifier within that slot. Keep the
  augment rule (it fills the open slot). Compute the odds and the EV per attempt of every crafted
  row under both rules at Crafting Item Level 82 and 79, with the stop-early cost. Report the
  sign changes, the biggest movers and why, the effect on the Wands and Bows lines of the
  recheck, and any observable signal that could tell the two rules apart.
follow_up_of: 'docs/reviews/investigations/recheck-odds-2026-11-30/recheck-odds-2026-11-30.md'
repository: '.'
commit: '4cbfa0200736aa1dec10f4b25545b6ebd5cf82d2'
branch: 'Dragsaw/odds-sensitivity-50-50'
status: complete
validation: 'normal'
claims: {verified: 6, unverified: 1}
created: '2026-11-30'
updated: '2026-12-03'
---

# Codebase research: sensitivity of crafted EV to the transmute draw rule

## Verdict

**The rankings change little under the 50/50 rule. The EV moves mostly through the stop-early
cost, not through the odds.**

- Of 160 crafted rows (40 classes × 2 recipes × 2 levels), **4 change sign**. All 4 are perfect
  rows at level 79 that go from slightly positive to negative: Spears (+0.011 → −0.045),
  Talismans (+0.022 → −0.032), Quarterstaves (+0.028 → −0.021) and Wands (+0.007 → −0.007).
  No row goes from negative to positive. No row at level 82 changes sign, and no greater row
  changes sign at either level.
- The largest move is −0.056 div per attempt (Spears, perfect, 79). On perfect rows ΔEV is
  between −0.056 and +0.015. On greater rows |ΔEV| is at most 0.0021 (Staves, 82, from its
  gross payout): the greater augmentation costs 0.0015 div, so the cost barely moves.
- **The odds of a line change only when the line has an exclusion between its two affixes.**
  Without an exclusion both rules give `w_P·w_S / (T_P·T_S)`. All 60 Bows lines at perfect 82
  are unchanged (1 in 72 and 1 in 288 stay). The 136 Wands lines move by −5% to +4%: the
  recheck's lines read 2,609 → **2,712**, 5,219 → **5,424**, 2,433 → **2,401** and
  5,526 → **5,237**.
- **The stop-early cost moves more.** Under the 50/50 rule half of all transmutes land in the
  prefix pool, against `T_P/(T_P+T_S)` today. At perfect 82 that share is 18% for Spears and
  Quarterstaves, 26% for Bows and 29% for Wands. Where most chase tiers are prefixes, the share
  of useful first draws rises, the augment is bought more often, and the cost per attempt rises.

No source read in this run states which rule the game uses (§4). One in-game test can tell them
apart for about 0.73 div of Perfect Orbs of Transmutation (§4).

## Questions

1. What does each crafted row's EV become under the 50/50 rule, and how many rows change sign?
   (what touches X)
2. Which rows move most, and why? (how does X work)
3. What happens to the Wands and Bows lines of the recheck? (how does X work)
4. Is there an observable signal that tells the two rules apart? (how)

The run was one agent. No separate verifier ran. A `verified` claim in `claims.md` was checked
by the harness gates or by arithmetic of this agent.

## 1. Method

The harness (`imports/harness.md`) is an untracked Vitest file that was deleted after the run.
It does not change core. It runs `rank` on the committed `data/` at 4cbfa02 as the web app does:
the dataset prices, the dataset's currency rates (perfect 0.0182 + 0.228 div, greater 0.0025 +
0.0015 div, asOf 2026-11-30T07:00Z), threshold 0.25. For each crafted row it takes the row's
summands from `rank` and recomputes each summand under both rules. It does not reimplement the
price, trust or threshold logic.

For one Combination, let `A_P` be the sum over the contained prefix tiers of
`w_a · W(C_S \ excl(a)) / W(E_S \ excl(a))`, and `A_S` the same with the slots swapped (the
recheck's §1 terms). The two rules give:

- joint draw (AD-17, today): `p = (A_P + A_S) / (T_P + T_S)`
- slot-first 50/50: `p = ½·A_P/T_P + ½·A_S/T_S`

The augment rule is the same in both. The useful first draws are the union over the row's
summands, as core counts them. With `U_P`, `U_S` the weights of the useful prefix and suffix
tiers, the useful share is `(U_P+U_S)/(T_P+T_S)` under the joint draw and
`½·U_P/T_P + ½·U_S/T_S` under the 50/50 rule. The cost per attempt goes through
`expectedCraftCost` in both cases (stop-early, PR #233).

Gates: in the joint-draw column, every summand's `p` and every row's gross payout, Craft Cost and
EV equal core's output to 10-12 decimals. The anchors match the recheck: Wands 2,609, 5,219,
2,433 and 5,526, Bows 72 and 288.

The EVs here use the dataset of 2026-11-30T10:59Z and the stop-early cost. They differ from the
earlier EV report, which charged the whole recipe on every attempt.

## 2. Per-row EV and the sign changes

The full tables, one per recipe and level, are in `imports/ev-by-row-2026-11-30.md`.

| Recipe, level | Rows | Negative, joint | Negative, 50/50 | + → − | − → + |
| --- | ---: | ---: | ---: | ---: | ---: |
| perfect, 82 | 40 | 22 | 22 | 0 | 0 |
| greater, 82 | 40 | 7 | 7 | 0 | 0 |
| perfect, 79 | 40 | 27 | 31 | 4 | 0 |
| greater, 79 | 40 | 19 | 19 | 0 | 0 |

The rows that change sign at perfect 79, and the largest movers at perfect 82:

| Row | T_P | T_S | Prefix share, joint | U_P / T_P | U_S / T_S | Useful share, joint → 50/50 | Δgross | Δcost | EV, joint → 50/50 |
| --- | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: | --- |
| Spears, 79 | 1,750 | 10,100 | 15% | 76% | 6% | 0.162 → 0.408 | 0 | +0.056 | +0.0113 → −0.0447 |
| Talismans, 79 | 1,775 | 10,100 | 15% | 73% | 6% | 0.160 → 0.396 | 0 | +0.054 | +0.0222 → −0.0316 |
| Quarterstaves, 79 | 1,750 | 10,100 | 15% | 77% | 16% | 0.249 → 0.465 | 0 | +0.049 | +0.0284 → −0.0209 |
| Wands, 79 | 3,300 | 9,050 | 27% | 70% | 34% | 0.433 → 0.517 | +0.005 | +0.019 | +0.0070 → −0.0070 |
| Spears, 82 | 2,155 | 9,950 | 18% | 76% | 5% | 0.173 → 0.403 | 0 | +0.053 | +0.2474 → +0.1948 |
| Quarterstaves, 82 | 2,155 | 9,950 | 18% | 78% | 15% | 0.258 → 0.462 | 0 | +0.046 | +0.2404 → +0.1941 |
| Bows, 82 | 2,255 | 6,377 | 26% | 87% | 14% | 0.328 → 0.502 | 0 | +0.040 | +0.7488 → +0.7091 |
| Wands, 82 | 3,500 | 8,550 | 29% | 71% | 30% | 0.419 → 0.506 | −0.009 | +0.020 | +0.4805 → +0.4513 |
| Rings, 82 | 8,400 | 17,951 | 32% | 27% | 64% | 0.522 → 0.456 | 0 | −0.015 | −0.0867 → −0.0716 |

Δgross and Δcost are in divine per attempt; a positive Δcost lowers the EV.

**Why these rows move.** The augment costs about 12.5 times the perfect transmute
(0.228 against 0.0182), so the useful share drives the perfect cost. On the martial weapons
(Spears, Quarterstaves, Talismans, Bows, Crossbows) the eligible prefix pool is small at the
perfect floor: 15-26% of the joint draw. Most of it is useful, because the chase tiers are
prefixes (physical and elemental damage): `U_P/T_P` is 49-87%. The 50/50 rule raises the prefix
draws from 15-26% to 50%, so the useful share rises by 0.10-0.25, and the augment is bought on
that many more attempts. That is +0.02 to +0.056 div per attempt.

The rows that gain are the ones whose useful mass sits in a large suffix pool and whose prefix
pool is mostly not useful: Rings (`U_S/T_S` 64% against `U_P/T_P` 27%), and most Boots and Body
Armours rows.
The 50/50 rule moves draws away from their large useful suffix pool, so the useful share falls
and the cost falls by up to 0.015. None of these rows crosses zero.

Gross payout changes only on rows with exclusions between the slots: Wands and Staves (the
damage-type tags of AD-17's blocking-tag rule). The largest change is −0.012 (Staves, perfect,
82). Every other row's gross payout is the same under both rules.

## 3. The Wands and Bows lines of the recheck

Perfect, Crafting Item Level 82. The pool totals are the recheck's: Wands `T_P` 3,500 and `T_S`
8,550, Bows `T_P` 2,255 and `T_S` 6,377.

| Line | Joint (core) | 50/50 | Change |
| --- | ---: | ---: | ---: |
| Wands T2 Spell Dmg + T1 Phys Spells | 1 in 2,609 | 1 in 2,712 | +4% |
| Wands T1 Spell Dmg + T1 Phys Spells | 1 in 5,219 | 1 in 5,424 | +4% |
| Wands T2 Spell Phys Dmg + T1 Phys Spells | 1 in 2,433 | 1 in 2,401 | −1% |
| Wands T2 % Chaos + T1 Spells (+4 all) | 1 in 5,526 | 1 in 5,237 | −5% |
| Bows T1 Elemental Dmg with Attacks + T1 Attack Speed | 1 in 72 | 1 in 72 | 0 |
| Bows T1 Elemental Dmg with Attacks + +4 Projectile Skills | 1 in 288 | 1 in 288 | 0 |

Across all 136 Wands lines the odds change by −5% to +4%; 36 of them do not change. All 60 Bows
lines are unchanged.

**Why.** If the first affix excludes nothing, the two draw orders give the same term up to the
order weight, and the weights sum to the same total in both rules:
`w_P/(T_P+T_S) · w_S/T_S + w_S/(T_P+T_S) · w_P/T_P = w_P·w_S/(T_P·T_S)`, and
`½·w_P/T_P · w_S/T_S + ½·w_S/T_S · w_P/T_P` is the same. Without an exclusion, the prefix-first
order carries `T_P/(T_P+T_S)` of a line's probability under the joint draw (29% on Wands) and
50% under the 50/50 rule. An exclusion boosts the order whose augment pool it shrinks:

- **T2 Spell Dmg + T1 Phys Spells.** The physical suffix removes 600 from the prefix pool, so
  the suffix-first order is boosted (the augment hits 100 of 2,900, not 3,500). The 50/50 rule
  gives that order less weight, so the line reads longer (+4%).
- **T2 % Chaos + T1 Spells.** The chaos prefix removes 1,900 from the suffix pool, so the
  prefix-first order is boosted (50 of 6,650, not 8,550). The 50/50 rule gives that order more
  weight, so the line reads shorter (−5%).
- **T2 Spell Phys Dmg + T1 Phys Spells.** Both pools shrink (suffix 8,550 → 6,650, prefix
  3,500 → 2,900). The prefix-first boost is slightly larger, so the line reads 1% shorter.

## 4. Signals that can tell the two rules apart

**No source read in this run states the rule.** `docs/domain/game-mechanics.md` lists it as GM-2,
an unconfirmed assumption.

- poe2db's orb pages say only "Upgrades a Normal item to a Magic item with 1 modifier"
  (https://poe2db.tw/us/Orb_of_Transmutation) and "Augments a Magic item with a new random
  modifier … Magic items can have up to two random modifiers"
  (https://poe2db.tw/us/Orb_of_Augmentation), accessed 2026-11-30.
- The poe2wiki and poewiki *Modifier* pages and poewiki's *Exalted Orb* page returned an Anubis
  bot wall (https://www.poe2wiki.net/wiki/Modifier, https://www.poewiki.net/wiki/Modifier,
  https://www.poewiki.net/wiki/Exalted_Orb, accessed 2026-11-30). They were not read.
- PoE1 forum, "How exactly are item modifiers rolled on items?" (2021): a player says "No one
  outside GGG knows for sure"
  (https://www.pathofexile.com/forum/view-thread/3172894, accessed 2026-11-30).
- Craft of Exile's front page does not describe how it picks prefix or suffix
  (https://www.craftofexile.com/, accessed 2026-11-30). Its FAQ was not read.

**A weak signal of the player belief, not of the mechanism.** In a PoE2 feedback thread a player
writes "Normal transmutation orb (no min modifier lvl): 75 / 44755 * 100 = 0.17% chance" and
"Perfect transumation orb (lvl 70 min modifier lvl): 75 / 2255 * 100 = 3.33% chance"
(https://www.pathofexile.com/forum/view-thread/3839410/page/2, accessed 2026-11-30). 44,755 and
2,255 are exactly the **prefix** totals of Bows and of Crossbows in `data/weights.json` at level
82 (all tiers, and the perfect floor); the quote as read does not name the class. That player
divides by the prefix pool alone. For a weight-75 Bows prefix at perfect 82, the joint draw gives
75/8,632 = 0.87% and the 50/50 rule ½ × 75/2,255 = 1.66%. The quote shows how players compute
the odds; it does not show what the game does. The same page has a player's "You have 50% chance
with transmute" for a prefix, also with no source.

**A lead the owner can check.** Craft of Exile has a PoE2 emulator. Its front page does not say
how it picks the slot. If its calculator gives a single weight-75 Bows prefix at perfect 82 about
0.87%, it uses the joint draw; about 1.66%, the 50/50 rule. Its rule is the tool author's choice,
not a game source.

**An in-game test that separates them.** Under the joint draw the share of single-modifier
transmutes that give a prefix is `T_P/(T_P+T_S)`; under the 50/50 rule it is 50%. The test needs
the most skewed pool that a cheap orb reaches. The regular transmutation has no floor, and its
pools are close to even (Spears 40%, Wands 36%, Bows 46% at level 82), so it separates the rules
poorly. The perfect transmutation on Spears is the most skewed. Its `T_S` depends on the floor
reading, which the owner has confirmed as core's (GM-8 in `docs/domain/game-mechanics.md`): the
top tier of a below-floor modifier still rolls. Spears' joint prefix share at perfect 82 is then
17.8%. Under the 50/50 rule it is 50%.

- Use 40 Perfect Orbs of Transmutation on 40 normal Spears of item level 82 or more (no Spears
  tier is above level 82). Cost: 40 × 0.0182 = about 0.73 div, plus the bases.
- Count the results that are prefixes ("Advanced Mods" view). The joint draw expects about 7;
  the 50/50 rule expects 20.
- Read 13 or more prefixes as the 50/50 rule, and 12 or fewer as the joint draw. The chance of a
  wrong call is 1.8% if the joint draw is true and 0.8% if the 50/50 rule is true (binomial).

A larger run also holds if GM-8 were wrong. If such modifiers were dropped, the joint share would be
30.3%; if all their tiers rolled, 8.0%. With 80 transmutes (about 1.5 div) and a cut at 32
prefixes, the chance of a wrong call stays at or below 4.1% in every reading. Recording each
result's modifier also checks GM-8: a below-floor suffix such as Life gained per Enemy Hit, or
Light Radius and Accuracy, should appear, and only at its top tier.

A prefix share far from every predicted figure would mean that the Spears pool in
`data/weights.json` is wrong. Wands are a weaker test (29% against 50%).

## What this does not change

- No code, no ledger entry, no PRD or spine edit. AD-17 stays the rule of record. If the owner
  runs the test and the 50/50 rule wins, GM-2 changes, and so do AD-17, `combinationSplit` and
  `usefulShareOf`.
- The augment rule (GM-3) and the stop after the transmute (GM-4) are owner-confirmed and are the
  same in both rules.

## Prior documents

- `docs/reviews/investigations/recheck-odds-2026-11-30/recheck-odds-2026-11-30.md`: the inputs
  and the joint-draw odds that this run starts from. Its §4 lists the transmute rule as without
  a source.
- `docs/reviews/investigations/crafted-ev-2026-11-30/crafted-ev-2026-11-30.md`: the EV run
  before the stop-early cost.

## Result

The owner ran the test on 2026-12-03 with 20 Perfect Orbs of Transmutation on normal Spears of
item level 82 or more, half the 40 that §4 proposes: **5 prefixes and 15 suffixes** (25%).

- The joint draw expects 17.8% prefixes, about 3.6 of 20. Under it, 5 or more prefixes has
  probability 0.28, so the result is consistent with it.
- The 50/50 rule expects 10 of 20. Under it, 5 or fewer prefixes has probability 0.021
  (binomial), so the test rejects that rule at about the 2% level.
- The likelihood ratio of the joint draw against the 50/50 rule is about 9.9 to 1.
- The rejection does not depend on the floor reading, because the 50/50 prediction does not use
  the pool totals. The two other floor readings (30.3% and 8.0%) are also consistent with 5 of
  20; the test does not check GM-8.

This is evidence for the joint draw, not a proof. GM-2 in `docs/domain/game-mechanics.md` now
records it. AD-17 stays as it is.
