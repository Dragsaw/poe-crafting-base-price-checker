---
title: 'Codebase research: crafted EV below zero'
type: codebase
ask: |-
  Why is the EV of crafted rows so low? Some Combinations in a row price at 200-500 div, yet the
  row's EV is below 0. Is it perception, an error in the calculation, or missing numbers?
repository: '.'
commit: '3497d8f'
branch: 'Dragsaw/investigate-crafted-ev'
status: complete
validation: 'normal'
claims: {verified: 4}
created: '2026-11-30'
updated: '2026-11-30'
---

# Codebase research: crafted EV below zero

## Verdict

**The EV is real.** Core computes the formula of FR-1 and AD-17 correctly. An independent
recomputation from the raw data files gives the same probability for every summand of three
example rows, and the same EV to four decimal places. A 200-500 div Combination needs two
top-tier modifiers in one transmute-and-augment act. That act lands about 1 time in 2,000 to
1 time in 5,500. At those odds, 200 div adds only 0.04-0.14 div to each attempt. The perfect
recipe costs 0.2462 div for each attempt, and the perfect augmentation alone is 0.228 div of
that. The EV is a figure for one attempt, in divine. A row at -0.11 div loses about one tenth
of a divine for each attempt.

The view on first visit is the perfect recipe at Crafting Item Level 82
(`packages/web/src/recipe/recipe-storage.ts:8 (FIRST_VISIT_RECIPE_WORD) @ 3497d8f`,
`packages/web/src/shared/product.ts:15 (FIRST_VISIT_CRAFTING_ITEM_LEVEL) @ 3497d8f`). In the
committed data, four rows have a Combination priced at 100 div or more and a negative EV, and all
four are perfect rows: Talismans (225 div, −0.1103) and Body_Armours_int (101.5 div, −0.0220)
at level 82, and Sceptres (275 div, −0.0372) and Wands (200 div, −0.1222) at level 79. No
greater row matches the complaint.

The sign of the three example rows comes from the F1 charge. Under the model's own odds and
prices, each row is positive when the player buys the augment only after a useful transmute.

The figure is real under the model. It is not the best figure that a player can get. Two model
gaps undervalue crafts, and one recipe input looked wrong until the owner confirmed it (F3):

| # | Finding | Kind | Effect on EV |
|---|---|---|---|
| F1 | The whole recipe is charged on every attempt. A player who stops after a bad transmute does not pay for the augment. | Model gap | +0.19 to +0.22 div for each attempt on the three example rows. All three become positive. 8 of 26 negative perfect rows at level 82 and 14 of 34 at level 79 become positive. |
| F2 | An outcome with one chase modifier and an untracked other affix has no value. | Model gap (Risk R-2, FR-34) | Not priced. The break-even near-miss price is 0.36-1.43 div. |
| F3 | The greater recipe floor is `modifierLevelMin: 44`. A secondary source gives 55. | Input, owner-confirmed 2026-11-30 (44 is correct) | Greater rows only: EV rises 2-5x. Negative greater rows go from 10 to 2 at level 82. The perfect rows do not change. |
| F4 | Several chase prices rest on 1-4 listings. | Input quality | Uncertain in both directions. Nothing is dropped. |
| F5 | The dataset's perfect rates (07:00Z) lag `currencies.json` (11:00Z). | Input staleness | About +0.027 div. The example rows stay negative. |

Ruled out: a unit mistake, a threshold cut, a trust or age drop, a wrong pool total, double
counting, and a wrong item level. See *Checks that found nothing*.

The firewall of `bmad-deep-recon` codebase mode was not in force. One agent did the research,
and that agent knew the ask. The ask also requires a verdict, so this document gives one. The
codebase mode gives none.

## Questions

1. How is the EV of a crafted row computed, from which inputs? (how does X work)
2. Do the figures that core outputs for real rows agree with a recomputation from the raw inputs? (how does X work)
3. Which inputs or model assumptions move the EV, and by how much? (what touches X)

## 1. How a crafted EV is computed

- The rule is `EV = Σ P(combo) × price(combo) − Craft Cost`. The sum covers the priced
  Combinations whose price is at or above the Payout Threshold. Craft Cost is subtracted once
  for each Item Class.
  - `docs/prds/prd-poe-crafting-base-price-checker-2026-09-12/prd.md:132 (EV) @ 3497d8f`
  - AD-17: `docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md:1075 (EV) @ 3497d8f`
- Craft Cost is "paid on every attempt including failures".
  - `docs/prds/prd-poe-crafting-base-price-checker-2026-09-12/prd.md:101 (Craft Cost) @ 3497d8f`
  - `docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md:1082 (attempt) @ 3497d8f`
- In code, `contribution = p × priceDivine`. An unpriced entry and an entry below the threshold
  are not summands. `grossPayout` is the sum of the contributions, and
  `ev = grossPayout − cost.divine`.
  - `packages/core/src/rank-crafted-row.ts:104 (scanSummands) @ 3497d8f`
  - `packages/core/src/rank-crafted-row.ts:98 (scanSummands) @ 3497d8f`
  - `packages/core/src/rank-crafted-row.ts:106 (scanSummands) @ 3497d8f`
  - `packages/core/src/rank-crafted-row.ts:135 (craftedRow) @ 3497d8f`
  - `packages/core/src/rank-crafted-row.ts:146 (craftedRow) @ 3497d8f`
- Craft Cost is `Σ quantity × rate` over the recipe's currencies, from `dataset.currencyRates`.
  `data/recipes.json` has one of each orb per recipe. Greater has `modifierLevelMin` 44, and
  perfect has 70.
  - `packages/core/src/craft-cost.ts:29 (craftCost) @ 3497d8f`
  - `data/recipes.json:10 (modifierLevelMin) @ 3497d8f`
  - `data/recipes.json:18 (modifierLevelMin) @ 3497d8f`
- `P(combo)` is one transmute and one augment. The transmute draws from the prefix and suffix
  pools combined, by weight. The augment draws from the other slot, minus the excluded
  entries. The eligible set is the tiers at or below `L`, minus the tiers below the recipe
  floor. A modifier whose tiers in scope are all below the floor keeps its highest tier in
  scope, even though that tier is below the floor.
  - AD-17: `docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md:1212 (transmute) @ 3497d8f`
  - `packages/core/src/probability.ts:357 (combinationProbability) @ 3497d8f`
  - `packages/core/src/probability.ts:386 (combinationProbability) @ 3497d8f`
  - `packages/core/src/probability.ts:219 (eligible) @ 3497d8f`
  - `packages/core/src/probability.ts:229 (eligible) @ 3497d8f`
- Prices are the cheapest instant-buyout **magic** listings that match both affixes, at any
  item level (AD-16).
  - `packages/sync/src/pricing/search-body.ts:184 (rarity) @ 3497d8f`
- The default Payout Threshold is 0.25 div.
  - `packages/web/src/shared/product.ts:12 (DEFAULT_THRESHOLD) @ 3497d8f`

## 2. Recomputation of three real rows

Method: a throwaway Python script outside the repository reimplements scope, floor, own
interval (AD-11), containment, exclusion and the two draw orders. It reads only
`data/weights.json`, `data/recipes.json` and `data/dataset.json`. A second script runs core's
`rank` on the same data. The data is parsed with the contracts schemas and goes through
`crossFileChecks` as the web app does (`packages/web/src/App.tsx:89 (crossFileChecks) @ 3497d8f`, `packages/web/src/App.tsx:158 (rank) @ 3497d8f`). That gives 0 cross-file failures,
0 unrankable classes and 80 crafted rows. Threshold 0.25, `now` 2026-11-30T12:00Z.

Rates in `data/dataset.json` (asOf 2026-11-30T07:00Z): perfect transmutation 0.0182, perfect
augmentation 0.228 (`data/dataset.json:74964 (perfect-orb-of-augmentation) @ 3497d8f`). The perfect Craft Cost is therefore
1 × 0.0182 + 1 × 0.228 = **0.2462 div**.

### Talismans, perfect, Crafting Item Level 82 (225 div Combination, EV −0.1103)

Eligible totals: T_P = 2,190, T_S = 9,950. With weights w_P and w_S for the contained tiers
and no exclusion between the slots:

`p = w_P·w_S·(1/T_S + 1/T_P) / (T_P + T_S)`

| Combination | w_P | w_S | p (1 in) | price (listings) | p × price |
|---|---|---|---|---|---|
| phys 60-74.5 + gem level 5 | 100 | 100 | 4.589e-4 (2,179) | 140 (1) | 0.0642 |
| phys% 155-169 + gem level 5 | 50 | 100 | 2.295e-4 (4,358) | 225 (3) | 0.0516 |
| phys% 155-169 + 4.41-5 | 50 | 125 | 2.868e-4 (3,486) | 20 (1) | 0.0057 |
| 12 other summands | | | | ≤ 9 | 0.0143 |

Gross 0.1359 − 0.2462 = **−0.1103**. Core gives gross 0.1359 and EV −0.1103. The relative
difference in p is 0 over all 15 summands.

Check of the second row: 50 × 100 × (1/9,950 + 1/2,190) / 12,140 = 5,000 × 0.0005571 / 12,140
= 2.295e-4. 225 div × 2.295e-4 = 0.052 div for each attempt.

### Sceptres, perfect, Crafting Item Level 79 (275 div Combination, EV −0.0372)

T_P = 2,100, T_S = 9,650.

| Combination | w_P | w_S | p (1 in) | price (listings) | p × price |
|---|---|---|---|---|---|
| hybrid spirit 35-38 / mana 42-45 + gem level 4 | 100 | 100 | 4.935e-4 (2,026) | 275 (4) | 0.1357 |
| spirit 56-60 + gem level 4 | 100 | 100 | 4.935e-4 (2,026) | 95 (3) | 0.0469 |
| all damage 90-104 + gem level 4 | 100 | 100 | 4.935e-4 (2,026) | 24 (10) | 0.0118 |
| 9 other summands | | | | | 0.0146 |

Gross 0.2090 − 0.2462 = **−0.0372**. Core gives the same figures, and the relative difference in
p is 0 over 12 summands. At level 82 this class has a positive EV of +0.0563. Tier-1 spirit
(61-65, weight 50, item level 82) adds a 200 div summand there.

### Wands, perfect, Crafting Item Level 79 (200 div Combination, EV −0.1222)

T_P = 3,300, T_S = 9,050.

| Combination | w_P | w_S | p (1 in) | price (listings) | p × price |
|---|---|---|---|---|---|
| stat_736967255 90-104 + gem level 4 | 100 | 50 | 1.845e-4 (5,420) | 200 (1) | 0.0369 |
| stat_2231156303 90-104 + gem level 4 | 100 | 50 | 1.801e-4 (5,552) | 52.5 (3) | 0.0095 |
| stat_3291658075 90-104 + gem level 4 | 100 | 50 | 1.801e-4 (5,552) | 50 (5) | 0.0090 |
| 35 other summands | | | | | 0.0686 |

Gross 0.1240 − 0.2462 = **−0.1222**. Core gives the same figures, and the relative difference in
p is 0 over 38 summands.

**Answer to question 2:** core and the hand recomputation agree on every summand. No
calculation error was found.

## 3. What moves the EV

### F1 — Model gap: the whole recipe is charged on every attempt

`docs/prds/prd-poe-crafting-base-price-checker-2026-09-12/prd.md:101 (attempt) @ 3497d8f` and AD-17 (`docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md:1082 (attempt) @ 3497d8f`) charge the transmute and the augment on
every attempt. A player sees the transmute result before buying the augment. The best stopping
rule augments only when the first draw `m` makes the augment worth its price. For each first
draw:

`V(m) = Σ price × P(second draw lands the partner | m)`

`EV_opt = Σ_m P(m) · max(0, V(m) − augment) − transmute`

With the same summands and prices:

| Row | EV (model) | P(augment) | EV_opt |
|---|---|---|---|
| Talismans perfect L82 | −0.1103 | 3.9% | **+0.1067** |
| Sceptres perfect L79 | −0.0372 | 5.5% | **+0.1766** |
| Wands perfect L79 | −0.1222 | 8.5% | **+0.0635** |

Over all costed rows: at level 82, 11 of 36 negative rows become positive (8 of 26 perfect). At
level 79, 17 of 56 become positive (14 of 34 perfect). The effect is large under perfect,
because the augment is 93% of the recipe's cost (0.228 of 0.2462). Under greater the effect is
small. The rule "charge the whole recipe" is a PRD business rule (FR-1, FR-26) and AD-17. A
change needs an owner decision, not a code fix.

**Owner decision, 2026-11-30 (#227):** Craft Cost models stopping early. The augment is bought
when the transmute can still complete a Combination the EV counts, not by the value rule above.
Recorded in PRD revision 44 (FR-26) and AD-17; the three rows land at +0.0848, +0.1743, +0.0070.

### F2 — Model gap: outcomes with one chase modifier have no value

A crafted entry must name both affixes (`docs/prds/prd-poe-crafting-base-price-checker-2026-09-12/prd.md:83 (crafted) @ 3497d8f`, FR-34). An attempt that lands one chase
modifier beside an untracked affix counts as 0. Risk R-2 records this gap (`docs/prds/prd-poe-crafting-base-price-checker-2026-09-12/prd.md:725 (R-2) @ 3497d8f`).
For each example row: P(at least one modifier of a Combination priced ≥ 30 div), less
P(the Combination itself), and the sale price that such a near-miss outcome would need to bring
the row to EV 0:

| Row | P(near miss) | break-even price |
|---|---|---|
| Sceptres perfect L79 | 10.4% | 0.36 div |
| Talismans perfect L82 | 7.7% | 1.43 div |
| Wands perfect L79 | 12.5% | 0.98 div |

These figures show a gap. They do not prove a value: the dataset has no price for a magic item
with one chase modifier. Partial evidence: on Sceptres at level 82, tier-1 spirit with tier-1
attack speed or cast speed prices at only 1.5 div. A failed attempt also has resale value as
a crafting base (regal and exalt). The model does not count that value. The model also leaves
out the price of the base that each attempt uses up, and that omission makes the EV
**higher**. The Pick-up Filter compares raw value with EV for that reason (FR-36).

**Owner decision, 2026-11-30 (#228):** such an outcome stays valued at 0 for now, the
conservative choice. Recorded against R-2 in PRD revision 43. No behaviour change.

### F3 — Input, unverified: the greater recipe floor

`data/recipes.json:10 (modifierLevelMin) @ 3497d8f` sets greater `modifierLevelMin: 44`. The commit that added it (`e7a10ec "feat(rank): crafted EV, Craft Cost and the Craft Recipe control (story 3.4)"`) also added
"dummy orb rates". No document gives a source for 44. The poe2wiki page for Greater Orb of
Augmentation, from a web search summary, gives "minimum modifier level of 55". A guide gives
55 for greater transmutation and 70 for perfect. The wiki itself could not be read: a
bot wall blocked it, and the browser fallback was denied. The weights file is game patch
0.5.5.4.2. Sources, accessed 2026-11-30 through web search summaries only:
<https://www.poe2wiki.net/wiki/Greater_Orb_of_Augmentation>,
<https://mobalytics.gg/poe-2/guides/0-3-crafting-changes>, and the forum report
<https://de.pathofexile.com/forum/view-thread/3863869> on a highest tier below the minimum.

With greater = 55 (core rerun, level 82): Wands greater 0.0688 → 0.1690, Sceptres 0.0149 →
0.0437, Talismans 0.0052 → 0.0268. Negative greater rows go from 10 to 2. At level 79,
negative rows go from 56 to 49. This changes only greater rows, so it does not explain the
complaint. The perfect value of 70 agrees with both sources.

**Owner decision, 2026-11-30 (#229):** 44 is correct. The owner is the source for the greater
`modifierLevelMin` and confirmed it; the 55 from the search summaries does not apply. Recorded
in the architecture `.memlog.md`. A later review does not flag 44 as unsourced.

### F4 — Thin chase prices

The 140 div (Talismans) and 200 div (Wands) prices rest on 1 listing. The 225 div (Talismans)
price rests on 3, and the 275 div (Sceptres) price on 4. `pricedTrust` marks a price on fewer
than 3 listings as `rough`
(`packages/core/src/price-trust.ts:9 (THIN_BELOW_LISTINGS) @ 3497d8f`). A rough price still
counts in full. Its effect on EV can go either way, but it is not the cause
of a negative EV.

### F5 — Rate lag

The dataset rates are from 07:00Z. `data/currencies.json:10 (perfect-orb-of-augmentation) @ 3497d8f` has perfect augmentation at 0.194
div at 11:00Z, and perfect transmutation at 0.0248 (dataset: 0.0182). With those rates the
perfect cost is 0.2188 div, so the example rows move by +0.0274: Sceptres L79 goes to −0.0098,
and all three stay negative. With the transmute rate held, the break-even augment price is
0.1177 (Talismans), 0.1908 (Sceptres) and 0.1058 (Wands) div.

## Checks that found nothing

- **Units:** every price, rate and cost is in divine (AD-20). A rate is divine for each orb:
  divine is 1 and exalted is 0.0026. Craft Cost is for each attempt, not for each orb.
- **Threshold:** at threshold 0 the gross of the three example rows rises by 0.0005-0.0038
  div. The largest rise over all rows is 0.024 div (Gloves_str perfect, level 82). At threshold
  0, 3 negative rows become positive at level 82 and none at level 79. The threshold is not the
  cause.
- **Trust and age:** neither drops a priced summand. `resolvedPrice` changes only a league
  mismatch (`packages/core/src/price-trust.ts:26 (resolvedPrice) @ 3497d8f`), and `craftedTrust` (`packages/core/src/price-trust.ts:105 (craftedTrust) @ 3497d8f`) sets only a verdict.
- **Pool totals, weight-0 tiers, double counting:** the recomputed totals match core. Weight-0
  tiers add 0 to a total and are never contained. This proves the implementation, not the
  inputs: the hand script reads the same `weights.json` and applies the same AD-17 floor rule.
- **Kept tiers below the floor:** under perfect (floor 70), the top tiers kept below the floor
  are 50% of T_S for Talismans L82, 60% of T_S for Sceptres L79, and 52% of T_P and 36% of
  T_S for Wands L79. If the game removed those tiers, T_S would be about halved, and the
  perfect probabilities would be roughly 1.5-2x higher. Forum reports agree with keeping them
  (see F3 sources), but no primary source confirms it. This is the largest input sensitivity of
  the perfect rows.
- **Item level and floor:** a tier above `L` and a tier below the floor are excluded as
  AD-17 states. For example, under perfect, Wands tier-2 25-27 cold damage (item level 60) is
  not reached when tier 1 is in scope. Such entries show as `unreached`, which is correct.
- **Missing prices:** at level 82, 174 Combinations across all rows are `no-listings`, and 0
  are never synced. Of the example rows, only Talismans L82 has an unpriced Combination that
  counts: phys% 155-169 + 26-28 (item level 77), p = 2.295e-4, no listings for 68 hours. That
  one Combination would need a price of 481 div to close the row's deficit. Sceptres L79 and
  Wands L79 have no unpriced Combination that counts. Missing prices do not explain the
  three rows. An earlier harness run showed 67 never-synced hybrids, because it skipped
  the schema parse that sorts hybrid lines. That result was an artefact and was discarded.

## Open questions

- What does a magic item with one chase modifier sell for, for example tier-1 spirit with a
  junk suffix on a Sceptre? The tool has no price for it today (R-2). The owner keeps it at 0
  for now (F2).

The greater minimum modifier level question is closed: the owner confirmed 44 (F3).

## Prior documents

- `docs/research/technical-poe2-no-tag-mod-blocking-2026-10-23/` (exclusion rule; not needed here).
