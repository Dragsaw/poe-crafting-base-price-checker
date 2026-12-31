---
id: 2
type: story
title: "Infer four-modifier jackpots from triple prices"
parent: epic-pure-valuation-core
covers: [E04-REQ-05, E04-REQ-06, E04-REQ-07, E04-REQ-08]
okrs: [OKR-3]
invariants: [INV-2, INV-8, INV-9, INV-10, INV-11, INV-12, INV-19, INV-20]
context:
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/AGENT-WORKFLOW.md
  - docs/domain/game-mechanics.md
  - packages/core/src/index.ts
  - packages/core/src/price-trust.ts
  - packages/core/src/rank/budget.data.test.ts
  - vitest.config.ts
after: ["2.1", 1]
refined: true
hitl: false
risk: high
---

# Infer four-modifier jackpots from triple prices

## Description

No search prices a four-modifier jewel. Its four triples give a careful estimate instead.

This story adds `inferFourModJackpots` in `packages/core/src/rare-jewels/`. It pairs two prefixes with two suffixes on one jewel type and reads the prices of the four triples. It returns the Jackpot Score, the Coherence Ratio and the lift of each modifier.

A row needs four active triples on the list. A row with three prices is *scarce*, and needs proof that the fourth has no listing. The caller turns scarce rows on.

The PRD owns the formulas. `AD-49` owns the keys, the order and the rules without a Weights File.

## Requirements

- **E04-REQ-05 (OKR-3) — Sets:** `inferFourModJackpots` shall form each set of two prefixes and two suffixes whose four triples are active on the list.
- **E04-REQ-05 — Slots:** The function shall take the slot of a stat from the archetype pools of the tracked file.
- **E04-REQ-05 — Optional weights:** WHERE a Weights File is present, the function shall apply GM-15 and GM-16 to the four modifiers together.
- **E04-REQ-05 — Any archetype:** The function shall accept a set whose triples come from different archetypes.
- **E04-REQ-05 — Unlisted stat:** IF the Weights File does not list a stat of the set, THEN the function shall keep the set.
- **E04-REQ-05 — Filters after forming:** The function shall form the sets from all active triples and then filter the sets.
- **E04-REQ-05 — Tag source:** Each row shall hold the tags that its four triples share, with `archetypeTagSource` `intersection`.
- **E04-REQ-05 — No shared tag:** IF the four triples share no tag, THEN the row shall hold all their tags, with `archetypeTagSource` `union`.
- **E04-REQ-06 — Figures:** The function shall compute the Jackpot Score, the Coherence Ratio and the lift with the formulas of the PRD.
- **E04-REQ-06 — Three prices:** For a scarce row, the function shall take the geometric mean of three prices, with the exponent 1/3.
- **E04-REQ-06 — Lift of one:** The function shall return exactly 1 for a lift that differs from 1 only by rounding error.
- **E04-REQ-06 — Positive prices:** The function shall make no row from a set with a price of 0 Divine.
- **E04-REQ-06 — Threshold:** The function shall apply the Payout Threshold to the Jackpot Score.
- **E04-REQ-06 — Order:** The function shall order the rows as `AD-49` states.
- **E04-REQ-07 — Inferred mark:** Each row shall hold `inferred: true` and `coverage`, the count of its priced triples.
- **E04-REQ-07 — Scarce rows:** WHERE the caller asks for scarce rows, the function shall add sets with three prices and one proven empty search.
- **E04-REQ-07 — Proof of scarcity:** The function shall accept the fourth triple only with `no-listings` from a search in the active league.
- **E04-REQ-07 — No lift on a scarce row:** IF `coverage` is 3, THEN the row shall hold no lift for any modifier.
- **E04-REQ-07 — Constituents:** Each row shall hold its four triples with price state, price, trust result and the fields for a trade link.
- **E04-REQ-08 — Time budget:** The three derivations together shall stay inside the budget of `AD-49`.

## Invariants & Boundaries

- Binding invariants:
  - `INV-2` (Legal triples only)
  - `INV-8` (A missing price is never zero)
  - `INV-9` (Derived on read)
  - `INV-10` (Inferred is visible)
  - `INV-11` (No crafting value)
  - `INV-12` (Active league only)
  - `INV-19` (Pruned is out)
  - `INV-20` (Tracked constituents only)
- Touched files: `packages/core/src/rare-jewels/` (new modules, tests and `budget.data.test.ts`) and `packages/core/src/index.ts`.
- Must not change: the functions of story 4.1, `packages/core/src/rank/budget.data.test.ts`, `package.json`.
- Non-goal: a trade search for four modifiers, and an expected value.
- The function never reads `ModifierWeight.weight`.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E04-REQ-06 | Prices 4, 4, 4, 4 | Score 4.00, ratio 1.00, each lift 1.00 | Vitest, `core` |
| E04-REQ-06 | Prices 10, 1, 1, 1 | Score 1.33, ratio 0.10. Lift 0.10 for the modifier that the 10 Divine triple leaves out, 2.15 for the others | Vitest, `core` |
| E04-REQ-06 | Four equal prices of 2.95, and of 3.05 | Each lift is exactly 1 | Vitest, `core` |
| E04-REQ-06, E04-REQ-07 | A scarce row with 4, 4, 4, and one with 8, 1, 1 | Score 4.00, then 1.41. Ratio 1.00, then 0.125 | Vitest, `core` |
| E04-REQ-05 | One chosen modifier, and one chosen archetype | Each set that holds the modifier, with all four triples | Vitest, `core` |
| E04-REQ-05 | A legal set with one stat that a `partial` pool does not list | The row stays | Vitest, `core` |
| E04-REQ-07 | A set with one old price | The trust result of that triple in the row | Vitest, `core` |
| E04-REQ-05, INV-19, INV-20 | A fourth triple that is pruned, and one that was never on the list | No row, with scarce rows on and off | Vitest, `core` |
| E04-REQ-07, INV-10 | A fourth triple with `no-listings` in the active league | No row by default. With scarce rows on, one row with `coverage` 3 and no lift | Vitest, `core` |
| E04-REQ-07, INV-8, INV-12 | A fourth triple with `no-listings` from another league, one never searched, one `unresolvable` | No row in each case | Vitest, `core` |
| E04-REQ-06 | A set with one price of 0 Divine | No row | Vitest, `core` |
| E04-REQ-06, INV-12 | A set with one price from another league | No full row | Vitest, `core` |
| E04-REQ-05, INV-2 | Four modifiers that break GM-15 together, with a Weights File | No row | Vitest, `core` |
| E04-REQ-05 | The same legal input with and without a Weights File | Equal rows | Vitest, `core` |
| E04-REQ-05 | A set with one common archetype, and one with none | `intersection`, then `union`, with the matching tags | Vitest, `core` |
| E04-REQ-06, INV-9 | Shuffled input | An equal result | Vitest, `core` |
| INV-11 | Two Weights Files that differ only in `weight` | Equal results | Vitest, `core` |
| E04-REQ-06 | Scores just below and at the threshold | Out, then in | Vitest, `core` |
| E04-REQ-07 | Full rows and scarce rows together | Every scarce row follows the full rows | Vitest, `core` |
| E04-REQ-08 | Synthetic input with 3,600 active triples and at least 3,600 quadruples | All three derivations under 250 ms | `pnpm test:budget`, new `budget.data.test.ts` |
| E04-REQ-08 | The same input on the builder's machine | Under 100 ms, with the figure in the story record | By hand |

Verify: `pnpm exec vitest run --project core`, `pnpm test:budget`, then `pnpm check`.

## References

- parent — docs/initiative-rare-jewels/tickets/epic-pure-valuation-core/epic-pure-valuation-core.md, Requirements
- prd — docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md, Price and view rules, UJ-13, INV-20
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md, AD-49, A-5
- architecture — docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md, AD-4, AD-24
- domain — docs/domain/game-mechanics.md, GM-15, GM-16, GM-66
- workflow — docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/AGENT-WORKFLOW.md, the gate and RANK_BUDGET_TIMING

## Notes

- Decision: 2026-12-31, this story follows story 4.1. Both use the same input, filter and price lookup, and the time budget covers all three functions.
- Assumption: PA-3. A fourth triple that the list does not track gives no row. If the owner changes PA-3, the enumeration and INV-20 change.
- Assumption: PA-6. The filter meaning is a working default that the owner can change.
- Decision: 2026-12-31, the owner changed two rules after this story was built. Story 4.3 replaces the requirements *Tag source*, *No shared tag* and *Positive prices*, and their two verification rows. This story and its pull request stay as they are.
- The timed case reads `RANK_BUDGET_TIMING`, so it must live in a file with the name `budget.data.test.ts`.
- Risk check: high risk, because a wrong formula or a wrong scarce row misleads a purchase. The builder adds one independent code review.
- Names from story 2.1: `rareJewelStatSlots(archetypes)` in `@poe/contracts` gives the slot lookup. `rareJewelPairLegality` in `packages/core/src/rare-jewels/legality.ts` checks GM-15 and GM-16 for one pair. Keep a set when a pair is `legal` or `unknown`. `poolOf(weights, 'jewel', jewelType)` gives its pools.
- No browser check applies. No page imports the function before story 5.3.
- Names from story 4.1: activeTriples, trustOfTriple, searchFieldsOf, isOfChosenType, hasChosenArchetype and hasChosenModifiers in packages/core/src/rare-jewels/priced-triples.ts give the input, the price state and the filters. Its no-listings state already needs lastSearchLeague equal to the active league, so it is the proof of scarcity.
