---
type: epic
title: "Augment or vendor"
parent: initiative-augment-advisor
covers: [E03, CAP-1, CAP-3]
okrs: [OKR-1, OKR-3]
invariants: [INV-7, INV-11, INV-13, INV-15]
sources:
  - docs/initiative-augment-advisor/prd-2026-12-05/prd-augment-advisor.md
companions:
  - docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md
  - docs/initiative-augment-advisor/arch-spine-2026-12-06/captures/magic-body-armour.txt
  - docs/initiative-augment-advisor/arch-spine-2026-12-06/captures/magic-jewel.txt
  - docs/domain/game-mechanics.md
after: []
refined: true
risk: medium
---

# Augment or vendor

## Description

The first call at the vendor: augment or vendor for a one-modifier magic item (PRD E03). `core` gains the useful-transmute test of AD-39, and the Advisor adds the Matched Tier (AD-38), the one-modifier causes of AD-40 and the augment Verdict on E02's tap path. The item's own item level decides what the augment can roll; the Settings Line's Crafting Item Level decides which Combinations count (OQ-31). Corrupted items are out of scope (OQ-40).

## Outcome

For a sample of one-modifier items, the Badge matches FR-26's useful-transmute test under the Settings Line (OKR-1, OKR-3).

## OKRs

OKR-1 and OKR-3, as the initiative's table states.

## Invariants

- Binding: INV-11 (augment rule) with its sub-rules, through AD-38 and AD-39.
- Binding: INV-13 (same counting Combinations as the filter under the same settings), INV-15 (No-Verdict), INV-7 (0.2 s, through AD-39's memo).

## Requirements

- **E03-REQ-01 — Useful transmute in core:** `core` shall export the AD-39 useful-transmute test for one given first modifier at the item's own item level and the recipe's floor.
- **E03-REQ-02 — Matched Tier:** WHEN the parsed item has one modifier, `domain/` shall find its Matched Tier as AD-38 fixes (GM-42).
- **E03-REQ-03 — One-modifier causes:** IF the class is Unrankable, the Weights File is absent, or the tier match is not one, THEN `domain/` shall give that AD-40 cause, in AD-40's order.
- **E03-REQ-04 — Augment rule:** WHEN the Matched Tier is one, `domain/` shall give augment for a useful transmute, else vendor (INV-11).
- **E03-REQ-05 — Memo:** `domain/` shall answer the test from a memo keyed by class, item level and Matched Tier, rebuilt at swap and settings change (AD-39, INV-7).
- **E03-REQ-06 — Tier-cause text:** WHEN a tap ends in a tier cause, the AD-42 record shall keep its Item Text (R-17).
- **E03-REQ-07 — Sample check:** WHEN the owner taps a sample of one-modifier items, each Badge shall match the useful-transmute test that the owner checks by hand.

## Story Coverage Matrix

| Story | Slice | Requirements covered | Binding invariants | OKRs |
| --- | --- | --- | --- | --- |
| 3.1 | The useful-transmute test in `core` | E03-REQ-01 | INV-11, INV-13 | OKR-3 |
| 3.2 | Augment or vendor end to end | E03-REQ-02 to E03-REQ-07 | INV-7, INV-11, INV-15 | OKR-1, OKR-3 |

## Done when

- For a sample of at least ten one-modifier magic items in the live game, every Badge matches the owner's hand check of FR-26's test under the Settings Line.
- The AD-42 log of that session keeps OKR-2's p95 at or under 0.2 s with the augment path in use.
- `pnpm check` passes with the price checker's ranking tests unchanged.

## Boundaries

- Non-goal: an odds figure on the Badge; only yes or no (PRD E03 notes).
- Non-goal: corrupted magic items (OQ-40), rare items.
- Touch point: the counts predicate and the parser; owner: epic-sell-or-vendor (stories 2.2, 2.3).

## References

- prd — docs/initiative-augment-advisor/prd-2026-12-05/prd-augment-advisor.md, Epic map E03, INV-11, OQ-31, OQ-42
- architecture — docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md, AD-38, AD-39, AD-40, A-4
- prd — docs/prds/prd-poe-crafting-base-price-checker-2026-09-12/prd.md, FR-4, FR-26, FR-38
- domain — docs/domain/game-mechanics.md, GM-3, GM-5 to GM-9, GM-11, GM-15, GM-16, GM-19, GM-42

## Notes

- Decision: 2026-12-06, story 3.1 waits only on story 2.3 and may run beside stories 2.4, 2.5 and E04.
