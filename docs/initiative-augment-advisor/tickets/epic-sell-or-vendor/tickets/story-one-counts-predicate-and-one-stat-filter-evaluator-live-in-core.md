---
id: 3
type: story
title: "One counts predicate and one stat-filter evaluator live in core"
parent: epic-sell-or-vendor
covers: [E02-REQ-14, E02-REQ-15]
okrs: [OKR-3]
invariants: [INV-12, INV-13]
context:
  - docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md
  - docs/prds/prd-poe-crafting-base-price-checker-2026-09-12/prd.md
  - docs/domain/game-mechanics.md
  - packages/core/src/rank.ts
  - packages/core/src/pick-up/pick-up.ts
  - packages/core/src/index.ts
  - packages/sync/src/pricing/search-body.ts
after: []
refined: true
hitl: false
risk: medium
---

# One counts predicate and one stat-filter evaluator live in core

## Description

The `core` half of the sell rule (AD-39, Contract index): one exported predicate for "a Combination counts", and the stat-filter derivation moved down from `sync` with an evaluator that applies those filters to an item's rolled values. **Touches price checker code: `core`, `sync`** (`rank.ts`, `pick-up/`, `pricing/search-body.ts`). It is a refactor for the price checker: every ranking, filter and search body stays the same.

## Requirements

- **E02-REQ-14 — One predicate:** `core` shall export one predicate that decides whether a tracked Combination counts, as AD-39 defines it (FR-1, FR-15, FR-31).
- **E02-REQ-14 — Cap option:** The predicate shall take an option that adds FR-38's Crafting Item Level cap, and shall omit the cap when the option is absent (AD-39, OQ-32).
- **E02-REQ-14 — Reason:** WHEN an entry does not count, the predicate shall name why: pruned, no price in the league, a price from another league only, under the threshold, or over the cap.
- **E02-REQ-14 — Adopted:** `rank` shall decide which Combinations count only through this predicate, so INV-13 holds by construction (AD-39).
- **E02-REQ-14 — No behaviour change:** The price checker's existing `rank`, `pickUpPurposes` and NFR-6 budget tests shall pass unchanged.
- **E02-REQ-15 — Derivation in core:** `core` shall export the stat-filter derivation that `sync`'s `statFiltersOf` holds today, and `sync` shall build its search body from it (AD-39).
- **E02-REQ-15 — Same body:** The search bodies that `sync` builds for the committed tracked list shall stay byte-identical (price checker AD-16).
- **E02-REQ-15 — Evaluator:** `core` shall export an evaluator that reports whether an item's rolled values satisfy a tracked entry's stat filters (AD-39).
- **E02-REQ-15 — Trade reading:** The evaluator shall read a two-number line as its average (GM-31), sum one stat id across the item's modifiers (GM-33), and treat both band edges as inclusive.
- **E02-REQ-15 — Unbanded line:** WHEN a filter carries no band, the evaluator shall require only that the item carries the stat id.

## Invariants & Boundaries

- Binding invariants: `INV-12` (the sell rule reads the item as the trade site reads it), `INV-13` (one "counts" definition for the Advisor and the filter).
- Must not change: any ranked order, Pick-up Filter text or search body. The price checker's AD-4 (ranking at read time) and AD-16 (the search body) stay as they are.
- Out of scope: category condition filters (spine *Explicitly deferred*); the useful-transmute test (story 3.1).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E02-REQ-14 | literal entries: pruned; `priced` under, at and over the threshold; `not-yet-synced`; another league's price | counts only for not pruned, `priced` in the league, at or over the threshold; each other case names its reason | Vitest, `core` |
| E02-REQ-14 | an entry whose floor is above the Crafting Item Level, with and without the cap option | counts without the cap, not with it | Vitest, `core` |
| E02-REQ-14 | the existing `rank/`, `pick-up/` and budget suites | unchanged and green | `pnpm check` |
| E02-REQ-15 | every entry of the committed `data/tracked.json` | the same search body before and after the move | Vitest snapshot, `sync` |
| E02-REQ-15 | a two-number line at the band's average edge; a summed stat id split over two modifiers; a value one step outside | satisfied, satisfied, not satisfied | Vitest, `core` |

Verify: `pnpm check` passes with no change to any existing price checker test expectation, and the new `core` tests cover both functions.

## References

- parent — docs/initiative-augment-advisor/tickets/epic-sell-or-vendor/epic-sell-or-vendor.md, Requirements
- architecture — docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md (AD-39, Contract index)
- architecture — docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md (AD-1, AD-4, AD-16, AD-17)
- prd — docs/prds/prd-poe-crafting-base-price-checker-2026-09-12/prd.md (FR-1, FR-15, FR-31, FR-38)
- domain — docs/domain/game-mechanics.md (GM-31, GM-33)

## Notes

- Decision: 2026-12-06, the reason exists for story 4.2's OQ-45 guard (AD-40), so story 4.2 needs no `core` change.
- Assumption: `pickUpPurposes` receives the threshold only through the ranking (`pick-up.ts`, FR-35), so it adopts the predicate through `rank`. The builder confirms this and does not add a second threshold check to `pickUpPurposes`.
- Decision: 2026-12-06, this story has no `after` and is sequenced against the price checker's own work on `rank.ts`, `pick-up.ts` and `search-body.ts`. `deferred-work.md` holds no entry on those files today.
