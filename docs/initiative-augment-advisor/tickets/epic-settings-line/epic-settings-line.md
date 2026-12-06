---
type: epic
title: "Settings Line in the Pick-up Filter"
parent: initiative-augment-advisor
covers: [E01, CAP-4]
okrs: [OKR-3]
invariants: [INV-5, INV-13]
sources:
  - docs/initiative-augment-advisor/prd-2026-12-05/prd-augment-advisor.md
companions:
  - docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md
  - docs/prds/prd-poe-crafting-base-price-checker-2026-09-12/prd.md
after: []
refined: true
risk: low
---

# Settings Line in the Pick-up Filter

## Description

The price checker's web view writes the settings on screen into the Pick-up Filter it generates, as the file's first line, through one codec in `contracts` that the Advisor later parses (PRD E01; AD-37; price checker AD-31 and FR-35 at spine revision 59 and PRD revision 48). This is the initiative's only change to the price checker, and every line of it is price checker code.

## Outcome

A Pick-up Filter the player saves carries the Payout Threshold, Craft Recipe and Crafting Item Level it was made with, and the game still loads it (OKR-3, through E02's reader).

## OKRs

OKR-3 (Verdict coverage), as the initiative's table states. This epic moves it only through E02: without the line, every tap is the No-Verdict *no Settings Line* (AD-40).

## Invariants

- Binding: INV-13 (settings from the Settings Line only), as the read side of this epic's line.
- Binding: price checker AD-31 (the filter holds only the Settings Line, `Show` blocks and the closing `Import`) and FR-35 (no price other than the Payout Threshold in the Settings Line).

## Requirements

- **E01-REQ-01 — One codec:** `contracts` shall export one Settings Line codec that formats settings into the AD-37 version 1 line and parses a line back.
- **E01-REQ-02 — Typed parse failure:** IF a line has no AD-37 prefix, an unknown version, or a missing or malformed required key, THEN the parser shall return a typed failure.
- **E01-REQ-03 — Unknown key ignored:** WHEN a version 1 line carries an unknown key, the parser shall ignore that key (AD-37).
- **E01-REQ-04 — First line:** WHEN the player generates the Pick-up Filter, the web view shall write the Settings Line from the on-screen settings as the first line (AD-31).
- **E01-REQ-05 — Allowed lines:** The serialiser test shall admit the Settings Line once, as the first line, and no other comment line (AD-31).
- **E01-REQ-06 — Game loads it:** WHEN the player loads the saved filter in the game, the game shall load it with its blocks unchanged (GM-43).

## Story Coverage Matrix

| Story | Slice | Requirements covered | Binding invariants | OKRs |
| --- | --- | --- | --- | --- |
| 1.1 | The saved Pick-up Filter opens with its Settings Line | E01-REQ-01 to E01-REQ-06 | INV-13; AD-31, FR-35 | OKR-3 |

## Done when

- A Pick-up Filter generated in the deployed web view opens with a Settings Line that the codec parses back to the on-screen threshold, recipe and item level.
- The game loads that filter, and it shows the same items as the filter without the line (GM-43).
- `pnpm check` passes with the amended allowed-line test.

## Boundaries

- Non-goal: any change to which bases the filter names or how (FR-36, AD-31's blocks).
- Non-goal: a Settings Line anywhere but the first line, or a second comment line.
- Touch point: the Advisor's parse of the line; owner: epic-sell-or-vendor (story 2.4).

## References

- prd — docs/initiative-augment-advisor/prd-2026-12-05/prd-augment-advisor.md, Epic map E01, Cross-initiative dependency
- architecture — docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md, AD-37, Contract index
- architecture — docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md, AD-31
- prd — docs/prds/prd-poe-crafting-base-price-checker-2026-09-12/prd.md, FR-35
- domain — docs/domain/game-mechanics.md, GM-43

## Notes

- Decision: 2026-12-06, one story. The codec and the serialiser are one verifiable outcome (a saved file that parses back), and the codec has no other consumer until story 2.4.
