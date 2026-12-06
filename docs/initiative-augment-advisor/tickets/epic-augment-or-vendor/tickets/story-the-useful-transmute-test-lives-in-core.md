---
id: 1
type: story
title: "The useful-transmute test lives in core"
parent: epic-augment-or-vendor
covers: [E03-REQ-01]
okrs: [OKR-3]
invariants: [INV-11, INV-13]
context:
  - docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md
  - docs/prds/prd-poe-crafting-base-price-checker-2026-09-12/prd.md
  - docs/domain/game-mechanics.md
  - packages/core/src/probability.ts
  - packages/core/src/probability/test-support.ts
  - packages/core/src/probability/wand-test-support.ts
after: ["2.3"]
refined: true
hitl: false
risk: medium
---

# The useful-transmute test lives in core

## Description

The `core` half of the augment rule (AD-39, Contract index): a pure test that says whether one given first modifier, already on the item, is a useful transmute (FR-26) under a recipe, at the item's own item level, over the Combinations that count with FR-38's cap. **Touches price checker code: `core`** (a new module beside `probability.ts`, exported from `index.ts`). It reuses `eligible`, `secondDraw` and `isContaining` and changes none of them.

## Requirements

- **E03-REQ-01 — Export:** `core` shall export a useful-transmute test that takes a class's pools, a Matched Tier and its slot, the item level, a recipe and the counting Combinations (AD-39).
- **E03-REQ-01 — Counting set:** The caller shall pass the Combinations that the story 2.3 predicate counts with the Crafting Item Level cap (INV-11, OQ-31).
- **E03-REQ-01 — Containment:** The test shall answer yes only when the Matched Tier is whole-tier contained in its slot's reference of a counting Combination (`isContaining`; price checker AD-11, AD-17).
- **E03-REQ-01 — Augment can complete:** The test shall also require one tier of the other slot that is eligible, survives the Matched Tier's exclusions, and is contained in that Combination's other reference (GM-3, GM-15, GM-16).
- **E03-REQ-01 — Item's own level:** The test shall scope eligibility to the item's own item level, not the Crafting Item Level (GM-11, OQ-31).
- **E03-REQ-01 — Floor on the augment only:** The test shall apply the recipe's Minimum Modifier Level to the augment's slot only, never to the Matched Tier (GM-5 to GM-8, AD-39).
- **E03-REQ-01 — Jewels:** WHEN the class is a jewel class, the test shall apply the recipe the way `core` already applies it to jewels (GM-9, `isJewelCategory`).
- **E03-REQ-01 — Not the split:** The test shall not use `combinationSplit`'s `useful` list, which floors both slots (AD-39).
- **E03-REQ-01 — No behaviour change:** The price checker's existing `probability/` and `rank/` suites shall pass unchanged.

## Invariants & Boundaries

- Binding invariants: `INV-11` (augment rule), `INV-13` (the same counting Combinations as the filter).
- Must not change: `eligible`, `secondDraw`, `isContaining`, `combinationSplit`, Craft Cost or any ranked figure.
- Accepted residual: A-4, tier containment against a rolled-value test on a two-number line (GM-19).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E03-REQ-01 | Wand pools (`wand-test-support.ts`), prefix T4 flat spell damage vs the hybrid with the same tier number (GM-42), one counting Combination on flat damage | yes for flat damage, no for the hybrid | Vitest, `core` |
| E03-REQ-01 | a Matched Tier below the perfect floor, the other slot reachable | yes (the floor skips the first modifier) | Vitest |
| E03-REQ-01 | the other slot's only containing tier below the recipe floor, with a higher tier in its modifier (GM-8) | the GM-8 rule decides; the test agrees with `eligible` | Vitest |
| E03-REQ-01 | the other slot's only containing tier above the item's level | no | Vitest |
| E03-REQ-01 | the other slot's containing tier excluded by the Matched Tier's family or `no_*` tag | no | Vitest |
| E03-REQ-01 | a Combination above the threshold and one below; a Combination floored above the Crafting Item Level | yes only through the counting one | Vitest |
| E03-REQ-01 | the jewel capture's Matched Tier (`MaximumLifeOnKillPercent` T1) with a literal jewel pool | the expected yes or no for its pool | Vitest |

Verify: `pnpm check` passes with the new `core` tests and no change to an existing test.

## References

- parent — docs/initiative-augment-advisor/tickets/epic-augment-or-vendor/epic-augment-or-vendor.md, Requirements
- architecture — docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md (AD-39, A-4)
- architecture — docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md (AD-11, AD-17)
- prd — docs/prds/prd-poe-crafting-base-price-checker-2026-09-12/prd.md (FR-26, FR-38)
- domain — docs/domain/game-mechanics.md (GM-3, GM-5 to GM-9, GM-11, GM-15, GM-16, GM-19, GM-42)
