---
id: 2
type: story
title: "Augment or vendor at the vendor, end to end"
parent: epic-augment-or-vendor
covers: [E03-REQ-02, E03-REQ-03, E03-REQ-04, E03-REQ-05, E03-REQ-06, E03-REQ-07]
okrs: [OKR-1, OKR-3]
invariants: [INV-7, INV-11, INV-15]
context:
  - docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md
  - docs/initiative-augment-advisor/arch-spine-2026-12-06/captures/magic-body-armour.txt
  - docs/initiative-augment-advisor/arch-spine-2026-12-06/captures/magic-jewel.txt
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/WEIGHTS-FILE-SCHEMA.md
  - docs/domain/game-mechanics.md
after: [1, "2.5"]
refined: true
hitl: true
risk: medium
---

# Augment or vendor at the vendor, end to end

## Description

The E03 journey (UJ-8 for one modifier): the parser finds the Matched Tier, the one-modifier causes join AD-40's order, and the Verdict assembly calls story 3.1's test through a memo. Advisor code only. The owner checks a sample of one-modifier items in the game.

## Requirements

- **E03-REQ-02 — Matched Tier:** WHEN the parsed item has one modifier, `domain/` shall find the one tier of the class pool in that slot whose `tierLabel`, stat ids and ranges equal the modifier's (AD-38, GM-42).
- **E03-REQ-02 — Exact ranges:** The match shall compare each line's range with the tier's `ranges` exactly, decimals included (AD-38, GM-49).
- **E03-REQ-03 — Unrankable:** IF the item's class is Unrankable (FR-4), THEN the assembly shall give *Unrankable class* (OQ-42).
- **E03-REQ-03 — No Weights File:** IF Local Data holds no Weights File, THEN the assembly shall give *no Weights File* for a one-modifier item (AD-36, AD-40).
- **E03-REQ-03 — Tier match:** IF no tier or several tiers match, THEN the assembly shall give *modifier matches no tier* or *several tiers* (INV-15).
- **E03-REQ-03 — Order:** The assembly shall check these causes as AD-40's step 6, after steps 1 to 5, and shall remove story 2.5's provisional one-modifier cause from the union.
- **E03-REQ-04 — Augment rule:** WHEN the Matched Tier is one, the assembly shall give augment for a useful transmute and vendor otherwise (INV-11).
- **E03-REQ-04 — No tracked class:** WHEN the class has no tracked Combination, the assembly shall give vendor (INV-15).
- **E03-REQ-05 — Memo:** WHEN Local Data swaps or the Settings Line changes, `domain/` shall rebuild the augment index and reset the memo keyed by class, item level and Matched Tier (AD-39).
- **E03-REQ-05 (OKR-2) — Budget:** A tap that fills the memo shall still show its Badge within INV-7.
- **E03-REQ-06 — Tier-cause text:** WHEN a tap ends in a tier cause, the AD-42 record shall keep its Item Text (R-17).
- **E03-REQ-07 — Sample:** WHEN the owner taps at least ten one-modifier magic items in the game, each Badge shall match the owner's hand check of FR-26's test.

## Invariants & Boundaries

- Binding invariants: `INV-7` (0.2 s), `INV-11` (augment rule), `INV-15` (No-Verdict).
- Must not change: the sell path of story 2.5; the tap path of story 2.1.
- Out of scope: corrupted magic items (OQ-40); the *other league* guard on a transmute (story 4.2).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E03-REQ-02 | body armour capture, suffix T5 `14.6(13.1-18)` | the one `LifeRegeneration` tier of the spine's AD-38 table | Vitest over fixtures |
| E03-REQ-02 | jewel capture, suffix T1 `1(1-2)%` | the one `MaximumLifeOnKillPercent` tier | Vitest |
| E03-REQ-03 | a literal pool with two tiers of one label and range in one slot | *several tiers* | Vitest |
| E03-REQ-03 | a range that matches no tier; a Weights File absent; an Unrankable class | each cause | Vitest |
| E03-REQ-03 | an Unrankable class and an absent Settings Line together | *no Settings Line* (step 5 before step 6) | Vitest |
| E03-REQ-04 | a capture with a counting Combination it supports; then the threshold raised above it | augment; vendor | Vitest |
| E03-REQ-05 | 1,000 taps over one class, item level and tier | one memo fill | Vitest |
| E03-REQ-06 | a tier-cause tap | its record keeps the Item Text | Vitest |
| E03-REQ-07, OKR-2 | ten or more one-modifier magic items in the live game | each Badge matches the owner's check; the log's p95 at or under 0.2 s | owner, in game; log read by a script |

Verify: the owner taps ten or more one-modifier magic items with the built executable; each Badge matches the owner's check and the log's p95 stays inside INV-7.

## References

- parent — docs/initiative-augment-advisor/tickets/epic-augment-or-vendor/epic-augment-or-vendor.md, Requirements
- architecture — docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md (AD-38, AD-39, AD-40, AD-42)
- prd — docs/prds/prd-poe-crafting-base-price-checker-2026-09-12/prd.md (FR-4, FR-26)
- domain — docs/domain/game-mechanics.md (GM-42, GM-49)
- fixture — docs/initiative-augment-advisor/arch-spine-2026-12-06/captures/

## Notes

- Assumption: the owner's hand check reads the item's class row in the web view under the same settings and judges whether the modifier can complete a Combination listed there. A disagreement is logged with the item's text, and the builder settles it against story 3.1's tests before acceptance.
- isUsefulTransmute (story 3.1) takes only this class's counting Combinations (counts with the Crafting Item Level cap) and a Matched Tier that is a tier of pools[slot]; jewels take the recipe floor as rank does, pending the owner's GM-9 decision in deferred-work.md.
