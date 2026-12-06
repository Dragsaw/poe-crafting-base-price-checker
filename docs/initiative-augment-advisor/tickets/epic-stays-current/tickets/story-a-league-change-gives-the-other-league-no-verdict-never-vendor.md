---
id: 2
type: story
title: "A league change gives the other-league No-Verdict, never vendor"
parent: epic-stays-current
covers: [E04-REQ-05, E04-REQ-06]
okrs: [OKR-3]
invariants: [INV-15]
context:
  - docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md
  - docs/prds/prd-poe-crafting-base-price-checker-2026-09-12/prd.md
  - docs/domain/game-mechanics.md
after: ["2.5", "3.2"]
refined: true
hitl: false
risk: medium
---

# A league change gives the other-league No-Verdict, never vendor

## Description

AD-40's step 4 and the owner's OQ-45 decision in the Verdict assembly: after a league start the price checker re-syncs over days (price checker AD-7), and in that time a vendor would throw away every pair. Advisor `domain/` code only; it reads the reason that story 2.3's predicate gives for an entry that does not count, and changes no `core` code.

## Requirements

- **E04-REQ-05 — Reference league:** The assembly shall take the reference league from `config.json` only (AD-40, price checker AD-19).
- **E04-REQ-05 — Other league:** IF Local Data holds no `priced` observation in the reference league, THEN the assembly shall give *other league*, after causes 1 to 3 and before cause 5 (AD-40).
- **E04-REQ-06 — Sell guard:** IF a pair has no counting entry but would satisfy an entry excluded only because its price is from another league, THEN the assembly shall give *other league* (OQ-45).
- **E04-REQ-06 — Augment guard:** IF a transmute is not useful but would be with the entries excluded only by another league's price, THEN the assembly shall give *other league* (OQ-45).
- **E04-REQ-06 — Not a block:** WHEN an entry has no price for another reason, `not-yet-synced` from no observation or `unresolvable`, the assembly shall still give vendor (OQ-33, AD-40).
- **E04-REQ-06 — Support wins:** WHEN a counting entry supports sell or augment, the assembly shall give that Verdict whatever other entries hold (AD-40).

## Invariants & Boundaries

- Binding invariants: `INV-15` (No-Verdict, never a guess).
- Must not change: the cause order for causes 1 to 3 and 5 to 6, or the Verdicts when every price is in the reference league.
- Out of scope: detecting the game's own league (A-6).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E04-REQ-05 | Local Data whose observations are all from the last league | *other league* for any parsed magic item | Vitest over fixtures |
| E04-REQ-05 | the same, with no Settings Line | *other league* (step 4 before step 5) | Vitest |
| E04-REQ-06 | mixed Local Data: the pair's only satisfied entry priced last league | *other league* | Vitest |
| E04-REQ-06 | the same pair's only entry `not-yet-synced` with no observation | vendor | Vitest |
| E04-REQ-06 | a transmute useful only through a last-league entry | *other league* | Vitest |
| E04-REQ-06 | a pair satisfying one counting entry and one last-league entry | sell | Vitest |

Verify: `pnpm --filter advisor test` passes over a last-league and a mixed Local Data fixture, with the cases above.

## References

- parent — docs/initiative-augment-advisor/tickets/epic-stays-current/epic-stays-current.md, Requirements
- architecture — docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md (AD-40, A-6)
- architecture — docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md (AD-7, AD-19)
- prd — docs/prds/prd-poe-crafting-base-price-checker-2026-09-12/prd.md (FR-31)
- domain — docs/domain/game-mechanics.md (GM-38)
