---
id: 1
type: story
title: "Build exact-3-mod trade2 search body and rare-jewel pricing step"
parent: epic-exact3-trade-sync
covers: [E03-REQ-01, E03-REQ-02, E03-REQ-03]
okrs: [OKR-2]
invariants: [INV-1, INV-3, INV-4, INV-5, INV-6, INV-8]
context:
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/domain/game-mechanics.md
  - packages/sync/src/pricing/search-body.ts
  - packages/sync/src/pricing/price-entry.ts
  - fixtures/trade-rare-jewel-exact3-search.json
  - fixtures/trade-rare-jewel-exact3-fetch.json
  - test/directory-structure.test.ts
after: ["2.1"]
refined: true
hitl: false
risk: medium
---

# Build exact-3-mod trade2 search body and rare-jewel pricing step

## Description

Implements `AD-48` under `packages/sync/src/rare-jewels/`: the pure `buildRareJewelSearchBody(entry)` builder (`GM-68`, `GM-69`) and the rare-jewel pricing step reusing the governed `TradeClient` (`AD-8`, `AD-30`), `FETCH_LIMIT = 10` (`AD-16`), shared `data/currencies.json` Divine normalisation (`AD-20`, `GM-35`, `GM-65`) and `AD-9` four-state recording. Tested strictly offline against the committed live captures `fixtures/trade-rare-jewel-exact3-search.json` and `fixtures/trade-rare-jewel-exact3-fetch.json` (`AD-13`).

## Requirements

- **E03-REQ-01 — Exact-3-mod search body:** `buildRareJewelSearchBody` shall emit `status: { option: "securable" }`, `type: entry.jewelType`, `category: "jewel"`, `rarity: "rare"`, `corrupted: "false"` and `sort: { price: "asc" }` (`AD-48`, INV-5).
- **E03-REQ-01 — Stat and affix filters:** `buildRareJewelSearchBody` shall emit the three entry `statIds` with `value: {}` (`GM-68`) followed by `pseudo.pseudo_number_of_affix_mods` `{ min: 3, max: 3 }` (`GM-69`).
- **E03-REQ-02 — Unfiltered currency and Divine normalisation:** The pricing step shall omit currency filters (`GM-65`), fetch up to 10 results, normalise via shared rates and sort ascending (`AD-16`, `AD-20`, INV-6).
- **E03-REQ-02 — Cheapest-two rounding:** The pricing step shall record `priceDivine` as the 4-decimal rounded mean of the two cheapest normalised listings (or one listing when `sampleSize === 1`) (`AD-16`).
- **E03-REQ-03 — Four-state transitions:** The pricing step shall record `AD-9` four-state outcomes, preserve published prices on yield and skip searches for uncatalogued stat ids (`AD-25`, INV-8).
- **E03-REQ-03 — Price-only v1 and fixture parity:** The pricing step shall discard individual `T1` roll magnitudes (`OQ-52`), set `lastSearchId`/`lastSearchLeague` on answered searches and pass offline over `fixtures/trade-rare-jewel-exact3-*.json` (`AD-13`).

## Invariants & Boundaries

- Binding invariants: `INV-1`, `INV-3`, `INV-4` (curated rare-jewel triples only), `INV-5` (exact-3-mod uncorrupted rare queries), `INV-6` (shared currency normalisation), `INV-8` (four-state price honesty).
- Touched packages/directories: new files strictly under `packages/sync/src/rare-jewels/` (never in `packages/sync/src/`, capped at `OVER_CAP = 27`; zero nested `index.ts`). Reuses existing normalise/leg helpers in `packages/sync/src/pricing/` without altering crafting-base `buildSearchBody` or `createPricingStep`.
- Must not change: `packages/sync/src/pricing/search-body.ts`, crafting-base pricing behaviour, `packages/advisor/`, `data/*.json`.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E03-REQ-01 | `Ruby`, `Emerald`, `Sapphire` `RareJewelTrackedEntry` | Deterministic JSON matching `AD-48` exact key order, 3 unbounded stats + `pseudo_number_of_affix_mods { min: 3, max: 3 }`, `corrupted: "false"` | Vitest, `sync` |
| E03-REQ-02 | `fixtures/trade-rare-jewel-exact3-search.json` + `fetch.json` with mixed Chaos/Exalt/Divine rates | Normalised ascending Divine sort, 4-decimal cheapest-two mean, `sampleSize` counted accurately, `lastSearchId` set | Vitest, `sync` |
| E03-REQ-03 | Empty search `result: []`, unresolvable `statId`, `429` yield on fetch, missing active-league Divine rate | Records `no-listings`, `unresolvable` (0 requests), preserved published price + `lastSearchId`, or `not-yet-synced` (`no-exchange-rate`) | Vitest, `sync` |
| E03-REQ-03 | Full test suite with MSW unhandled-request guard | Zero network escapes; existing crafting-base pricing tests unchanged | Vitest + `pnpm check` |

Verify: `pnpm --filter @poe/sync exec vitest run src/rare-jewels && pnpm exec vitest run test/directory-structure.test.ts && pnpm check`.

## References

- parent — docs/initiative-rare-jewels/tickets/epic-exact3-trade-sync/epic-exact3-trade-sync.md
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md (`AD-48`, `OQ-52`)
- architecture — docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md (`AD-8`, `AD-9`, `AD-13`, `AD-16`, `AD-20`, `AD-25`, `AD-30`)
- domain — docs/domain/game-mechanics.md (`GM-35`, `GM-65`, `GM-68`, `GM-69`)
