---
id: 2
type: story
title: "Build 3-Mod Price Leaderboard and Mod-Synergy Summary views"
parent: epic-lazy-rare-jewels-web
covers: [E05-REQ-05, E05-REQ-06, E05-REQ-07]
okrs: [OKR-3]
invariants: [INV-8, INV-12, INV-15]
context:
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md
  - docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/DESIGN.md
  - packages/web/src/theme/tokens.ts
  - test/directory-structure.test.ts
after: [1, "4.1"]
refined: true
hitl: false
risk: medium
---

# Build 3-Mod Price Leaderboard and Mod-Synergy Summary views

## Description

Implements Views 1 and 2 inside `packages/web/src/rare-jewels/` (`AD-51`, UJ-11, UJ-12): the shared Rare Jewels filter bar (Jewel Type, committed multi-label Archetype tags, modifier search/multi-select and persisted rare-jewels Divine Payout Threshold), `LeaderboardView.tsx` wired to `rankRareJewels`, and `ModSynergyView.tsx` wired to `summariseModSynergy` with the 1-click `medianDivine` / `qualifyingCount` sort toggle (`OQ-50`). Styled with `DESIGN.md` Rarity Dark tokens and verified in `agent-browser`.

## Requirements

- **E05-REQ-05 — Shared filter bar and threshold persistence:** `RareJewelsApp` shall filter live at read time by Jewel Type (`All`, `Ruby`, `Emerald`, `Sapphire`), Archetype tags, selected modifiers and a `localStorage`-persisted Divine threshold (`AD-4`, `AD-51`).
- **E05-REQ-05 — 3-Mod Leaderboard rows:** `LeaderboardView` shall display Jewel Type, three human-readable modifier texts from `catalogue/stats.json`, slot split (`2P+1S` / `1P+2S`), Archetype tags, `priceDivine` and `AD-10` trust marks (`AD-51`).
- **E05-REQ-05 — Outbound trade links and status group:** `LeaderboardView` shall render `AD-24` `/trade2/search/poe2/:league/:lastSearchId` links when `lastSearchLeague === activeLeague` and expose countable `no-listings`, `not-yet-synced` and `unresolvable` rows (`GM-40`, INV-8, INV-12).
- **E05-REQ-06 — 1-mod and 2-mod synergy tables:** `ModSynergyView` shall render single-modifier and 2-modifier pair anchor tables with `qualifyingCount`, `pricedCount`, hit rate, `medianDivine`, `maxDivine` and top completing third modifiers (`AD-49`, `AD-51`).
- **E05-REQ-06 — Synergy sort toggle:** `ModSynergyView` shall default to `medianDivine` descending above `MIN_SYNERGY_SUPPORT` and provide a 1-click toggle to `qualifyingCount` descending (`OQ-50`).
- **E05-REQ-07 — Theme and accessibility floor:** Both views shall reuse `DESIGN.md` Rarity Dark tokens, keep all ordering in `core` (`AD-4`) and never encode trust marks by colour alone (`NFR-10`).

## Invariants & Boundaries

- Binding invariants: `INV-8` (four-state honesty; non-priced rows never shown as `0 div`), `INV-12` (active-league isolation for prices and trade links), `INV-15` (untouched Crafting Bases and `packages/advisor`).
- Touched packages/directories: strictly inside `packages/web/src/rare-jewels/` (keeping file count `<= 25` and zero nested `index.ts` per `test/directory-structure.test.ts`).
- Dependency boundary: imports only `@poe/core`, `@poe/contracts`, shared web theme/frame primitives and Mantine v9; zero `sync` imports (`depcruise`).
- Must not change: Crafting Bases views/storage keys (use a dedicated `localStorage` key for rare-jewels threshold), `packages/advisor/`, `data/*.json`.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E05-REQ-05 | Filter by `Sapphire`, one Archetype tag, one modifier and `2.0 div` threshold, then reload | Only matching active-league `>= 2.0 div` Sapphire triples shown; threshold persists without altering Crafting Bases threshold | Vitest + `agent-browser` |
| E05-REQ-05 | Row with active-league `lastSearchId` vs other-league `lastSearchId` vs `no-listings` entry | Outbound `trade2` link rendered only for active-league non-pruned entry; `no-listings` counted and inspectable in status group | Vitest, `packages/web` |
| E05-REQ-06 | Toggle Mod-Synergy sort between `Median Divine` and `Qualifying Count` | Re-orders both 1-mod and 2-mod tables via `summariseModSynergy`; 2-mod rows show top completing third modifiers | Vitest + `agent-browser` |
| E05-REQ-07 | Thin-sample (`1`) and stale observation rows rendered in DOM | Explicit text/icon trust marks present alongside colour; accessible labels pass `agent-browser` audit | Vitest + `agent-browser` |

Verify: `pnpm --filter @poe/web exec vitest run src/rare-jewels && pnpm check` plus `agent-browser` named-session checks (`pnpm dev` / `pnpm dev:stop`).

## References

- parent — docs/initiative-rare-jewels/tickets/epic-lazy-rare-jewels-web/epic-lazy-rare-jewels-web.md
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md (`AD-49`, `AD-51`, `OQ-50`)
- design — docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/DESIGN.md
