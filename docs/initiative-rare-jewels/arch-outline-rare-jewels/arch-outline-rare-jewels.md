---
title: "Rare jewels — architecture outline (draft AD-44 to AD-51)"
template: arch-spine
version: 0.1.0
status: draft
created: "2026-12-30"
updated: "2026-12-30"
altitude: initiative
paradigm: "functional core / imperative shell; rare-jewels submodules inside existing workspace packages sharing the governed TradeClient and static Pages delivery"
binds: [E01, E02, E03, E04, E05]
sources:
  - docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md
  - docs/initiative-rare-jewels/forge-rare-jewels/forge-rare-jewels.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md (AD-1, AD-3, AD-4, AD-7, AD-8, AD-9, AD-12, AD-13, AD-15, AD-16, AD-19, AD-20, AD-24, AD-25, AD-30)
  - docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md (AD-32 to AD-43 id allocation)
  - docs/domain/game-mechanics.md (GM-15, GM-16, GM-35, GM-40, GM-65, GM-66, GM-67, GM-68, GM-69)
  - packages/sync/src/trade/ledger.ts
  - packages/sync/src/pricing/search-body.ts
  - ops/pi/tick.sh
  - tools/prune-pages.mjs
  - test/directory-structure.test.ts
---

# Rare jewels — architecture outline (draft)

This companion draft captures the proposed `AD-44` to `AD-51` decisions (continuing the shared repository AD id space after Augment Advisor's `AD-43`) so the PRD stays clean of mechanisms, file paths and wire shapes. It will be promoted to the final Architecture Spine once the curated modifier-pools stream and the owner's follow-up notes land.

## Proposed AD allocation (`AD-44` to `AD-51`)

### AD-44 — Namespace isolation inside existing packages, zero new workspace package

- **Binds:** all (INV-13, INV-15)
- **Rule:**
  - Rare-jewels code lives in dedicated `rare-jewels/` subdirectories inside the four existing packages:
    - `packages/contracts/src/rare-jewels/`
    - `packages/core/src/rare-jewels/`
    - `packages/sync/src/rare-jewels/`
    - `packages/web/src/rare-jewels/`
  - No nested `index.ts` barrel below `packages/<pkg>/src/index.ts` (`test/directory-structure.test.ts`); each subdirectory stays at or below the 25-file directory cap.
  - `packages/advisor` is never modified and never imports `rare-jewels`.
  - Data artifacts live under `data/rare-jewels/{tracked,dataset,sync-report,sync-progress}.json`. Root `data/{tracked,dataset,sync-report,sync-progress}.json` remains frozen verbatim when `POE_SYNC_PROFILE=rare-jewels`.
  - Shared read-only artifacts remain at root: `data/{config,currencies,weights}.json` and `data/catalogue/*.json`.

### AD-45 — Shared pacer speedup to ~88% bucket-ceiling utilization (amends AD-8)

- **Binds:** E01, E03 (INV-7, OKR-1, CM-1)
- **Why:** In `packages/sync/src/trade/ledger.ts`, `spreadBeforeNext` currently computes:

  ```text
  spreadMs = (limit.seconds * 1000) / (limit.hits - used.hits) - elapsedMs
  ```

  At steady state with rate $r$, $u = r T$ and $1/r = T / (H - r T) \implies r = H / (2T)$ (50% of ceiling).
- **Rule:**
  - Introduce a target headroom factor (or target utilization $U \approx 0.88$, leaving ~12% safety margin against jitter and concurrent burst windows):
    - Candidate closed-form pacing law (to be benchmarked in E01 tests across short `5:10`, medium `30:300` and long `300:21600`/`600:21600` buckets): compute the target interval as the max of the steady-state floor `(T / (U * H))` and a ramp-up cushion when `used.hits` approaches `limit.hits`, while `paceBeforeNext` retains the strict hard-window (`used.hits >= limit.hits`) and penalty (`used.penalty`) gates unchanged.
    - Specifically, a piecewise or reserve-capped formula such as:
      - When `used.hits < Math.floor(limit.hits * U)`: pace at `T / (limit.hits * U) - elapsedMs` (constant ~88% throughput, zero 50% equilibrium drag!).
      - When `used.hits >= Math.floor(limit.hits * U)` and `used.hits < limit.hits`: fall back to the conservative remaining-slot spread `T / (limit.hits - used.hits) - elapsedMs` so the final 12% of slots decelerate smoothly and never collide with `used.hits === limit.hits`.
      - When `used.hits >= limit.hits`: `paceBeforeNext` enforces the full window wait.
  - Preserves every `AD-8` invariant: reads all limits exclusively from live `X-Rate-Limit-*` headers (`test/no-hardcoded-rate-limits.test.ts` stays green), never hardcodes GGG bucket sizes, and preserves `Retry-After` cross-process `notBefore` (`AD-7`, `AD-8`) and `AD-30` cookie downgrade safety.

### AD-46 — Profile-aware sync and Pi tick drift-guard coexistence (amends AD-3, AD-7)

- **Binds:** E01, E03 (INV-13, INV-14, OKR-4)
- **Rule:**
  - `POE_SYNC_PROFILE` selects `crafting-bases` (default when unset or empty) or `rare-jewels`. Unknown values refuse at startup with exit code 1 before any request.
  - Both profiles acquire the single shared `data/sync.lock` (INV-14) and share `data/config.json`, `data/currencies.json` and `data/catalogue/*.json` read-only.
  - `crafting-bases` writes only root `data/{dataset,sync-progress,sync-report}.json`. `rare-jewels` writes only `data/rare-jewels/{dataset,sync-progress,sync-report}.json`.
  - `ops/pi/tick.sh` expands `OWNED` to include both profiles' sync files plus `data/currencies.json`:
    - `data/dataset.json`, `data/sync-progress.json`, `data/sync-report.json`,
    - `data/rare-jewels/dataset.json`, `data/rare-jewels/sync-progress.json`, `data/rare-jewels/sync-report.json`,
    - `data/currencies.json`.
  - `git add` stages only existing owned files that changed (so frozen root files produce zero diff under `rare-jewels`), while `check_drift` still aborts with exit 3 on any unowned dirty or untracked path.

### AD-47 — Curated Archetype and deduplicated 3-mod tracked schema

- **Binds:** E02, E03, E04 (INV-1, INV-2, INV-3, INV-4)
- **Rule:**
  - `data/rare-jewels/tracked.json` carries a versioned envelope (`schemaVersion: "1.0.0"`) containing:
    - `archetypes`: curated list of `{ id, name, jewelType, prefixStatIds, suffixStatIds }` where `jewelType` is strictly `"Ruby" | "Emerald" | "Sapphire"`.
    - `entries`: deterministic, deduplicated list of canonical exact-3-mod entries `{ kind: "rare-jewel-3mod", jewelType, split: "2P+1S" | "1P+2S", statIds: [string, string, string], archetypeIds: string[], status: "active" | "pinned" | "pruned", pruneReason?: string }`.
  - Canonical key is deterministic: `["rare-jewel-3mod", jewelType, ...sortedStatIds]`.
  - A validation CLI (`pnpm rare-jewels:check` / `generate`) validates every `statId` against `data/catalogue/stats.json` and `data/weights.json` (membership in the jewel type's prefix or suffix pool, `GM-15` distinct `modGroup`, `GM-16` blocking tags), and refuses duplicates or disallowed jewel types.

### AD-48 — Exact-3-mod uncorrupted rare jewel `trade2` search body

- **Binds:** E03 (INV-5, INV-6, GM-68, GM-69)
- **Rule:**
  - Pure builder `buildRareJewelSearchBody(entry)` emits deterministic JSON key order:

    ```json
    {
      "query": {
        "status": { "option": "securable" },
        "type": "<Ruby|Emerald|Sapphire>",
        "stats": [
          {
            "type": "and",
            "filters": [
              { "id": "explicit.stat_...", "value": {}, "disabled": false },
              { "id": "explicit.stat_...", "value": {}, "disabled": false },
              { "id": "explicit.stat_...", "value": {}, "disabled": false },
              { "id": "pseudo.pseudo_number_of_affix_mods", "value": { "min": 3, "max": 3 }, "disabled": false }
            ]
          }
        ],
        "filters": {
          "type_filters": {
            "filters": {
              "category": { "option": "jewel" },
              "rarity": { "option": "rare" }
            }
          },
          "misc_filters": {
            "filters": {
              "corrupted": { "option": "false" }
            }
          }
        }
      },
      "sort": { "price": "asc" }
    }
    ```

  - Uses `value: {}` for unbounded explicit rolls (`GM-68`), `pseudo.pseudo_number_of_affix_mods` `{ min: 3, max: 3 }` for exact 3 affixes (`GM-69`), and omits any price currency filter (`GM-65`).
  - Pricing reuses `AD-16` / `AD-20`: fetch cheapest `FETCH_LIMIT = 10`, normalise to Divine via shared `data/currencies.json`, sort normalised values ascending (`GM-35`), and record the rounded mean of the cheapest two listings.
  - Offline tests run against `fixtures/trade-rare-jewel-exact3-search.json` and `fixtures/trade-rare-jewel-exact3-fetch.json` with zero network (`AD-13`).

### AD-49 — Pure read-time valuation core for leaderboard, synergy and 4-mod inference

- **Binds:** E04, E05 (INV-9, INV-10, INV-11, INV-12)
- **Rule:**
  - `packages/core/src/rare-jewels/` imports only `@poe/contracts` (pure `AD-1`, enforced by `dependency-cruiser` and ESLint purity rules).
  - Exports three pure derivations over `(tracked, dataset, activeLeague, threshold, filters, now)`:
    1. `rankRareJewels(...)` — 3-Mod Price Leaderboard + status counts (`priced`, `no-listings`, `not-yet-synced`, `unresolvable`, `other-league`).
    2. `summariseModSynergy(...)` — 1-mod and valid 2-mod pair anchors with `qualifyingCount`, `pricedCount`, `medianDivine`, `maxDivine` and top completing 3rd mods.
    3. `inferFourModJackpots(...)` — enumerates valid `2P+2S` quadruples per Archetype (enforcing `GM-15` and `GM-16` using pool metadata from `weights.json`, never reading `weight`), deduplicates across Archetypes, joins against the 4 constituent `canonicalKey`s in `O(1)` via a `Map`, and emits `{ coverage, floorMaxDivine, medianDivine, minDivine, constituents, inferred: true }`.
  - No crafting EV calculation and no spawn-weight reads (INV-11).

### AD-50 — Static Pages delivery of isolated rare-jewels artifacts (amends AD-24)

- **Binds:** E05 (INV-15, INV-16)
- **Rule:**
  - Extend `tools/prune-pages.mjs` `ALLOWLIST` with:
    - `rare-jewels/tracked.json` (optional while seeding, required once E05 lands),
    - `rare-jewels/dataset.json` (optional / required with E05),
    - `rare-jewels/sync-report.json` (optional).
  - Never publish `data/rare-jewels/sync-progress.json` or `data/sync-progress.json`.
  - Root `ALLOWLIST` entries for Crafting Bases and `packages/advisor` remain identical (`test/prune-pages.test.ts` pins both).

### AD-51 — Lazy-loaded `Rare Jewels` web mode sharing Rarity Dark theme

- **Binds:** E05 (INV-10, INV-15, INV-16)
- **Rule:**
  - `packages/web` adds a top-level mode switch (`Crafting Bases` | `Rare Jewels`) in the existing header bar, using `React.lazy(() => import('./rare-jewels/RareJewelsView'))` so the rare-jewels JS chunk and `rare-jewels/*.json` fetches happen only when `Rare Jewels` is active (INV-16).
  - Shares the existing Mantine v9 theme and tokens (`DESIGN.md` — Rarity Dark), adding the PoE 2 rare item colour token (`rarity-rare` gold/yellow) strictly through `DESIGN.md` when UX finalises the view.
  - Mode state syncs with URL (`OQ-51`) so direct bookmarks work on GitHub Pages without a server router (`AD-15`).
