---
id: 2
type: story
title: "The Item Text parser reads class, modifiers and stat ids"
parent: epic-sell-or-vendor
covers: [E02-REQ-12, E02-REQ-13]
okrs: [OKR-3]
invariants: [INV-4, INV-15]
context:
  - docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md
  - docs/initiative-augment-advisor/arch-spine-2026-12-06/captures/magic-body-armour.txt
  - docs/initiative-augment-advisor/arch-spine-2026-12-06/captures/magic-jewel.txt
  - docs/domain/game-mechanics.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/WEIGHTS-FILE-SCHEMA.md
  - packages/contracts/src/class-name.ts
  - packages/contracts/src/trade-catalogue.ts
  - packages/sync/src/pricing/search-body.ts
after: [1]
refined: true
hitl: false
risk: medium
---

# The Item Text parser reads class, modifiers and stat ids

## Description

The pure half of CAP-1 for the sell rule: one parser in `advisor/src/domain/` turns an Item Text into the fields AD-38 lists, resolves the `(categoryId, className)` the trade search uses, and maps each stat line to its `statId`. Advisor code only. It waits on story 2.1 for the package and for the owner's new captures.

## Requirements

- **E02-REQ-12 — Sections:** The parser shall split the text on `--------` lines and read the header, defence property and modifier sections, skipping `Requires:` and trailing sections (AD-38, GM-49).
- **E02-REQ-12 — Line endings:** The parser shall accept CRLF and LF (AD-38).
- **E02-REQ-12 — Fields:** WHEN the text parses, the parser shall return rarity, item level, identified or not, the Item Class line, defence properties and each explicit modifier (AD-38).
- **E02-REQ-12 — Modifier:** Each explicit modifier shall carry its slot, tier number and stat lines, each line with its rolled value or values and their ranges, decimals included (GM-41, GM-49).
- **E02-REQ-12 — Not modifiers:** The parser shall not count implicit, rune or enchant lines as modifiers (AD-38).
- **E02-REQ-12 — Base type:** The parser shall take the base type as the name line less the names from the item's own modifier headers, never stripping a word as an affix (GM-49).
- **E02-REQ-12 — Unidentified:** WHEN a magic item's text has no explicit-modifier header, the parser shall mark it unidentified (AD-38, A-7).
- **E02-REQ-12 — Typed failure:** IF the text is not an item text the parser knows, THEN the parser shall return a typed failure, never a partial item (INV-15, R-17).
- **E02-REQ-13 — Class:** The resolver shall resolve `(categoryId, className)` with the `className` grammar, the defence letters of GM-46 and the jewel base-type rule (AD-38).
- **E02-REQ-13 — Class ambiguity:** IF no class or more than one class matches, THEN the resolver shall return the *Item Text not parsed* failure (AD-38).
- **E02-REQ-13 — Stat id:** The resolver shall map each stat line to the `explicit` `statId` of `catalogue/stats.json` whose text equals the line with each value and range written as `#` (AD-38).
- **E02-REQ-13 — Shared text:** WHEN several `statId`s share one text, the resolver shall keep those a tracked entry of the item's class names, and IF more than one remains, THEN return a failure (AD-38).

## Invariants & Boundaries

- Binding invariants: `INV-4` (the item is read only from its text), `INV-15` (a text the parser does not know is never a guess).
- Must not change: `contracts` or `core`. `domain/` stays pure (AD-1, AD-32).
- Out of scope: the Matched Tier (story 3.2) and the corruption mark (OQ-40).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E02-REQ-12, E02-REQ-13 | `fixtures/magic-body-armour.txt` with a `stats.json` and tracked fixture | class, stat id and base type as the spine's AD-38 table states | Vitest |
| E02-REQ-12, E02-REQ-13 | `fixtures/magic-jewel.txt` | class `jewel` / `Sapphire`; the jewel's instruction section skipped | Vitest |
| E02-REQ-12 | each capture saved in story 2.1 (two modifiers, prefix, hybrid, two-number line, implicit or rune line) | the expected modifiers, slots and values; implicit and rune lines not counted | Vitest table |
| E02-REQ-12 | each capture with LF and with CRLF | the same result | Vitest |
| E02-REQ-12 | a magic text with no modifier header | unidentified | Vitest |
| E02-REQ-12 | an empty string, a rare item, a text with an unknown section | a typed failure | Vitest |
| E02-REQ-13 | a stat text that two `statId`s share, one tracked for the class | the tracked one; with both tracked, a failure | Vitest |

Verify: `pnpm --filter advisor test` passes over every committed capture, and the two spine captures resolve as the spine's AD-38 table states.

## References

- parent — docs/initiative-augment-advisor/tickets/epic-sell-or-vendor/epic-sell-or-vendor.md, Requirements
- architecture — docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md (AD-38)
- domain — docs/domain/game-mechanics.md (GM-41, GM-46, GM-49)
- fixture — docs/initiative-augment-advisor/arch-spine-2026-12-06/captures/

## Notes

- Decision: 2026-12-06, the two spine captures are copied into `packages/advisor/fixtures/` with the owner's new ones. The spine folder keeps its copies as the spine's evidence.
- Assumption: the `stats.json` and tracked fixtures are small literal extracts of the 2026-12-06 data, committed beside the captures, so no test reads `data/` (price checker AD-13).
- Assumption: the new captures fit GM-41 and GM-49. If one contradicts them, the builder adds the fact to `docs/domain/game-mechanics.md` with its source and date, and the parser follows it.
