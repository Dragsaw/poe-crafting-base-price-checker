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
  - docs/initiative-augment-advisor/arch-spine-2026-12-06/captures/magic-crossbow.txt
  - docs/initiative-augment-advisor/arch-spine-2026-12-06/captures/magic-body-armour-hybrid.txt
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

The pure half of CAP-1 for the sell rule: one parser in `advisor/src/domain/` turns an Item Text into the fields AD-38 lists, resolves the `(categoryId, className)` the trade search uses, and maps each stat line to its `statId`. Advisor code only. It waits on story 2.1 for the package. The four captures in the spine's `captures/` folder are its fixtures.

## Requirements

- **E02-REQ-12 — Sections:** The parser shall split the text on `--------` lines and read the header, defence property and modifier sections, skipping `Requires:`, non-defence property lines and trailing sections (AD-38, GM-49).
- **E02-REQ-12 — Property suffix:** The parser shall read a defence type from its property line's label, whatever bracketed word follows the value (AD-38, GM-52).
- **E02-REQ-12 — Line endings:** The parser shall accept CRLF and LF (AD-38).
- **E02-REQ-12 — Fields:** WHEN the text parses, the parser shall return rarity, item level, identified or not, the Item Class line, defence properties and each explicit modifier (AD-38).
- **E02-REQ-12 — Modifier:** Each explicit modifier shall carry its slot, tier number and stat lines, each line with its rolled value or values and their ranges, decimals included (GM-41, GM-49).
- **E02-REQ-12 — Two numbers:** WHEN a stat line has two values, the parser shall keep each value with its own range, in order (AD-38, GM-51).
- **E02-REQ-12 — No range:** WHEN a value shows no range, the parser shall give it the range of that one number (AD-38, GM-51).
- **E02-REQ-12 — Not modifiers:** The parser shall not count implicit, rune or enchant lines as modifiers, and shall skip the implicit section by its header, never by its text (AD-38, GM-50).
- **E02-REQ-12 — Base type:** The parser shall take the base type as the name line less the names from the item's own modifier headers, never stripping a word as an affix (GM-49).
- **E02-REQ-12 — Unidentified:** WHEN the text says the item is unidentified, the parser shall mark it unidentified. IF a magic item's text neither says so nor has an explicit-modifier header, THEN the parser shall return the typed failure (AD-38, GM-54, A-7).
- **E02-REQ-12 — Typed failure:** IF the text is not an item text the parser knows, THEN the parser shall return a typed failure, never a partial item (INV-15, R-17).
- **E02-REQ-13 — Class:** The resolver shall resolve `(categoryId, className)` with the `className` grammar, the defence letters of GM-46 and the jewel base-type rule (AD-38).
- **E02-REQ-13 — Class ambiguity:** IF no class or more than one class matches, THEN the resolver shall return the *Item Text not parsed* failure (AD-38).
- **E02-REQ-13 — Stat id:** The resolver shall map each stat line to the `explicit` `statId` of `catalogue/stats.json` whose text equals the line with each value and range written as `#` (AD-38).
- **E02-REQ-13 — Reduced:** WHEN no `explicit` entry has a `reduced` line's text, the resolver shall look up the text with `increased` in its place and negate the value and the range (AD-38, GM-53).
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
| E02-REQ-12, E02-REQ-13 | `fixtures/magic-crossbow.txt` | class `weapon.crossbow` / `Crossbows`, base `Twin Crossbow`; prefix 3 in 1–3 and 36 in 31–43; suffix 3 in 3–3; stat ids as the spine's AD-38 table states | Vitest |
| E02-REQ-12 | `fixtures/magic-crossbow.txt` | the implicit `Loads an additional bolt` is not a modifier, though its text equals an `explicit` catalogue text | Vitest |
| E02-REQ-12, E02-REQ-13 | `fixtures/magic-body-armour-hybrid.txt` | class `armour.chest` / `Body_Armours_str_dex` from the `(augmented)` lines, base `Trailblazer Armour`; one prefix with two stat lines; suffix `explicit.stat_3301100256` at -46 in -50 to -46 | Vitest |
| E02-REQ-13 | a `reduced` line whose own text is in the catalogue (`#% reduced Ignite Duration on you`) | its own `statId`, value positive | Vitest |
| E02-REQ-12 | each capture saved later (a rune or enchant line, an unidentified item) | the expected modifiers; rune and enchant lines not counted | Vitest table |
| E02-REQ-12 | each capture with LF and with CRLF | the same result | Vitest |
| E02-REQ-12 | a magic text that says it is unidentified, in the form the first such capture shows (A-7) | unidentified | Vitest |
| E02-REQ-12 | a magic text with no modifier header that does not say it is unidentified | a typed failure | Vitest |
| E02-REQ-12 | an empty string, a rare item, a text with an unknown section | a typed failure | Vitest |
| E02-REQ-13 | a stat text that two `statId`s share, one tracked for the class | the tracked one; with both tracked, a failure | Vitest |

Verify: `pnpm --filter advisor test` passes over every committed capture, and the four spine captures resolve as the spine's AD-38 table states.

## References

- parent — docs/initiative-augment-advisor/tickets/epic-sell-or-vendor/epic-sell-or-vendor.md, Requirements
- architecture — docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md (AD-38)
- domain — docs/domain/game-mechanics.md (GM-41, GM-46, GM-49 to GM-54)
- fixture — docs/initiative-augment-advisor/arch-spine-2026-12-06/captures/

## Notes

- Decision: 2026-12-06, the four spine captures are copied into `packages/advisor/fixtures/`, with any later owner captures. The spine folder keeps its copies as the spine's evidence.
- Decision: 2026-12-06, the owner says an unidentified item's text says so (GM-54). No capture shows the line yet, so A-7 stays open: the builder matches the first unidentified capture, or leaves that one row pending if none exists.
- Open: no capture shows a rune or enchant line. The rule that they are not modifiers stands; its test waits on a capture.
- Assumption: the `stats.json` and tracked fixtures are small literal extracts of the 2026-12-06 data, committed beside the captures, so no test reads `data/` (price checker AD-13).
- Assumption: the new captures fit GM-41 and GM-49. If one contradicts them, the builder adds the fact to `docs/domain/game-mechanics.md` with its source and date, and the parser follows it.
