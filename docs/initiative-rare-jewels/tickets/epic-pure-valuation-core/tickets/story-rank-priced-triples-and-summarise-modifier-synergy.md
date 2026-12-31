---
id: 1
type: story
title: "Rank priced triples and summarise modifier synergy"
parent: epic-pure-valuation-core
covers: [E04-REQ-01, E04-REQ-02, E04-REQ-03, E04-REQ-04, E04-REQ-09]
okrs: [OKR-3]
invariants: [INV-8, INV-9, INV-11, INV-12, INV-18, INV-19]
context:
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md
  - packages/core/src/index.ts
  - packages/core/src/price-trust.ts
  - packages/core/src/price-trust.test.ts
  - packages/core/src/rank-order.ts
  - packages/contracts/src/dataset.ts
after: ["2.1"]
refined: true
hitl: false
risk: medium
---

# Rank priced triples and summarise modifier synergy

## Description

The player wants two answers from the triple prices: which triples pay most, and which one or two modifiers make a jewel worth finishing.

This story adds two pure functions in `packages/core/src/rare-jewels/`. `rankRareJewels` gives the 3-Mod Leaderboard and the group without a price. `summariseModSynergy` gives the anchors for one modifier and for a pair.

The PRD's *Price and view rules* own the formulas and filters. `AD-49` settles the empty cases, the order and the names. The page prints these results and computes nothing itself.

## Requirements

- **E04-REQ-01 (OKR-3) — Leaderboard rows:** `rankRareJewels` shall return every active triple that is priced in the active league and passes the filters.
- **E04-REQ-01 — Row order:** `rankRareJewels` shall order the rows as `AD-49` states.
- **E04-REQ-01 — Filters:** Both functions shall apply the filter table of the PRD: any chosen archetype, and every chosen modifier.
- **E04-REQ-02 — No-price group:** `rankRareJewels` shall return the active triples without a price, grouped by price state.
- **E04-REQ-02 — Other league:** IF a price belongs to another league, THEN `rankRareJewels` shall return the triple as `league-mismatch`.
- **E04-REQ-02 — Old empty search:** IF a `no-listings` result comes from another league, THEN `rankRareJewels` shall return the triple as `league-mismatch`.
- **E04-REQ-02 — Group filters:** The no-price group shall follow the jewel type, archetype and modifier filters, but not the threshold.
- **E04-REQ-02 — Counts:** `rankRareJewels` shall return the counts of active, priced and not yet searched triples, before any filter.
- **E04-REQ-02 — Trust:** Each row shall carry the trust result of `entryTrust`, with the bounds of the crafting bases.
- **E04-REQ-02 — Status type:** `entryTrust` shall accept `Pick<TrackedEntry, 'status'>`.
- **E04-REQ-03 — Anchor figures:** `summariseModSynergy` shall return the figures that the PRD lists, for each single modifier and each pair.
- **E04-REQ-03 — One jewel type:** Each anchor shall belong to one jewel type and use the anchor key of `AD-49`.
- **E04-REQ-03 — Absent figures:** IF a figure has no input, THEN `summariseModSynergy` shall leave it out, as `AD-49` states.
- **E04-REQ-03 — Anchors without a price:** `summariseModSynergy` shall keep an anchor whose triples have no price.
- **E04-REQ-03 — Zero is a price:** Both functions shall count a price of 0 Divine as priced.
- **E04-REQ-03 — Best completions:** For a pair, `summariseModSynergy` shall return at most three third modifiers, from qualifying triples only.
- **E04-REQ-04 — Two orders:** `summariseModSynergy` shall order by `median` or by `count`, with the sort keys of `AD-49`.
- **E04-REQ-04 — Support bound:** The `median` order shall use one constant, `MIN_SYNERGY_SUPPORT`.
- **E04-REQ-09 — Pure code:** The functions shall import only `@poe/contracts` and `core` modules, and take the clock as input.

## Invariants & Boundaries

- Binding invariants:
  - `INV-8` (A missing price is never zero)
  - `INV-9` (Derived on read)
  - `INV-11` (No crafting value)
  - `INV-12` (Active league only)
  - `INV-18` (Never colour alone)
  - `INV-19` (Pruned is out)
- Touched files: `packages/core/src/rare-jewels/` (new modules and tests), `packages/core/src/index.ts`, `packages/core/src/price-trust.ts`.
- Must not change: `price-trust.test.ts`, `rank.ts` and its helpers, any existing `core` test.
- Non-goal: storage of a result, text for the page, the jackpots.
- The functions never read `ModifierWeight.weight`.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E04-REQ-03, E04-REQ-04 | The PRD example: anchor A with 40 priced and 2 qualifying, anchor B with 40 and 30, threshold 2 | Hit rates 5% and 75%, medians 10 and 5. `median` puts A first, `count` puts B first | Vitest, `core` |
| E04-REQ-01 | Equal prices with different `sampleSize`, then equal both | The larger sample first, then the entry key | Vitest, `core` |
| E04-REQ-01, INV-9 | The same input in shuffled order | An equal result from both functions | Vitest, `core` |
| E04-REQ-01 | Two chosen archetypes, two chosen modifiers, one jewel type | Any archetype matches. Both modifiers must match | Vitest, `core` |
| E04-REQ-02, INV-8 | Entries in each price state, and one that no run searched | Each in its group, with no price field | Vitest, `core` |
| E04-REQ-02, INV-12 | A price of another league | `league-mismatch`, not in the rows, not in an anchor | Vitest, `core` |
| E04-REQ-02, INV-12 | `no-listings` from another league | `league-mismatch`, counted as not yet searched | Vitest, `core` |
| E04-REQ-02 | An `unresolvable` triple, a `no-listings` triple of the active league and a priced triple | The count of not yet searched triples is 0 | Vitest, `core` |
| E04-REQ-02 | A filter that matches only triples without a price | An empty list, the filtered group, and unfiltered counts | Vitest, `core` |
| E04-REQ-03 | One modifier on two jewel types, with no type filter | Two anchors, one for each type | Vitest, `core` |
| E04-REQ-01, INV-19 | A pruned entry with a price in the dataset | Absent from rows, groups, counts and anchors | Vitest, `core` |
| E04-REQ-03 | An anchor with no priced triple, and one with prices below the threshold | No `hitRate`, no median, no maximum. Then a `hitRate` of 0, with no median and no maximum | Vitest, `core` |
| E04-REQ-03 | A price of 0 Divine, at threshold 0 and at 0.25 | Priced in both cases. Qualifies only at 0 | Vitest, `core` |
| E04-REQ-03 | A pair with five qualifying triples and one below the threshold | Three completions, by price and then stat id | Vitest, `core` |
| E04-REQ-04 | Anchors with one, two and no qualifying triples | The anchor with two leads the `median` order. Ties end in the anchor key | Vitest, `core` |
| E04-REQ-02, INV-18 | A row with an old price and one with a small sample | Trust reasons as data, not only a colour level | Vitest, `core` |
| INV-11 | Two Weights Files that differ only in `weight` | Equal results | Vitest, `core` |
| E04-REQ-09 | `pnpm depcruise` | No new edge from `core` | Gate |

Verify: `pnpm exec vitest run --project core`, then `pnpm check`.

## References

- parent — docs/initiative-rare-jewels/tickets/epic-pure-valuation-core/epic-pure-valuation-core.md, Requirements
- prd — docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md, Price and view rules, UJ-11, UJ-12
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md, AD-49, A-2
- architecture — docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md, AD-4, AD-9, AD-10, AD-19, AD-20

## Notes

- Assumption: PA-5. The support bound of 2 and the median order are working defaults that the owner can change. One constant and one default hold them.
- Assumption: PA-6. The filter meaning is a working default that the owner can change.
- Assumption: a triple is *not yet searched* when its state is `not-yet-synced` or `league-mismatch`. An `unresolvable` triple does not count, because no pass can search it. Story 5.2 needs that count for state 54.
- Names from story 2.1: `rareJewelCanonicalKey` gives the entry key, which is also the dataset key, and `rareJewelStatSlots(archetypes)` gives the slot lookup. Both are in `@poe/contracts`. Put new files in `packages/core/src/rare-jewels/`, beside `legality.ts`.
- No browser check applies. No page imports the new functions before story 5.2. The type change of `entryTrust` accepts every present caller.
