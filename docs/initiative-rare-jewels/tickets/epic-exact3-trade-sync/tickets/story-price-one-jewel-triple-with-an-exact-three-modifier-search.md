---
id: 1
type: story
title: "Price one jewel triple with an exact three-modifier search"
parent: epic-exact3-trade-sync
covers: [E03-REQ-01, E03-REQ-02, E03-REQ-03]
okrs: [OKR-2]
invariants: [INV-1, INV-3, INV-5, INV-6, INV-8]
context:
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md
  - docs/domain/game-mechanics.md
  - packages/sync/src/pricing/price-entry.ts
  - packages/sync/src/pricing/price-entry-leg.ts
  - packages/sync/src/pricing/search-body.ts
  - packages/sync/src/pricing/normalise.ts
  - packages/sync/src/pricing/price-entry.test-support.ts
  - fixtures/trade-rare-jewel-exact3-search.json
  - fixtures/trade-rare-jewel-exact3-fetch.json
after: ["2.1", "1.3"]
refined: true
hitl: false
risk: medium
---

# Price one jewel triple with an exact three-modifier search

## Description

A triple needs the price of jewels that hold exactly its three modifiers. A jewel with a fourth modifier has another price and must stay out.

This story builds the search body of `AD-48` and a pricing step for one triple. The step uses the existing pricing code: one search, at most one fetch, and the mean of the two cheapest listings in Divine. An entry without a price has the same four states as a crafting base.

The step is complete and tested here. Story 3.2 connects it to the sync commands.

## Requirements

- **E03-REQ-01 — Body shape:** `buildRareJewelSearchBody` shall return the body of `AD-48` with the same key order.
- **E03-REQ-01 — Exact count:** The body shall hold the exact-count filter of `AD-48` with a minimum and a maximum of 3.
- **E03-REQ-01 — No value bound:** The body shall hold the three stat ids with an empty value.
- **E03-REQ-02 — Every currency:** The body shall hold no price filter and no currency filter (GM-65).
- **E03-REQ-02 — Price rule:** The pricing step shall sort the listings in Divine and follow the price rule of `AD-48`.
- **E03-REQ-02 — Request count:** The pricing step shall send one search and at most one fetch for each entry.
- **E03-REQ-03 (OKR-2) — Four states:** The pricing step shall record each outcome as one state of price checker AD-9, under the rare-jewel key.
- **E03-REQ-03 — No roll values:** The pricing step shall not store the roll values of a listing (OQ-52).
- **E03-REQ-03 — One implementation:** The crafting-base step and the rare-jewel step shall share `price-entry.ts`, with a body builder and a key function as parameters.

## Invariants & Boundaries

- Binding invariants:
  - `INV-1` (Three jewel types only)
  - `INV-3` (One price per triple)
  - `INV-5` (Exactly three modifiers)
  - `INV-6` (Every currency, shown in Divine)
  - `INV-8` (A missing price is never zero)
- Touched files:
  - `packages/sync/src/rare-jewels/`: the search body, the pricing step and their tests
  - `packages/sync/src/pricing/price-entry.ts`: the body builder and the key function become parameters, with crafting-base defaults
  - `packages/sync/src/index.ts`: exports
- Must not change: any existing test in `packages/sync/src/pricing/`, `search-body.ts`, `search-body.frozen.snapshot.json`, the two fixture files.
- Non-goal: `dry-run.ts`, the sync commands and the profile descriptor. Story 3.2 owns them.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E03-REQ-01, INV-1, INV-5 | One triple of each jewel type | The serialised body equals the `AD-48` text with the type and stats filled in | Vitest, `sync` project |
| E03-REQ-01 | The stat ids of the tracked entry | They occur in the order of the entry, then the exact-count filter | Vitest, `sync` project |
| E03-REQ-02, INV-6 | The body | No `trade_filters` key | Vitest, `sync` project |
| E03-REQ-02, INV-6 | Synthetic, unsorted listings in Chaos, Exalted and Divine | The two cheapest in Divine decide the price, and their mean is exact | Vitest, `sync` project |
| E03-REQ-02 | The captured search and fetch | State `priced`, with the mean of the first two converted listings | Vitest, `sync` project |
| E03-REQ-02, INV-3 | A fake port with 49 results | One search and one fetch | Vitest, `sync` project |
| E03-REQ-03, INV-8 | An empty search result, and a missing Divine rate | `no-listings`, then `not-yet-synced` with its reason. No price field in both | Vitest, `sync` project |
| E03-REQ-02 | One listing in a currency with no rate | `priced`. The listing counts as 0 Divine, and a report record names the currency (AD-20) | Vitest, `sync` project |
| E03-REQ-03 | A `400` answer | The error of the crafting-base step. Its entry has a new `lastAttemptedAt`. The price state and the search fields do not change | Vitest, `sync` project |
| E03-REQ-03 | The stored entry | The key of `rareJewelCanonicalKey`, and no roll value | Vitest, `sync` project |
| E03-REQ-03 | The existing pricing suites | Pass without an edit | Vitest, `sync` project |

Verify: `pnpm exec vitest run --project sync rare-jewels pricing`, then `pnpm check`.

## References

- parent — docs/initiative-rare-jewels/tickets/epic-exact3-trade-sync/epic-exact3-trade-sync.md, Requirements
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md, AD-48
- architecture — docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md, AD-9, AD-16, AD-20
- domain — docs/domain/game-mechanics.md, GM-35, GM-65, GM-68, GM-69
- prd — docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md, INV-5, INV-6, INV-8

## Notes

- Decision: 2026-12-31, this story waits for story 1.3, because its step type is the general one of the runner.
- Assumption: GM-69 is measured on `Sapphire` only. The body is the same for each type, and story 3.3 tests the other two live (A-9).
- The captured fetch holds only Chaos and Divine listings that are already in order. The synthetic case therefore proves the sort and the Exalted rate.
- No browser check applies. The change is in `packages/sync` only.
