---
title: 'Keep the old prices until the first price of the new league'
type: bugfix
ticket: ''
created: '2026-12-31'
status: in-progress
baseline_revision: '8f65127453118f98b6c3fda2cf3b80e031cc0ffa'
route: oneshot
route_source: pinned
risk: medium
review: ''
review_source: ''
lenses_ran: []
review_loop_iteration: 0
followup_review_recommended: false
context:
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md
warnings: []
deferred: []
---

<intent-contract>

## Intent

**Traces:** FR-9, FR-23, FR-31, AD-9, AD-19, AD-20

**Problem:** After a league change, a search in the new league removes the old prices that Crafting Bases still shows. It writes `no-listings` after an empty search, and `no-exchange-rate` while there is no rate of the new league. The page then loses prices and changes its order under an unchanged label.

**Approach:** While no entry that is not `pruned` has a price of the active league, the crafting-bases profile keeps a price of another league through both answers. An optional entry field records the empty search, and `core` reads the entry as `no-listings` once the page shows the new league. From the first price of the new league on, and for rare jewels at all times, nothing changes.

</intent-contract>

## Implementation Notes

The change is small and sits behind one decision per chunk, so the route is oneshot.

## Plan Change Log

## Review Triage Log

## Verification

**Commands:**
- `pnpm check` -- expected: exit 0
- a byte comparison of a simulated sync day, master against this branch, with the present `data/` -- expected: equal files and requests for both profiles

**Agent browser checks:**
- The present data -- expected: the page text of both modes equals that of master.
- A league change with no price of the new league, after empty searches -- expected: the frozen label, the same rows, order and prices.
- The same files with one price of the new league -- expected: no label, one priced row, and `no listings` on an entry with an empty search in the new league.
