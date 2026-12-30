---
title: "Rare jewels — architecture spine"
template: arch-spine
version: 1.0.0
status: final
created: "2026-12-30"
updated: "2026-12-30"
altitude: initiative
paradigm: "functional core / imperative shell; rare-jewels submodules inside existing workspace packages sharing the governed TradeClient and static Pages delivery, with offline-only Jev curation"
binds: [E01, E02, E03, E04, E05]
sources:
  - docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md
  - docs/initiative-rare-jewels/forge-rare-jewels/forge-rare-jewels.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md (AD-1, AD-3, AD-4, AD-7, AD-8, AD-9, AD-10, AD-12, AD-13, AD-15, AD-16, AD-19, AD-20, AD-24, AD-25, AD-30, revision 61)
  - docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md (AD-32 to AD-43 id allocation)
  - docs/domain/game-mechanics.md (GM-15, GM-16, GM-22, GM-35, GM-40, GM-65, GM-66, GM-67, GM-68, GM-69)
  - fixtures/trade-rare-jewel-exact3-search.json
  - fixtures/trade-rare-jewel-exact3-fetch.json
  - packages/sync/src/trade/ledger.ts
  - packages/sync/src/pricing/search-body.ts
  - packages/sync/src/pricing/price-entry.ts
  - packages/web/vite.config.ts
  - ops/pi/tick.sh
  - tools/prune-pages.mjs
  - test/directory-structure.test.ts
---

# Rare jewels — architecture spine

## Table of Contents

- [Context and inherited invariants](#context-and-inherited-invariants): PRD, OKR bounds, price checker ADs read or amended
- [Coupling radar](#coupling-radar): cross-epic seams and where each is settled
- [Design paradigm and boundaries](#design-paradigm-and-boundaries): submodules inside existing packages; strict offline curation boundary
- [AI and probabilistic boundaries](#ai-and-probabilistic-boundaries): TypeSafe Jev `jev-1.16.0` strictly offline in `pnpm jewels:curate`
- [Invariants and decisions](#invariants-and-decisions): AD-44 to AD-52
- [Consistency conventions](#consistency-conventions)
- [Stack](#stack): inherited monorepo stack plus offline TypeSafe Jev HTTP client
- [Structural seed and operations](#structural-seed-and-operations): directory scaffold, ER diagram, Pi profile switching, operational envelope
- [Contract index](#contract-index)
- [Capability map](#capability-map): E01 to E05 against AD-44 to AD-52
- [Cross-initiative changes to the price checker](#cross-initiative-changes-to-the-price-checker): applied in spine revision 61 and PRD revision 50
- [Explicitly deferred decisions](#explicitly-deferred-decisions)
- [Assumptions](#assumptions)
- [Open questions](#open-questions): OQ-48, OQ-50 to OQ-52 closed; OQ-49 operational Pi check

## Context and inherited invariants

**Driving documents.** [PRD: Rare jewels price intelligence](../prd-rare-jewels/prd-rare-jewels.md) (final) and its [hardened forge](../forge-rare-jewels/forge-rare-jewels.md). Rare Jewels shares the monorepo, governed `TradeClient`, currency normalisation, Pi publish pipeline and static Pages site of the [crafting-base price checker](../../architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md). The price checker spine stays the owner of every AD it holds; this spine cites them by id and records the narrow cross-initiative amendments applied in revision 61. Game and `trade2` query facts are cited from [game-mechanics.md](../../domain/game-mechanics.md) by `GM-n`.

**Id ranges.** This spine allocates `AD-44` to `AD-52`. The price checker spine holds `AD-0` to `AD-31`, and the Augment advisor spine holds `AD-32` to `AD-43`. The price checker spine allocates its next AD from `AD-53` (revision 61, *Retired AD map*). Open questions continue the shared `OQ-n` numbering from `OQ-48`.

**Numeric bounds every AD clears.**

| OKR | Passable | Good | What binds it here |
| --- | --- | --- | --- |
| OKR-1 — Full-pass refresh time (1,800–3,600 triples) | 48 h cookie (96 h unauth) | 24 h cookie (60 h unauth) | AD-45, AD-46, AD-47, AD-48, AD-52 |
| OKR-2 — Curated signal yield (`priced` share) | 50% | 70% | AD-47, AD-52 |
| OKR-3 — Pre-session lookup time | under 60 s | under 30 s | AD-49, AD-51 |
| OKR-4 — Zero coexistence regression | 100% | 100% | AD-44, AD-46, AD-50, AD-51 |

**PRD invariants turned into structure.** INV-1 to INV-4 (scope, valid triples, deduplication, curated only) → AD-47, AD-52. INV-17 (offline-only Jev) → AD-52. INV-5 to INV-8 (exact-3-mod queries, Divine normalisation, governed pacing, four-state prices) → AD-45, AD-48. INV-9 to INV-12 (pure read-time valuation, inferred 4-mod labelling, no EV/weights, active-league isolation) → AD-49, AD-51. INV-13 to INV-16 (frozen root snapshot, single lock, untouched Crafting Bases and Advisor, lazy web load) → AD-44, AD-46, AD-50, AD-51.

**Price checker ADs this spine binds to or amends.**

| AD | Short title | How Rare Jewels interacts |
| --- | --- | --- |
| AD-1 | Valuation is pure; dependencies run one way | Inherited verbatim for `rare-jewels/` submodules (`AD-44`, `AD-49`). Revision 61 notes the submodules and `AD-52`'s offline-only boundary. |
| AD-3 | One channel, one writer, one schema | Extended in revision 61 to list `data/rare-jewels/` isolated artifacts (`AD-44`, `AD-46`, `AD-47`) and `pnpm jewels:curate` (`AD-52`). |
| AD-4 | Ranking at read time | Inherited verbatim: leaderboard, synergy anchors and 4-mod jackpots are pure read-time derivations (`AD-49`). |
| AD-7 | Bounded, resumable, single-instance chunk runner | Inherited: single shared `data/sync.lock`, per-profile `sync-progress.json` and rotation (`AD-46`). |
| AD-8 | One governed trade client | Amended in revision 61 by `AD-45`: `spreadBeforeNext` targets ~88% limiting-bucket utilization while keeping dynamic `X-Rate-Limit-*` adaptation and `Retry-After` `notBefore`. |
| AD-9, AD-10 | Four-state price; provenance and freshness | Inherited verbatim for `data/rare-jewels/dataset.json` (`AD-48`, `AD-49`). |
| AD-12 | Declared curated workload and search budget | Extended in revision 61 to recognise `data/rare-jewels/tracked.json` as the mutually exclusive alternate sync profile (`AD-46`, `AD-47`). |
| AD-13, AD-15 | Zero network in tests; static browser, no backend | Inherited verbatim: offline fixtures (`fixtures/trade-rare-jewel-exact3-*.json`), faked Jev HTTP port in tests, static Pages delivery (`AD-48`, `AD-50`, `AD-52`). |
| AD-16, AD-19, AD-20 | Cheapest-two Divine estimate; league identity; Divine unit | Inherited verbatim (`AD-48`, `AD-49`). |
| AD-24 | Dataset delivery and outbound trade link | Extended in revision 61 by `AD-50` and `AD-51`: three isolated `rare-jewels/` artifacts published beside the seven root artifacts and fetched lazily only when Rare Jewels mode is active. |
| AD-25, AD-30 | Committed trade catalogue; optional `POESESSID` cookie | Shared read-only catalogue and governed cookie downgrade flow reused unchanged (`AD-46`, `AD-48`). |

**Brownfield facts ratified from the code (2026-12-30).**
- `packages/web/vite.config.ts` sets `publicDir: ../../data`, `base: './'`, and `appType: 'mpa'`. Any file under `data/rare-jewels/` copies into `dist/rare-jewels/` and is pruned unless listed in `tools/prune-pages.mjs`'s `ALLOWLIST`. Query-parameter mode routing (`?mode=rare-jewels`) requires zero changes to `vite.config.ts`.
- `test/directory-structure.test.ts` enforces a 25-file-per-directory cap (`OVER_CAP` only for existing `contracts/src` and `sync/src`), bans catch-all filenames (`helpers`, `utils`, `common`, `misc`), and forbids nested `index.ts` barrels below `packages/<pkg>/src/index.ts`.
- `ops/pi/tick.sh` checks every dirty/untracked path against `OWNED` and exits `3` on drift; `poe-sync.service` executes `node --env-file-if-exists=.env packages/sync/src/sync.ts`.
- `data/weights.json` (`gamePatch: "1.0.0"`) publishes `complete` pools for `Ruby` (29P, 24S), `Emerald` (34P, 42S) and `Sapphire` (26P, 34S), all single-tier `T1`, single-line, `itemLevelMin: 75`, `weightSource: "absent"`, with shared `modGroup`s and suffix blocking tags (`GM-66`).
- Live unauthenticated `trade2` probe (`2026-12-30`, `Conquerors of Wraeclast`) confirmed `pseudo.pseudo_number_of_affix_mods: { min: 3, max: 3 }` and unbounded `value: {}` (`GM-68`, `GM-69`), and observed unauthenticated IP search bucket `300:21600:3600` (50/hr ceiling).

## Coupling radar

| Signal | Epics | Settled by |
| --- | --- | --- |
| Shared `spreadBeforeNext` pacing law and unit tests | E01, E03 | AD-45 |
| `POE_SYNC_PROFILE` path routing, single `data/sync.lock`, `ops/pi/tick.sh` `OWNED` | E01, E03 | AD-46 |
| One `RareJewelTrackedEntry` schema with committed `archetypeTags` and canonical key | E02, E03, E04, E05 | AD-47 |
| Offline TypeSafe Jev `Noul` judgments isolated from runtime packages | E02 | AD-52 |
| Exact-3-mod `trade2` search body and fixture naming outside `trade-(search\|fetch)-<digest>` | E03 | AD-48 |
| Pure `core` derivations for leaderboard, synergy anchors and 4-mod scoring ($J(Q)$, $B(Q)$, $\text{lift}(m)$) | E04, E05 | AD-49 |
| `tools/prune-pages.mjs` allowlist + lazy-loaded `?mode=rare-jewels` web bundle | E05 | AD-50, AD-51 |

## Design paradigm and boundaries

**Paradigm.** Same functional core / imperative shell architecture as the price checker (`AD-1`), implemented as dedicated `rare-jewels/` submodules inside the four existing workspace packages rather than adding a sixth package. Offline curation (`pnpm jewels:curate`) lives inside a dedicated curation tool/subtree with a hard dependency fence keeping TypeSafe out of all runtime code.

```mermaid
flowchart LR
  subgraph offline[Offline operator CLI only — AD-52]
    curate[tools/jewels-curate/<br/>pnpm jewels:curate<br/>TypeSafe Jev jev-1.16.0]
  end
  subgraph runtime[Runtime workspace packages — zero AI imports]
    contracts[contracts/src/rare-jewels/<br/>schemas, canonicalKey, envelopes]
    core[core/src/rare-jewels/<br/>pure leaderboard, synergy, 4-mod J/B/lift]
    sync[sync/src/rare-jewels/<br/>exact-3-mod search builder & profile paths]
    web[web/src/rare-jewels/<br/>lazy-loaded views & loaders]
    advisor[advisor<br/>UNTOUCHED]
  end
  curate --> contracts
  core --> contracts
  sync --> contracts
  sync --> core
  web --> contracts
  web --> core
```

**Enforcement via `dependency-cruiser` and tests:**
- `core/src/rare-jewels/` imports only `@poe/contracts` (pure `AD-1`, zero I/O, zero `node:*`).
- No module under `packages/{contracts,core,sync,web,advisor}/` may import anything from `tools/jewels-curate/` or any TypeSafe client module (`AD-52`).
- `packages/advisor/` never imports `rare-jewels` symbols and its tests remain untouched (`AD-44`).
- No nested `index.ts` inside any `rare-jewels/` directory (`test/directory-structure.test.ts`); shared exports re-export from each package's root `src/index.ts`.

## AI and probabilistic boundaries

Rare Jewels introduces **one** probabilistic model, confined strictly to an **offline operator curation CLI** (`AD-52`):

- **Model:** TypeSafe System One **`jev-1.16.0`** (calibrated `Noul` judgments over structured state).
- **Boundary:** Invoked solely by the human operator running `pnpm jewels:curate` on the PC with `TYPESAFE_API_KEY` in the local environment. Its sole output is a git-reviewable diff to the static file `data/rare-jewels/tracked.json` (plus an optional local audit summary in scratch/stdout).
- **Separation of judgment and decision:** Jev supplies calibrated `Noul` probabilities (build coherence, weapon/skill/ailment compatibility, per-archetype fit); deterministic TypeScript truth-table logic in `tools/jewels-curate/` makes every keep/drop and `archetypeTags` decision using explicit thresholds and hard-keep overrides.
- **Zero runtime exposure:** `packages/core`, `packages/web`, `packages/advisor`, `packages/sync` (including the Pi systemd service and GitHub Pages deploy) hold zero AI dependencies, zero AI keys and zero non-deterministic code paths (`AD-1`, `AD-4`, `AD-13`, `AD-15`, `INV-17`).
- **Failure posture:** A failed or rate-limited Jev HTTP call surfaces as a loud CLI error and aborts curation rather than silently treating a failed call as `false` (`"no"`).

## Invariants and decisions

### AD-44 — Namespace isolation inside existing packages, zero new workspace package

- **Binds:** all (INV-13, INV-15)
- **Prevents:** a sixth workspace package duplicating build/tsconfig/lint plumbing; accidental writes into frozen root crafting-base files; or `packages/advisor` regressions.
- **Rule:**
  - Rare-jewels code lives in four isolated submodules:
    - `packages/contracts/src/rare-jewels/`
    - `packages/core/src/rare-jewels/`
    - `packages/sync/src/rare-jewels/`
    - `packages/web/src/rare-jewels/`
  - Offline Jev curation lives outside `packages/` in `tools/jewels-curate/` (`AD-52`).
  - Each directory stays at or below `test/directory-structure.test.ts`'s 25-file cap and defines no nested `index.ts`.
  - Rare-jewel data artifacts live exclusively under `data/rare-jewels/`:
    - `data/rare-jewels/tracked.json`
    - `data/rare-jewels/dataset.json`
    - `data/rare-jewels/sync-report.json`
    - `data/rare-jewels/sync-progress.json`
  - Shared read-only inputs remain at root: `data/config.json`, `data/currencies.json`, `data/weights.json` and `data/catalogue/*.json`.
  - Root `data/{tracked,dataset,sync-report,sync-progress}.json` remains byte-for-byte frozen while syncing `rare-jewels`. `packages/advisor` is untouched.
- **Why:** submodules reuse existing workspace tooling (`tsc -b`, Vitest projects, ESLint, `dependency-cruiser`) with zero extra package boilerplate while preserving strict file- and directory-level isolation.

### AD-45 — Shared pacer speedup to ~88% bucket-ceiling utilization (amends AD-8)

- **Binds:** E01, E03 (INV-7, OKR-1, CM-1)
- **Prevents:** the existing `spreadBeforeNext` formula stranding 50% of GGG's rate-limit budget (turning a 1,800–3,600 triple pass into a multi-day crawl, especially under the observed `300:21600` unauthenticated bucket) while also preventing bursts that trip `429` penalties.
- **Rule:**
  - In `packages/sync/src/trade/ledger.ts`, replace the pure remaining-capacity spread `(T / (H - used))` in `spreadBeforeNext` with a **target-utilization spread** parameterised by `TARGET_UTILIZATION = 0.88` (88% of each bucket's declared ceiling, leaving a 12% headroom cushion):
    - For each bucket `(limit.hits, limit.seconds)` with `used.hits < limit.hits`:
      - Let `cushionThreshold = Math.floor(limit.hits * TARGET_UTILIZATION)`.
      - When `limit.hits >= 2` and `used.hits < cushionThreshold`: target gap is `(limit.seconds * 1000) / (limit.hits * TARGET_UTILIZATION) - elapsedMs` (constant ~88% ceiling rate).
      - Otherwise (inside the final 12% headroom cushion, or for a tiny 1-hit bucket): fall back to the conservative remaining-slot spread `(limit.seconds * 1000) / (limit.hits - used.hits) - elapsedMs`, decelerating smoothly before `used.hits` can reach `limit.hits`.
    - When `used.hits >= limit.hits` or `used.penalty > 0`: `paceBeforeNext` enforces the exact full window or penalty wait unchanged.
  - Every bucket limit continues to come exclusively from live `X-Rate-Limit-*` headers (`test/no-hardcoded-rate-limits.test.ts` remains green; zero GGG limits hardcoded).
  - Cross-process `Retry-After` `notBefore` (`AD-7`, `AD-8`), `INVALID_REQUEST_THRESHOLD` (`AD-8`) and `AD-30` cookie downgrade reset remain untouched.
  - `evenIntervalMs` (first backoff after no answer) remains unchanged.
- **Why:** under the old formula, steady-state rate satisfies $1/r = T / (H - r T) \implies r = H / (2T)$ (50%). The piecewise 88% target + 12% deceleration cushion achieves ~1.76× throughput on steady long buckets (`300:21600` → ~44/hr, `600:21600` → ~88/hr, `1200:21600` → ~176/hr) while automatically throttling down if concurrent traffic on the IP consumes headroom on short buckets (`5:10`, `15:60`, `30:300`).

| Option | For | Against | Verdict |
| --- | --- | --- | --- |
| **Piecewise 88% steady pace + 12% deceleration cushion** | Exact ~1.76× speedup across any dynamic bucket; decelerates smoothly when external IP traffic eats into the last 12%; zero hardcoded GGG limits. | Slightly more branch logic in `spreadBeforeNext` (2 lines). | **Chosen** |
| Constant `T / (0.88 * H)` everywhere | Simplest formula. | Does not slow down when another process on the IP fills `used.hits` to `H - 1`, risking `429` on short buckets. | Rejected |
| Keep 50% equilibrium | Zero change. | 3,600 triples take ~144 h (6 days) unauth under `300:21600`, failing OKR-1. | Rejected |

### AD-46 — Profile-aware sync and Pi tick drift-guard coexistence (amends AD-3, AD-7, AD-12)

- **Binds:** E01, E03 (INV-13, INV-14, OKR-4)
- **Prevents:** two sync sessions racing on one IP rate budget; a rare-jewels sync accidentally touching frozen root crafting-base files; or `ops/pi/tick.sh`'s drift guard aborting on `data/rare-jewels/*`.
- **Rule:**
  - **Profile selection:** `POE_SYNC_PROFILE` (read at the `sync` / `sync:batch` / `sync:dry` shell edge from env or `.env`) accepts `'crafting-bases'` (default when unset or blank) or `'rare-jewels'`. Any other value is refused at startup with exit code `1` before acquiring the lock or issuing a request.
  - **Path table per profile:**

    | Artifact | `crafting-bases` | `rare-jewels` |
    | --- | --- | --- |
    | Tracked list (read-only) | `data/tracked.json` | `data/rare-jewels/tracked.json` |
    | Dataset (sync-owned) | `data/dataset.json` | `data/rare-jewels/dataset.json` |
    | Sync report (sync-owned) | `data/sync-report.json` | `data/rare-jewels/sync-report.json` |
    | Sync progress (sync-owned, internal) | `data/sync-progress.json` | `data/rare-jewels/sync-progress.json` |
    | Lock (shared) | `data/sync.lock` | `data/sync.lock` |
    | Shared read-only inputs | `data/config.json`, `data/currencies.json`, `data/weights.json`, `data/catalogue/*.json` | same |

  - **Cross-file gate under `rare-jewels`:** `rare-jewels` does not run crafting-base tier-containment or EV coverage checks; its run-start offline gates validate `data/rare-jewels/tracked.json` against `data/catalogue/stats.json` (marking missing stats `unresolvable` per `AD-9`) and `data/weights.json` (verifying `Ruby`/`Emerald`/`Sapphire` pool membership, `GM-15` and `GM-16` when `weights.json` is present), followed by the `AD-19` league gate.
  - **Pi tick ownership (`ops/pi/tick.sh`):** `OWNED` expands to cover both profiles' sync files plus `data/currencies.json`:
    - `data/dataset.json`, `data/sync-progress.json`, `data/sync-report.json`,
    - `data/rare-jewels/dataset.json`, `data/rare-jewels/sync-progress.json`, `data/rare-jewels/sync-report.json`,
    - `data/currencies.json`.
    `commit_owned` stages only owned paths that exist on disk (`git add -- <existing owned>`), so when `POE_SYNC_PROFILE=rare-jewels` is active, frozen root `data/*.json` files have zero diff and stay untouched, while any stray path outside `OWNED` still exits `3`.
  - **Zero systemd unit duplication:** `ops/pi/poe-sync.service` continues running `node --env-file-if-exists=.env packages/sync/src/sync.ts`; switching profiles on the Pi is one `.env` line (`POE_SYNC_PROFILE=rare-jewels`) plus `sudo systemctl restart poe-sync`.
- **Why:** one lock, one service, one tick and one `.env` switch keep Pi operations trivial and make switching back to `crafting-bases` reversible in 10 seconds.

### AD-47 — Curated Archetype and deduplicated 3-mod tracked schema

- **Binds:** E02, E03, E04, E05 (INV-1, INV-2, INV-3, INV-4)
- **Prevents:** duplicate pricing of the same triple across overlapping builds; disallowed jewel types (`Diamond`, `Time-Lost_*`) sneaking into the workload; or UI archetype tags drifting from the tracked entries.
- **Rule:**
  - `packages/contracts/src/rare-jewels/` defines the single Zod source of truth for `data/rare-jewels/tracked.json` (`schemaVersion: "1.0.0"`):
    - `RareJewelTypeSchema = z.enum(['Ruby', 'Emerald', 'Sapphire'])` (INV-1).
    - `RareJewelArchetypeSchema`: `{ id: string, name: string, jewelType: RareJewelType, summary: string, prefixStatIds: string[], suffixStatIds: string[] }`.
    - `RareJewelTrackedEntrySchema`:
      ```text
      {
        kind: 'rare-jewel-3mod',
        jewelType: 'Ruby' | 'Emerald' | 'Sapphire',
        split: '2P+1S' | '1P+2S',
        statIds: [string, string, string],     // strictly 3 distinct explicit statIds, sorted lexicographically
        archetypeTags: string[],               // sorted, deduplicated ids referencing archetypes[]
        status: 'active' | 'pinned' | 'pruned',
        pruneReason?: string                   // required iff status === 'pruned'
      }
      ```
  - **Canonical key:** `rareJewelCanonicalKey(entry)` serialises `["rare-jewel-3mod", jewelType, statIds[0], statIds[1], statIds[2]]` using UTF-8 code-unit sort on `statIds` (matching the price checker's *Consistency Conventions*). `archetypeTags` and `status` are never part of the key, so re-tagging or pinning never orphans price history in `data/rare-jewels/dataset.json`.
  - **Load-time invariants:** the envelope schema refuses duplicate canonical keys, refuses `archetypeTags` naming an unknown archetype id, and enforces `statIds` strict lexicographical ordering.
  - **Dataset, report and progress envelopes:** `data/rare-jewels/{dataset,sync-report,sync-progress}.json` reuse the existing `contracts` `DatasetFileSchema`, `SyncReportFileSchema` (with `coverage` / `rankableClassCount` omitted or zero-safe per rare-jewels profile) and `SyncProgressFileSchema`, keyed by `rareJewelCanonicalKey`.
  - **Offline validation CLI (`pnpm rare-jewels:check`):** validates `data/rare-jewels/tracked.json` against `data/catalogue/stats.json` and `data/weights.json` (confirming every `statId` belongs to the named `jewelType`'s prefix/suffix pool, matches `split`, obeys `GM-15` distinct `modGroup` and `GM-16` blocking tags, and stays within the target search budget).
- **Why:** reusing the existing dataset/progress/report envelopes means `sync` rotation, `AD-9` four-state pricing, `AD-19` league checks and `AD-20` Divine normalisation work with minimal new plumbing.

### AD-48 — Exact-3-mod uncorrupted rare jewel `trade2` search body

- **Binds:** E03 (INV-5, INV-6, INV-8, GM-68, GM-69)
- **Prevents:** 4-mod jewels or corrupted jewels contaminating 3-mod prices; or hand-written mocks diverging from live `trade2` responses.
- **Rule:**
  - Pure builder `buildRareJewelSearchBody(entry)` in `packages/sync/src/rare-jewels/search-body.ts` emits deterministic key order:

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

  - Uses `"value": {}` for unbounded explicit rolls (`GM-68`), `pseudo.pseudo_number_of_affix_mods: { min: 3, max: 3 }` for exact 3 affixes (`GM-69`) and omits any listing currency filter (`GM-65`).
  - Pricing reuses `AD-16` and `AD-20` verbatim: one search + up to one fetch (`FETCH_LIMIT = 10`) through the governed `TradeClient` (`AD-8`, `AD-30`), Divine normalisation via `data/currencies.json`, ascending sort over normalised values (`GM-35`), rounded mean of the cheapest two listings to 4 decimal places (`Consistency Conventions`), and `AD-9` four-state recording (`priced`, `no-listings`, `not-yet-synced`, `unresolvable`).
  - Individual roll magnitudes inside `T1` are discarded in v1 (`OQ-52`).
  - Offline tests run strictly against committed live captures (`fixtures/trade-rare-jewel-exact3-search.json` and `fixtures/trade-rare-jewel-exact3-fetch.json`, named outside `trade-(search|fetch)-<digest>.json` so crafting-base `pnpm fixtures:record` never deletes them) with zero network (`AD-13`).
- **Why:** live verification on 2026-12-30 proved `pseudo_number_of_affix_mods: { min: 3, max: 3 }` filters 2,835 unconstrained rare Sapphire listings down to the exact 49 3-mod listings natively (`GM-69`), keeping request cost at 1 search + 1 fetch per triple with zero client-side over-fetching.

### AD-49 — Pure read-time valuation core (leaderboard, synergy and 4-mod inference)

- **Binds:** E04, E05 (INV-9, INV-10, INV-11, INV-12, OQ-48, OQ-50)
- **Prevents:** precomputed stale rankings in `dataset.json` (`AD-4`); fake 4-mod jackpots made of 3 good mods + 1 dead mod; invented jewel spawn weights (`GM-66`); or cross-league price leakage (`AD-19`).
- **Rule:**
  - `packages/core/src/rare-jewels/` is 100% pure (`AD-1`), imports only `@poe/contracts`, never computes Regal/Exalt EV, and never reads `ModifierWeight.weight` (uses `weights.json` exclusively for `(slot, modGroup, addsTags, blockedByTags)` pool metadata when checking `GM-15`/`GM-16` quadruple validity).
  - **Active-league gate (INV-12):** an entry's observation counts iff `entry.status !== 'pruned'`, `price.state === 'priced'`, `price.observation.league === activeLeague`, and `price.observation.priceDivine > 0`.
  - **Derivation 1 — `rankRareJewels` (3-Mod Leaderboard):**
    - Filters active-league `priced` entries by `jewelType` (`All | Ruby | Emerald | Sapphire`), `archetypeTags` (empty = all; non-empty = match any/all per filter option), required `statIds` (entry contains every selected statId), and `priceDivine >= threshold`.
    - Sorts by `priceDivine` desc, `sampleSize` desc, `entryKey` UTF-8 asc.
    - Returns separate status counts and inspectable rows for `no-listings`, `not-yet-synced`, `other-league` and `unresolvable` (`AD-9`) plus `AD-10` sample/age trust marks.
  - **Derivation 2 — `summariseModSynergy` (Mod-Synergy Summary, closes `OQ-50`):**
    - Scoped to active `jewelType` and `archetypeTags` filters against `threshold`.
    - **1-mod anchors:** for each `statId` appearing in scoped non-pruned triples, computes `qualifyingCount` (priced `>= threshold`), `pricedCount`, `hitRate = qualifyingCount / pricedCount`, `medianDivine` and `maxDivine` over qualifying triples.
    - **2-mod pair anchors:** for each unordered pair `{a, b}` (`a < b`) co-occurring in at least one scoped non-pruned triple, computes the same metrics plus `topCompletions` (top third modifiers ordered by triple `priceDivine` desc).
    - Supports sort modes `'median'` (default: `medianDivine` desc among anchors with `qualifyingCount >= MIN_SUPPORT`, followed by below-support anchors) and `'count'` (`qualifyingCount` desc, tie-break `medianDivine` desc). `MIN_SUPPORT` is `2` for 1-mod anchors and `2` for 2-mod pair anchors `[ASSUMPTION: A-2]`.
  - **Derivation 3 — `inferFourModJackpots` (4-Mod Jackpot Inference, closes `OQ-48`):**
    - Groups active (non-pruned) tracked triples by `jewelType` and builds an `O(1)` lookup `Map<entryKey, DatasetEntry>`.
    - Enumerates every valid `2P+2S` quadruple $Q = \{p_1, p_2, s_1, s_2\}$ on each `jewelType` whose 4 constituent triples all exist in the tracked list (generated cleanly by intersecting tracked `2P+1S` pairs sharing `{p_1, p_2}` with tracked `1P+2S` pairs sharing `{s_1, s_2}`, enforcing `GM-15` distinct `modGroup` and `GM-16` blocking tags).
    - For **`4/4` priced** constituents with positive Divine prices $(v_1, v_2, v_3, v_4)$:
      - `vMin = Math.min(v1, v2, v3, v4)`, `vMax = Math.max(v1, v2, v3, v4)`,
      - `geoMean = (v1 * v2 * v3 * v4) ** 0.25`,
      - **Synergy-Adjusted Jackpot Score:** `jackpotScoreDivine = Math.sqrt(vMin * geoMean)` (homogeneous of degree 1 in Divines),
      - **Coherence Ratio:** `coherenceRatio = vMin / vMax` in `(0, 1]`,
      - **Per-Mod Leave-One-Out Lift:** for each $m \in \{p_1, p_2, s_1, s_2\}$, `lift[m] = ((prod_{T containing m} v_T) ** (1/3)) / v_{-m}`.
    - For **`3/4` scarce-subset** quadruples (3 constituents `priced`, 1 constituent `no-listings`, exposed only when the caller enables the `includeScarceThreeOfFour` toggle): computes `vMin`, `vMax`, `geoMean = (v1 * v2 * v3) ** (1/3)`, `jackpotScoreDivine = Math.sqrt(vMin * geoMean)` and `coherenceRatio = vMin / vMax` over the 3 priced constituents without treating the unlisted constituent as `0` (INV-8), marks `coverage: 3`, and leaves `lift` `undefined` for modifiers whose leave-one-out triple is unlisted.
    - Every emitted row carries `inferred: true`, `coverage: 3 | 4`, `archetypeTags` (intersection, or union tagged as inferred when intersection is empty), and all four constituent details (`entryKey`, `statIds`, `priceState`, `lastSearchId`, `lastSearchLeague`).
    - Default ordering: `coverage` desc (`4/4` before `3/4` when toggle is on), `jackpotScoreDivine` desc, `coherenceRatio` desc, canonical quadruple key UTF-8 asc.
  - **Read-time budget:** all three derivations combined over 3,600 triples must execute in under 100 ms (`AD-24`, `NFR-6`).
- **Why:** $J(Q) = \sqrt{v_{\min} \cdot G(Q)}$ stays in Divine units, rewards both high overall level ($G(Q)$) and floor strength ($v_{\min}$), while $B(Q)$ and $\text{lift}(m)$ expose any dead fourth modifier at a glance — all from already-synced 3-mod prices at zero extra API cost.

### AD-50 — Static Pages delivery of isolated rare-jewels artifacts (amends AD-24)

- **Binds:** E05 (INV-15, INV-16)
- **Prevents:** `tools/prune-pages.mjs` stripping `dist/rare-jewels/*.json` during `pnpm build`, or accidentally publishing `sync-progress.json` or `data/currencies.json`.
- **Rule:**
  - Extend `tools/prune-pages.mjs`'s `ALLOWLIST` with three isolated entries beside the seven root entries:
    - `{ path: 'rare-jewels/tracked.json', required: false }` (absent-tolerable until seeded; once present, validated on lazy load),
    - `{ path: 'rare-jewels/dataset.json', required: false }`,
    - `{ path: 'rare-jewels/sync-report.json', required: false }`.
  - Never allowlist `rare-jewels/sync-progress.json`.
  - Keep all seven root `ALLOWLIST` entries identical so Crafting Bases and `packages/advisor` (`AD-36`) see zero change (`test/prune-pages.test.ts` pins both sets).
- **Why:** `packages/web/vite.config.ts` already copies `data/` as `publicDir`; extending `ALLOWLIST` publishes the isolated rare-jewels files cleanly with zero Vite config edits.

### AD-51 — Lazy-loaded `Rare Jewels` web mode (`?mode=rare-jewels`) sharing Rarity Dark theme

- **Binds:** E05 (INV-10, INV-15, INV-16, OQ-51)
- **Prevents:** bloating the Crafting Bases initial JS bundle or adding network fetches when the player only uses Crafting Bases; or breaking static GitHub Pages direct links under Vite's `appType: 'mpa'`.
- **Rule:**
  - **URL routing (closes `OQ-51`):** top-level mode reads `new URLSearchParams(window.location.search).get('mode')`: `'rare-jewels'` opens Rare Jewels mode; absent or `'crafting-bases'` opens Crafting Bases mode. Switching mode updates the query parameter via `window.history.replaceState` (or `pushState`) without reloading the page. Works identically on `localhost:5173` (`appType: 'mpa'`) and GitHub Pages (`base: './'`).
  - **Lazy code and data isolation (INV-16):** `packages/web/src/App.tsx` lazy-loads `RareJewelsApp` via `React.lazy(() => import('./rare-jewels/RareJewelsApp'))`. Rare-jewel artifact fetching (`rare-jewels/tracked.json`, `rare-jewels/dataset.json`, `rare-jewels/sync-report.json`, plus shared `config.json`, `catalogue/stats.json` and optional `weights.json`) starts **only** when `RareJewelsApp` mounts. Opening Crafting Bases issues zero rare-jewels requests and loads zero rare-jewels chunks.
  - **Theme reuse (`DESIGN.md`):** shares the existing Mantine v9 Rarity Dark theme tokens (`ground`, `surface`, `accent`, trust marks). Any new `rarity-rare` colour token (PoE 2 rare gold/yellow) is added once to `DESIGN.md` and `packages/web/src/theme/`. Colour alone never carries trust marks or inferred-vs-live distinctions (`NFR-10`, INV-10).
  - **Outbound trade links:** follow `AD-24`'s exact rule (`/trade2/search/poe2/:encodedLeague/:lastSearchId` whenever `lastSearchId` is present, `lastSearchLeague === activeLeague` and entry is not `pruned`).
  - **Three sub-views inside `RareJewelsApp`:**
    1. *3-Mod Leaderboard* (with Jewel Type, Archetype tag, modifier search and Divine Payout Threshold controls + secondary status group),
    2. *Mod-Synergy Summary* (1-mod and 2-mod anchor tables with `medianDivine` / `qualifyingCount` sort toggle),
    3. *4-Mod Jackpot Inference* (`4/4` default with explicit *Inferred from 3-mod prices* badge, $J(Q)$, $B(Q)$, constituent drill-down showing per-mod $\text{lift}(m)$ and trade links, plus separate `3/4` scarce-subset toggle).
- **Why:** query-param routing + `React.lazy` gives zero-cost coexistence on GitHub Pages without touching `vite.config.ts` or adding a client router dependency.

### AD-52 — Offline TypeSafe Jev (`jev-1.16.0`) curation boundary (`pnpm jewels:curate`)

- **Binds:** E02 (INV-1, INV-2, INV-3, INV-4, INV-17)
- **Prevents:** incoherent cross-archetype triples wasting Pi search budget; brittle keyword heuristics for multi-build tagging; or AI API keys and nondeterministic calls leaking into runtime packages or the Pi.
- **Rule:**
  - **Location and script:** lives exclusively in `tools/jewels-curate/`, invoked by the operator via `pnpm jewels:curate` (reading `TYPESAFE_API_KEY` from the local environment; refuses loudly with exit code `1` if unset). No runtime package (`packages/contracts`, `packages/core`, `packages/sync`, `packages/web`, `packages/advisor`) may import `tools/jewels-curate/` or any TypeSafe client — enforced by `dependency-cruiser` (`AD-1`, `INV-17`).
  - **Model pin:** targets TypeSafe System One **`jev-1.16.0`** over TypeSafe's HTTP API through an injectable `HttpPort` (matching `AD-1`/`AD-13` so every unit test runs offline against deterministic fake responses with zero live API calls in `pnpm check`).
  - **Candidate generation first (code, deterministic):** reads curated per-jewel prefix/suffix seed pools and patch 1.0 `poe.ninja` build-archetype summaries from `tools/jewels-curate/pools.json`, enumerates all valid `2P+1S` and `1P+2S` candidate triples for `Ruby`, `Emerald` and `Sapphire` obeying `GM-15` (`modGroup` exclusion) and `GM-16` (blocking tags) against `data/weights.json` and `data/catalogue/stats.json`.
  - **Bundled `Noul` judgments per candidate triple (one request per triple, shared state):**
    - Structured `state` carries human-readable modifier texts (never raw stat ids alone), `jewelType`, `split`, and the compact patch 1.0 `poe.ninja` archetype summary for that `jewelType`.
    - Bundled atomic `Noul` questions in one request (all wording and concrete `true`/`false` criteria live in one auditable module `tools/jewels-curate/questions.ts`):
      1. `build_coherent`: all three modifiers benefit a single coherent patch 1.0 build setup (concrete `false` criterion names clashes such as Spell Damage + Attack Leech, or Chaos Inoculation Energy Shield + Life Regeneration).
      2. `mechanics_compatible`: the three modifiers do not conflict across weapon class, skill type or ailment mechanics outside `GM-15` `modGroup` exclusions.
      3. `tag_<archetypeId>` (one separate `Noul` per UI archetype of that `jewelType`, never a `Choice`, so multi-build triples can hold multiple tags).
  - **Deterministic truth-table decision in code:**
    - `KEEP_THRESHOLD = 0.7`, `DROP_THRESHOLD = 0.3`, `TAG_THRESHOLD = 0.65` `[ASSUMPTION: A-3]` (starting bands per TypeSafe craft; audited and tuned on representative + hard + negative cases before freezing `data/rare-jewels/tracked.json`).
    - Hard-keep overrides (`overrides.keep`) force-include specific canonical keys regardless of Jev score; hard-drop overrides (`overrides.drop`) force-exclude; both are committed beside `pools.json` so every override is visible in git.
    - Candidates landing in the unresolved band (`0.3 <= p <= 0.7` on coherence or compatibility) are written to a local review report (never silently guessed) and follow an explicit configurable default (`--unresolved=drop|keep`, default `drop` to protect search budget).
    - Any HTTP error or timeout from `api.typesafe.ai` aborts the command with a non-zero exit code (or retries transient 5xx/429 with bounded backoff, then aborts) and never converts a failed call into a `false` judgment.
  - **Output:** writes valid, sorted, deduplicated `data/rare-jewels/tracked.json` (`AD-47`) with UTF-8 no-BOM, LF, 2-space JSON and trailing newline, ready for `pnpm rare-jewels:check` and operator git review.
- **Why:** separates programmable common sense (Jev `Noul` judgments on build coherence and multi-label archetype fit) from auditable policy (deterministic code truth tables + git-reviewed static JSON), keeping the entire runtime product 100% static, deterministic and free of AI keys.

## Consistency conventions

| Concern | Convention |
| --- | --- |
| Inherited | Every row of the price checker spine's *Consistency Conventions* holds in `rare-jewels/`: Zod schemas in `contracts`, 4-decimal Divine rounding in `sync` once, UTF-8 no-BOM LF 2-space JSON with trailing newline, ISO-8601 UTC persisted timestamps, passed-in clock in `core`, and typed error returns. |
| Files & barrels | kebab-case under `packages/{contracts,core,sync,web}/src/rare-jewels/` and `tools/jewels-curate/`. Zero nested `index.ts` barrels (`test/directory-structure.test.ts`). |
| Canonical keys | `["rare-jewel-3mod", jewelType, statId0, statId1, statId2]` with UTF-8 code-unit sorted `statIds`. Never includes `archetypeTags`, `status` or `lastSearchId`. |
| Fixtures | Real live captures under `fixtures/trade-rare-jewel-*.json`, stripped via `stripPersonalIdentifiers`, named outside `^trade-(search\|fetch)-[0-9a-f]+\.json$`. |
| Jev isolation | All Jev question text, criteria, thresholds and truth-table logic stay in `tools/jewels-curate/`; tests use a fake `HttpPort` and never call `api.typesafe.ai`. |

## Stack

Inherits the price checker spine's exact stack verbatim: Node 24.21.0, TypeScript 6.0.3, pnpm 12.5.1, React 19.3.0, Vite 8.3.0, Mantine 9.6.1, Zod 4.6.5, Vitest 5.0.1, ESLint, dependency-cruiser 18.4.0.

Adds for offline curation (`tools/jewels-curate/` only):

| Name | Version / Target | Notes |
| --- | --- | --- |
| TypeSafe System One API (`jev-1.16.0`) | HTTP API (`api.typesafe.ai`), native Node 24 `fetch` behind `HttpPort` | Zero extra npm runtime dependency required; offline CLI only (`AD-52`), never installed or called on Pi or in browser. |

## Structural seed and operations

**Deployment.**
- **Pi sync host:** unchanged systemd unit (`ops/pi/poe-sync.service`). Operator sets `POE_SYNC_PROFILE=rare-jewels` in `.env` and restarts `poe-sync`. `ops/pi/tick.sh` runs every 4 h, refreshes `data/currencies.json`, commits changed files in `OWNED` (`data/rare-jewels/{dataset,sync-progress,sync-report}.json` + `data/currencies.json`) while leaving frozen root `data/*.json` untouched, rebases and pushes to `master`.
- **GitHub Pages:** existing `deploy.yml` runs `pnpm check` and `pnpm build` (`vite build` + `tools/prune-pages.mjs`), publishing both the frozen root crafting-base artifacts and the isolated `rare-jewels/*.json` artifacts in one static site.

**Directory scaffold.**

```text
data/
  rare-jewels/
    tracked.json              # static curated workload + archetypeTags (AD-47, AD-52)
    dataset.json              # sync-owned 3-mod price observations (AD-46, AD-48)
    sync-report.json          # sync-owned chunk report (AD-46)
    sync-progress.json        # sync-owned internal cursor/notBefore (not published)
packages/
  contracts/src/rare-jewels/  # RareJewelType, Archetype, RareJewelTrackedEntry, canonicalKey
  core/src/rare-jewels/       # rankRareJewels, summariseModSynergy, inferFourModJackpots
  sync/src/rare-jewels/       # buildRareJewelSearchBody, profile paths, rare-jewel pricing step
  web/src/rare-jewels/        # lazy-loaded RareJewelsApp, loaders, 3 sub-views
tools/
  jewels-curate/              # offline pnpm jewels:curate (Jev jev-1.16.0 + truth table, AD-52)
```

**Entities (names and relationships).**

```mermaid
erDiagram
  Archetype ||--o{ RareJewelTrackedEntry : "tags via archetypeTags"
  RareJewelTrackedEntry ||--|| DatasetEntry : "keyed by rareJewelCanonicalKey"
  DatasetEntry ||--o| PriceObservation : "when priced"
  RareJewelTrackedEntry }o--o{ SynergyAnchor : "aggregates 1-mod & 2-mod at read time"
  RareJewelTrackedEntry }o--o{ InferredJackpot : "4 constituents form 2P+2S at read time"
```

**Operational envelope.**

| Concern | Bound |
| --- | --- |
| Search workload | ~1,800–3,600 deduplicated active `Ruby`/`Emerald`/`Sapphire` triples (`AD-47`) |
| Full-pass time at ~88% pacer (`AD-45`) | ~10–20.5 h (`1200:21600`), ~20.5–41 h (`600:21600`), ~41–82 h (`300:21600` unauth) |
| Artifact size on Pages | `rare-jewels/tracked.json` + `dataset.json` ~1.5–3 MB uncompressed (~150–300 KB gzip), fetched lazily only in Rare Jewels mode (`AD-51`) |
| Read-time budget | `< 100 ms` total for leaderboard + synergy + 4-mod inference over 3,600 triples (`AD-49`) |
| Offline Jev curation cost | One bundled request per candidate triple during operator curation passes only; zero ongoing runtime spend (`AD-52`) |

## Contract index

| Contract | Status | Owning epic | Canonical path |
| --- | --- | --- | --- |
| `spreadBeforeNext` ~88% utilization pacer | proposed (`AD-45`) | E01 | `packages/sync/src/trade/ledger.ts` |
| `SyncProfile` (`'crafting-bases' \| 'rare-jewels'`) & profile path map | proposed (`AD-46`) | E01 | `packages/sync/src/rare-jewels/sync-profile.ts` |
| `RareJewelTrackedFile`, `RareJewelArchetype`, `RareJewelTrackedEntry`, `rareJewelCanonicalKey` | proposed (`AD-47`) | E02 | `packages/contracts/src/rare-jewels/` |
| Offline Jev curation question set & truth table | proposed (`AD-52`) | E02 | `tools/jewels-curate/` |
| `buildRareJewelSearchBody` & rare-jewels pricing step | proposed (`AD-48`) | E03 | `packages/sync/src/rare-jewels/` |
| `rankRareJewels`, `summariseModSynergy`, `inferFourModJackpots` | proposed (`AD-49`) | E04 | `packages/core/src/rare-jewels/` |
| Rare-jewels Pages `ALLOWLIST` & lazy `RareJewelsApp` loader | proposed (`AD-50`, `AD-51`) | E05 | `tools/prune-pages.mjs`, `packages/web/src/rare-jewels/` |

## Capability map

| Epic | Capability | Lives in | Governed by |
| --- | --- | --- | --- |
| E01 — Pacer & profile plumbing | CAP-1 | `sync/trade/ledger.ts`, `sync/rare-jewels/`, `ops/pi/tick.sh` | AD-45, AD-46 |
| E02 — Contracts & offline Jev curation | CAP-2 | `contracts/src/rare-jewels/`, `tools/jewels-curate/`, `data/rare-jewels/tracked.json` | AD-44, AD-47, AD-52 |
| E03 — Exact-3-mod live sync | CAP-3 | `sync/src/rare-jewels/`, `fixtures/trade-rare-jewel-exact3-*.json` | AD-44, AD-46, AD-48 |
| E04 — Pure valuation core | CAP-4, CAP-5 | `core/src/rare-jewels/` | AD-44, AD-49 |
| E05 — Lazy Rare Jewels web mode | CAP-6 | `tools/prune-pages.mjs`, `web/src/App.tsx`, `web/src/rare-jewels/` | AD-44, AD-50, AD-51 |

## Cross-initiative changes to the price checker

Applied cleanly in `ARCHITECTURE-SPINE.md` revision 61 and `prd.md` revision 50.

| Change | Where it lives now | Code still to follow |
| --- | --- | --- |
| `rare-jewels/` submodules obey the one-way graph and `AD-52` offline AI fence | `AD-1`, spine revision 61 | E02: `.dependency-cruiser.mjs` rule forbidding `tools/jewels-curate/` imports in `packages/` |
| `data/rare-jewels/` isolated artifacts and `pnpm jewels:curate` writer recorded | `AD-3`, spine revision 61 | E01, E02, E03 |
| `spreadBeforeNext` ~88% utilization target cited | `AD-8`, spine revision 61 | E01: `packages/sync/src/trade/ledger.ts` + tests |
| `data/rare-jewels/tracked.json` noted as mutually exclusive profile workload | `AD-12`, spine revision 61 | E01, E03 |
| Three isolated `rare-jewels/` artifacts lazy-fetched on mode switch | `AD-24`, spine revision 61 | E05: `tools/prune-pages.mjs` + `packages/web` |
| `AD-44` to `AD-52` allocated to this spine; next price-checker AD starts at `AD-53` | *Retired AD map*, spine revision 61 | none |
| §2.2 and §6 rare-item scope bullets cite the Rare Jewels PRD | `prd.md` revision 50 | none |

## Explicitly deferred decisions

| Deferred | Owner | Revisit when |
| --- | --- | --- |
| Rare-jewel clipboard lookup in `packages/advisor` | PRD *Later* | Manual stash review becomes a bottleneck after E05 |
| Historical price trend charts across git snapshots | PRD *Later* | Owner wants week-over-week movement beyond git log |
| Roll-magnitude tracking inside `T1` (`OQ-52`) | PRD *Owner decisions* | High-roll vs low-roll spreads materially mislead leaderboard prices |
| Automatic `poe.ninja` scraper feeding `tools/jewels-curate/pools.json` | E02 operator workflow | Manual pool refresh at league start feels repetitive |

## Assumptions

- **A-1 — Search bucket dominates full-pass cycle time.** Fetching up to 10 listings uses `trade-fetch-request-limit`, whose observed unauthenticated 6 h bucket (`1000:21600`, 166/hr) is more than 3× wider than `trade-search-request-limit` (`300:21600`, 50/hr).
- **A-2 — `MIN_SUPPORT = 2` for Mod-Synergy default median sort (`AD-49`).** Prevents a single lucky 1-of-1 triple from taking rank 1 over a modifier anchoring eight 3-divine triples; tunable as one named constant in `core`.
- **A-3 — Initial Jev `Noul` thresholds (`0.7` / `0.3` coherence, `0.65` tag) (`AD-52`).** Starting calibration per TypeSafe craft; verified against representative, hard and negative triples in E02 before committing `data/rare-jewels/tracked.json`.
- **A-4 — `weights.json` pool metadata remains complete for `Ruby`, `Emerald` and `Sapphire`.** Needed only for `GM-15`/`GM-16` structural checks; never for spawn weights (`GM-66`).
- **A-5 — `3/4` scarce-subset quadruples exclude `not-yet-synced` / `unresolvable` fourth constituents.** Only `no-listings` qualifies as scarce-subset so a mid-pass partial sync does not manufacture noisy `3/4` entries.

## Open questions

- **Closed on 2026-12-30:** `OQ-48` (`4/4` default + `3/4` scarce toggle, $J(Q)$ / $B(Q)$ / $\text{lift}(m)$ in `AD-49`), `OQ-50` (`medianDivine` default with `qualifyingCount` toggle in `AD-49`/`AD-51`), `OQ-51` (`?mode=rare-jewels` query param in `AD-51`), `OQ-52` (price-only v1 in `AD-48`).
- **Open (operational Pi check, non-blocking for E01/E02 implementation):**
  - **OQ-49 — Live patch 1.0 `POESESSID` 6 h search bucket on Pi.** Operator verifies the authenticated `x-rate-limit-account` ceiling via `pnpm sync:auth-status` and the Pi journal before expanding curated triples above ~3,600.
