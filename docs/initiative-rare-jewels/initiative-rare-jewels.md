---
type: initiative
title: "Rare jewels price intelligence"
parent: none
okrs: [OKR-1, OKR-2, OKR-3, OKR-4]
sources:
  - docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md
  - docs/initiative-rare-jewels/forge-rare-jewels/forge-rare-jewels.md
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
companions:
  - docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/domain/game-mechanics.md
  - fixtures/trade-rare-jewel-exact3-search.json
  - fixtures/trade-rare-jewel-exact3-fetch.json
risk: medium
---

# Rare jewels price intelligence

## Description

Curated market intelligence for uncorrupted rare `Ruby`, `Emerald` and `Sapphire` jewels in Path of Exile 2, coexisting beside the frozen patch 1.0 crafting-base snapshot in one repository and one static web app. The [PRD](prd-rare-jewels/prd-rare-jewels.md) owns what the player gets. The [architecture spine](arch-spine-rare-jewels/arch-spine-rare-jewels.md) owns how (`AD-44` to `AD-52`). Game and `trade2` query facts are cited by `GM-n` from [game-mechanics.md](../domain/game-mechanics.md). This file holds only the contract that downstream epics and stories build against.

## Outcome

The player identifies high-value exact-3-mod rare jewels, 1- and 2-mod synergy anchors, and inferred 4-mod `2P+2S` jackpots in seconds from offline-curated synced prices, without crafting EV and without disturbing the frozen crafting-base snapshot or `packages/advisor` (OKR-1 to OKR-4).

## OKRs

The bands, baselines and measurement rules live in the PRD's *OKRs* table.

| ID | Measure | Owning children | Measured by |
| --- | --- | --- | --- |
| OKR-1 | Full-pass refresh time (1,800–3,600 triples) | E01, E02, E03 | Published sync timestamps and Pi journal |
| OKR-2 | Curated signal yield (`priced` share) | E02, E03 | Published rare-jewel dataset counts |
| OKR-3 | Pre-session lookup time | E04, E05 | Owner's timed check, first week of E05 use |
| OKR-4 | Zero coexistence regression | E01, E03, E05 | Automated `pnpm check` and snapshot-immutability tests |

## Capabilities

| ID | Capability | Owning children | OKRs moved |
| --- | --- | --- | --- |
| CAP-1 | High-utilization governed pacing & profile routing | E01 | OKR-1, OKR-4 |
| CAP-2 | Curated archetype schema & offline Jev curation | E02 | OKR-1, OKR-2 |
| CAP-3 | Exact-3-mod live sync | E03 | OKR-1, OKR-2, OKR-4 |
| CAP-4 | 3-Mod Leaderboard & Mod-Synergy core | E04 | OKR-3 |
| CAP-5 | 4-Mod Jackpot Inference core | E04 | OKR-3 |
| CAP-6 | Lazy-loaded Rare Jewels web mode | E05 | OKR-3, OKR-4 |

## Invariants

Every child is bound by the PRD's INV-1 to INV-17. Their full EARS text lives in the PRD's *Invariants* section.

- **INV-1 to INV-4, INV-17 — Scope and offline curation:** The workload shall accept only curated `Ruby`, `Emerald` and `Sapphire` 3-mod triples and confine Jev calls offline (`AD-52`).
- **INV-5 to INV-8 — Query and rate-limit safety:** Sync shall run exact-3-mod queries (`GM-68`, `GM-69`), normalise to Divine (`AD-20`), pace dynamically (`AD-8`) and keep four-state prices (`AD-9`).
- **INV-9 to INV-12 — Valuation honesty:** Core shall compute views purely (`AD-4`), mark 4-mod jackpots inferred, omit EV (`GM-66`) and isolate the active league (`AD-19`).
- **INV-13 to INV-16 — Coexistence:** The initiative shall preserve the frozen crafting-base snapshot, share `data/sync.lock`, leave `packages/advisor` untouched and lazy-load Rare Jewels in `web`.

## Done when

- Shared ~88% spread pacer and `POE_SYNC_PROFILE` plumbing pass `pnpm check` with zero steady-state `429` regressions (E01, CM-1).
- Offline `pnpm jewels:curate` (TypeSafe `jev-1.16.0` + deterministic truth table) produces 1,800–3,600 deduplicated valid triples with committed `archetypeTags` and zero runtime AI imports (E02, `AD-52`).
- The Pi completes a full `rare-jewels` pass within OKR-1's Passable band while root `data/*.json` stays byte-for-byte unchanged (E03, OKR-1, OKR-4).
- Pure `core` derivations (including $J(Q)$, $B(Q)$ and $\text{lift}(m)$) and the lazy-loaded `?mode=rare-jewels` web mode deliver all three views within OKR-3's Passable band (E04, E05).
- `pnpm check` passes across all workspace packages including untouched Crafting Bases and `packages/advisor` (OKR-4).

## Boundaries

- Non-goal: `Diamond` and `Time-Lost_*` jewels.
- Non-goal: top-down market scanning of 1–2+ divine listings.
- Non-goal: runtime AI calls or API keys in `core`, `web`, `advisor` or Pi sync (`AD-52`).
- Non-goal: Regal or Exalt EV calculation or jewel spawn-weight estimation (`GM-66`).
- Non-goal: direct 4-mod live trade queries, Pick-up Filter generation or `packages/advisor` changes.
- Touch point: `packages/sync/src/trade/ledger.ts` (`spreadBeforeNext` ~88% tuning) and `ops/pi/tick.sh` (`OWNED` expansion); owner: E01 (`AD-45`, `AD-46`).
- Touch point: `tools/prune-pages.mjs` allowlist and `packages/web` top-level header mode switch (`?mode=rare-jewels`); owner: E05 (`AD-50`, `AD-51`).

## References

- prd — docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md
- forge — docs/initiative-rare-jewels/forge-rare-jewels/forge-rare-jewels.md
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md (AD-44 to AD-52)
- architecture — docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md (AD-1 to AD-31, revision 61)
- prd — docs/prds/prd-poe-crafting-base-price-checker-2026-09-12/prd.md (§2.2, §6, revision 50)
- domain — docs/domain/game-mechanics.md (GM-15, GM-16, GM-35, GM-40, GM-65 to GM-69)
- fixture — fixtures/trade-rare-jewel-exact3-search.json, fixtures/trade-rare-jewel-exact3-fetch.json
- design — docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/DESIGN.md
- ops — ops/pi/README.md

## Notes

- Decision: 2026-12-30, live `trade2` verification spike confirmed `pseudo.pseudo_number_of_affix_mods: { min: 3, max: 3 }` and unbounded `value: {}` natively restrict uncorrupted rare jewel searches to exact 3-mod listings (`GM-68`, `GM-69`).
- Decision: 2026-12-30, owner settled offline TypeSafe `jev-1.16.0` curation (`pnpm jewels:curate`, `AD-52`), 4-mod pure-core scoring ($J(Q)$, $B(Q)$, $\text{lift}(m)$ in `AD-49`), `?mode=rare-jewels` routing (`OQ-51`), Mod-Synergy default sort (`OQ-50`), and price-only v1 (`OQ-52`).
- Open question: OQ-49 (operational check on Pi to confirm live authenticated 1.0 `POESESSID` 6h search bucket via `pnpm sync:auth-status` / Pi journal).
