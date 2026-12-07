---
id: 5
type: story
title: "Sell or vendor at the vendor, end to end"
parent: epic-sell-or-vendor
covers: [E02-REQ-18, E02-REQ-19, E02-REQ-20, E02-REQ-21, E02-REQ-22]
okrs: [OKR-1, OKR-2, OKR-3]
invariants: [INV-6, INV-7, INV-12, INV-14, INV-15]
context:
  - docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md
  - docs/initiative-augment-advisor/prd-2026-12-05/prd-augment-advisor.md
  - docs/domain/game-mechanics.md
after: [2, 3, 4]
refined: true
hitl: true
risk: high
---

# Sell or vendor at the vendor, end to end

## Description

The E02 journey (UJ-8 for two modifiers, UJ-9, UJ-10 in part): the Verdict assembly composes the parser (2.2), the `core` predicates (2.3) and the inputs (2.4) into sell, vendor or a No-Verdict, and the Badge paints its words. The owner builds the executable and sorts a real inventory. Advisor code only.

## Requirements

- **E02-REQ-18 — Sell:** WHEN the parsed item is magic with two modifiers and satisfies a tracked entry of its class that counts without the cap, the assembly shall give sell (INV-12, AD-39, OQ-32).
- **E02-REQ-18 — Vendor:** WHEN no such entry is satisfied, the assembly shall give vendor, including a pair whose only satisfied entries are not `priced` (OQ-33).
- **E02-REQ-18 — Same class:** The sell rule shall consider only entries whose `(categoryId, className)` equals the item's (AD-39).
- **E02-REQ-18 — No tracked class:** WHEN the item's class has no tracked Combination, the assembly shall give vendor (INV-15).
- **E02-REQ-18 — Index:** WHEN Local Data swaps or the Settings Line changes, `domain/` shall rebuild the per-class sell index, so a tap is a lookup (AD-39).
- **E02-REQ-19 — Cause order:** The assembly shall check AD-40's causes 1, 2, 3 and 5 in that order and stop at the first that holds.
- **E02-REQ-19 — Closed union:** Each cause shall be one member of the closed `NoVerdictCause` union in `advisor/src/domain/` (AD-40).
- **E02-REQ-19 — Recipe id:** IF the Settings Line's `recipe` is not in `recipes.json`, THEN the assembly shall give *Settings Line unreadable* (AD-40).
- **E02-REQ-19 — No crash:** IF any effect or step of a tap throws, THEN the shell shall show a No-Verdict and log it, never crash or drop the tap (spine *Consistency conventions*).
- **E02-REQ-19 — One modifier:** WHEN the parsed item has one modifier, the assembly shall give a No-Verdict with a provisional cause that story 3.2 removes from the union when it adds the augment rule.
- **E02-REQ-20 (OKR-3) — Outcome:** Each AD-42 record shall carry its Verdict or `NoVerdictCause`, the app version and the Local Data version.
- **E02-REQ-20 — Rotation, no telemetry:** The log shall rotate at a fixed size, and the Advisor shall send no telemetry (AD-42).
- **E02-REQ-20 — Item Text kept:** The record shall keep the Item Text only for the *Item Text not parsed* cause (AD-42, R-17).
- **E02-REQ-21 — Words:** The Badge shall take every string from one copy module, which holds the provisional words (OQ-35).
- **E02-REQ-21 — No trust marks:** The Badge shall carry no FR-10 to FR-12 mark (INV-14).
- **E02-REQ-21 (OKR-2) — Badge-shown time:** The renderer shall report Badge-shown after its first paint, and the shell shall record it (AD-42).
- **E02-REQ-22 — Build:** One `pnpm` script on the owner's PC shall fetch the Electron binary and native prebuilds and build a portable, unsigned Windows x64 executable (AD-43).
- **E02-REQ-22 — Not in CI:** The deploy workflow and the sync host shall never run that script (AD-43).

## Invariants & Boundaries

- Binding invariants: `INV-6`, `INV-7` (no network, 0.2 s), `INV-12` (sell rule), `INV-14` (no trust marks), `INV-15` (No-Verdict, never a guess).
- Must not change: the tap path's copy and hook code from story 2.1 (AD-41's review gate applies to any change there).
- Out of scope: the *other league* cause and OQ-45's guard (story 4.2), the stale mark (story 4.1).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E02-REQ-18 | two-modifier capture inside a counting entry's band; the same pair under the threshold | sell; vendor | Vitest over fixtures, `domain/` |
| E02-REQ-18 | a pair whose only satisfied entry is `not-yet-synced` | vendor (OQ-33) | Vitest |
| E02-REQ-18 | a pair on an entry whose floor is above the Settings Line's item level | sell (OQ-32) | Vitest |
| E02-REQ-18 | an item of a class with no tracked entry | vendor | Vitest |
| E02-REQ-19 | each cause 1, 2, 3 and 5 alone, then two at once | that cause; the earlier one in AD-40's order | Vitest table |
| E02-REQ-19 | a fake port that throws during a tap | a No-Verdict Badge and one log line | Vitest |
| E02-REQ-20 | each case above | one record with its outcome; Item Text only for *not parsed* | Vitest, fake store |
| E02-REQ-21 | every Verdict and cause | a string from the copy module; no trust mark | Vitest |
| E02-REQ-22 | the build script on the owner's PC | one portable executable that starts | owner |
| E02-REQ-18, OKR-2, OKR-3 | the live game: one inventory of two-modifier magic items | the owner sorts it by Badge alone; the log gives the p95 and the outcome counts | owner, in game; log read by a script |

Verify: the owner sorts one inventory of two-modifier magic items by Badge alone with the built executable and reads OKR-2's p95 and OKR-3's counts from the log.

## References

- parent — docs/initiative-augment-advisor/tickets/epic-sell-or-vendor/epic-sell-or-vendor.md, Requirements
- prd — docs/initiative-augment-advisor/prd-2026-12-05/prd-augment-advisor.md (INV-12, INV-14, INV-15, OQ-32, OQ-33, OQ-35, UJ-8 to UJ-10)
- architecture — docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md (AD-39, AD-40, AD-42, AD-43, Explicitly deferred)
- domain — docs/domain/game-mechanics.md (GM-41)

## Notes

- Decision: 2026-12-06, the owner closed OQ-35 with no UX pass first. The builder picks provisional words: the forge's AUGMENT, SELL, VENDOR, one short phrase per cause, the stale mark, and whether a tray icon exists. All of them live in the one copy module, so a later UX pass changes only that module.
- Decision: 2026-12-06, the packager is this story's choice (spine *Explicitly deferred*). The builder records it in the spine.
- Parked: OQ-37. When this story lands, the price checker PRD owner adds the Advisor PRD citation to §2.2, §6 and FR-26, and refreshes `PRODUCT.md`. That edit is not in this story.
- Story 2.3: the evaluator is areStatFiltersSatisfied (core). It is true for an empty filter list, which is what statFiltersOf gives a raw entry, so the sell rule must evaluate only crafted entries of the item's class (a raw entry is priced at rarity normal).
- Story 2.4 names AD-40 causes 3 and 5 from the Settings Line state only; the Verdict assembly must still give settings-line-unreadable for a parsed line whose recipe id is not in recipes.json (AD-40 cause 5), and own the whole cause order once the parser is wired (domain/context-cause.ts).
- From 2.2: export the parse and resolve failure-reason unions and map each to NoVerdictCause; pass resolveItem the tracked pairs plus the weights pairs as classes; read statId undefined as a shared text no tracked entry of the class names.
