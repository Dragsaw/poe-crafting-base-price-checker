---
title: "Rare jewels price intelligence"
template: prd
version: 1.0.0
status: final
created: "2026-12-30"
updated: "2026-12-30"
sources:
  - docs/initiative-rare-jewels/forge-rare-jewels/forge-rare-jewels.md
  - docs/domain/game-mechanics.md (GM-15, GM-16, GM-22, GM-35, GM-38, GM-39, GM-40, GM-65, GM-66, GM-67, GM-68, GM-69)
  - fixtures/trade-rare-jewel-exact3-search.json
  - fixtures/trade-rare-jewel-exact3-fetch.json
  - docs/prds/prd-poe-crafting-base-price-checker-2026-09-12/prd.md (§3, FR-9 to FR-12, FR-15, FR-20, FR-31, FR-33)
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md (AD-1, AD-3, AD-4, AD-7, AD-8, AD-9, AD-10, AD-12, AD-13, AD-15, AD-16, AD-19, AD-20, AD-24, AD-30)
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md (AD-44 to AD-52)
  - ops/pi/README.md
  - PRODUCT.md
depends_on:
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md (shared pacer speedup in AD-8/AD-45; coexistence snapshot isolation in AD-3/AD-46 and AD-24/AD-50)
---

# PRD: Rare jewels price intelligence

## Table of Contents

- [Problem and users](#problem-and-users): pricing 3-mod jewels, mod synergy and 4-mod jackpots from curated archetypes
- [OKRs](#okrs): full-pass freshness, curated signal yield, pre-session lookup time, zero coexistence regression
- [Scope and non-goals](#scope-and-non-goals): Ruby, Emerald, Sapphire only; offline Jev curation; no EV, no market-scan seeding, no Diamond or Time-Lost
- [Invariants](#invariants): scope, offline curation boundary, query semantics, valuation honesty, coexistence
- [Shared nouns and seams](#shared-nouns-and-seams): Jewel Type, Archetype, Jewel Triple, Synergy Anchor, Inferred Jackpot, Sync Profile
- [Valuation and query rules](#valuation-and-query-rules): offline curation, exact-3-mod queries, sync budget, leaderboard, synergy summary, 4-mod inference
- [Journeys](#journeys): pre-session scan, 1- and 2-mod synergy check, 4-mod jackpot hunt, offline Jev curation pass, profile switch
- [Capabilities Matrix](#capabilities-matrix)
- [Epic map](#epic-map): E01 to E05
- [Deferred decisions and risks](#deferred-decisions-and-risks): operational check OQ-49 and risks R-19 to R-24
- [Owner decisions](#owner-decisions): locked decisions and closed OQ-48, OQ-50 to OQ-52

## Problem and users

**Readers and inputs.** This document is for the agents that architect, slice and build Rare Jewels price intelligence. Its main input is the [hardened forge](../forge-rare-jewels/forge-rare-jewels.md) and the 2026-12-30 live `trade2` verification spike (`GM-68`, `GM-69`). Rare Jewels is a separate initiative beside the [crafting-base price checker PRD](../../prds/prd-poe-crafting-base-price-checker-2026-09-12/prd.md), which stays scoped to normal and magic crafting bases. Game facts are cited by `GM-n` from [game-mechanics.md](../../domain/game-mechanics.md). System mechanisms, schemas, file layouts and wire shapes live in the [architecture spine](../arch-spine-rare-jewels/arch-spine-rare-jewels.md) (`AD-44` to `AD-52`) and the price checker's [architecture spine](../../architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md).

**The problem.** Endgame Path of Exile 2 players accumulate hundreds of `Ruby`, `Emerald` and `Sapphire` jewels. Because every jewel modifier has a single tier (`GM-66`) and Regal and Exalted Orbs cost little compared to multi-divine jewel sales, the real bottleneck is market knowledge rather than crafting odds:

1. Which exact 3-modifier rare jewels (`2P+1S` or `1P+2S`, `GM-67`) actually sell above the player's payout threshold?
2. Which single modifiers and 2-modifier pairs consistently anchor valuable 3-modifier outcomes, making a 1-mod or 2-mod jewel worth slamming?
3. Which 4-modifier `2P+2S` jackpots combine four mutually synergistic modifiers whose constituent 3-modifier subsets all hold value rather than hiding a dead fourth modifier?

Checking combinations by hand on the trade site is slow, and top-down market scans of 1–2+ divine listings fail because dump-tab pricing floods the upper tiers with irrational asking prices. At the same time, naive Cartesian expansion of curated modifier pools produces thousands of incoherent cross-build triples (such as Spell Damage with Attack Leech, or Chaos Inoculation Energy Shield with Life Regeneration) that waste rate-limited search budget. Every league reset wipes out learned market knowledge (`GM-38`).

**What this is.** A curated rare-jewel price intelligence mode inside the existing static web app, fed by the existing governed background sync on the Raspberry Pi. An offline operator curation step filters candidate `2P+1S` and `1P+2S` triples for build coherence and attaches multi-label archetype tags, committing a static deduplicated tracked list of roughly 1,800 to 3,600 uncorrupted rare `Ruby`, `Emerald` and `Sapphire` triples. The Pi prices those exact 3-mod triples, and the browser derives three pure read-time views: a **3-Mod Price Leaderboard**, a **Mod-Synergy Summary** and a **4-Mod Jackpot Inference** view. Crafting EV is deliberately absent, which eliminates any dependency on poe2db's absent jewel spawn weights (`GM-66`).

**Who it serves.** The owner alone, matching the crafting-base price checker (price checker PRD §2.2). No multi-user accounts, no public growth goal and no server backend (`AD-15`).

## OKRs

**Objective 1 — Replace jewel price memorisation with curated, current market intelligence.**

| Id | Measure | Today | Passable | Good | Excellent | How measured, when read | Epics |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **OKR-1 — Full-pass refresh time** | Wall-clock time to price every active deduplicated triple in the curated workload (1,800–3,600 triples) | none | 48 h with cookie (96 h unauth) | 24 h with cookie (60 h unauth) | 16 h with cookie (48 h unauth) | Measured from published sync timestamps and Pi journal over the first full pass after E03 lands, and after each league reset. | E01, E02, E03 |
| **OKR-2 — Curated signal yield** | Share of active curated triples that return at least one live listing (`priced`, not `no-listings`) | none | 50% | 70% | 85% | Computed from the published rare-jewel dataset after the first full pass and after each curation pass. | E02, E03 |

**Objective 2 — Turn 3-mod prices into immediate rolling and selling decisions without breaking the existing product.**

| Id | Measure | Today | Passable | Good | Excellent | How measured, when read | Epics |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **OKR-3 — Pre-session lookup time** | Time for the player to identify top 3-mod targets, top 1- or 2-mod anchors and top inferred 4-mod jackpots for one jewel type | manual trade searches (minutes) | under 60 s | under 30 s | under 15 s | Owner's timed check during the first week of E05 use. | E04, E05 |
| **OKR-4 — Zero coexistence regression** | Byte-level preservation of frozen crafting-base snapshot files and zero failures in existing crafting-base and advisor suites | 100% passing | 100% | 100% | 100% | Automated `pnpm check` and snapshot-immutability tests on every commit across E01 to E05. | E01, E03, E05 |

**Counter-metrics.**

- **CM-1 — Rate-limit penalties (`429` count).** Tuning the shared pacer to ~88% bucket utilization must not trigger sustained `429` penalties. Target: zero steady-state `429`s per 24 h of normal operation; any unexpected `429` still yields cleanly under `AD-8`. Keeps OKR-1 honest.
- **CM-2 — Inferred jackpot false confidence.** The player treats an inferred 4-mod jackpot as a guaranteed 4-mod trade quote and misprices a drop. Tracked qualitatively by the owner in the first two weeks; guarded structurally by INV-10 and per-mod leave-one-out lift.

## Scope and non-goals

**In now.**

- Uncorrupted rare `Ruby`, `Emerald` and `Sapphire` jewels only (`GM-22`, `GM-66`, `GM-67`).
- Hand-curated modifier pools informed by `poe.ninja` patch 1.0 meta popularity, refined offline by an operator curation CLI using calibrated build-coherence and multi-archetype tagging judgments combined with deterministic truth-table rules and hard-keep overrides, producing ~1,800–3,600 deduplicated valid `2P+1S` and `1P+2S` triples (`AD-47`, `AD-52`).
- Exact-3-mod live trade pricing (`GM-68`, `GM-69`) in any currency (`GM-65`), normalised to Divine (`AD-16`, `AD-20`), using the existing four-state price model (`AD-9`) and freshness/sample trust marks (`AD-10`, FR-10 to FR-12).
- Shared pacer speedup to ~88% of GGG's limiting bucket ceiling while keeping dynamic `X-Rate-Limit-*` header adaptation (`AD-8`) and cross-process `notBefore` safety (`AD-7`, `AD-8`, `AD-45`).
- Three pure read-time views (`AD-4`, `AD-49`): **3-Mod Price Leaderboard**, **Mod-Synergy Summary** (1-mod and 2-mod anchors) and **4-Mod Jackpot Inference** (from $\binom{4}{3} = 4$ constituent 3-mod prices using Synergy-Adjusted Jackpot Score, Coherence Ratio and leave-one-out lift).
- Coexistence with the frozen patch 1.0 crafting-base snapshot, isolated rare-jewel data and code namespaces (`AD-44`), Pi profile toggle (`AD-46`) and a lazy-loaded `Rare Jewels` mode switch in the single GitHub Pages app sharing `DESIGN.md` (`AD-50`, `AD-51`).

**Later, and what would bring each in.**

- **In-game clipboard lookup for rare jewels (Advisor extension).** Brought in only if manual stash review becomes a bottleneck after E05 proves its value; requires a separate initiative or amendment to the Augment Advisor PRD (which excludes rare items today).
- **Historical price trend diffs across snapshots.** Brought in if the owner wants week-over-week movement beyond git history (`AD-19`).

**Never.**

- **`Diamond` or `Time-Lost_*` jewels.** Explicitly excluded by the owner, always.
- **Top-down market scanning of 1–2+ divine listings to seed or discover modifiers.** Dump-tab pricing ruins signal quality.
- **Runtime AI calls or API keys in `core`, `web`, `advisor` or the Pi sync loop.** All external model judgments stay strictly in the offline operator curation CLI (`AD-52`).
- **Regal or Exalt Expected Value (EV) calculation.** Explicitly excluded by the owner; Regal and Exalt costs are negligible and jewel spawn weights are absent in poe2db (`GM-66`).
- **Direct 4-mod live trade queries.** Blows up the search budget; 4-mod intelligence comes solely from constituent 3-mod inference.
- **Pick-up Filter generation for rare jewels.** Jewels drop unidentified (`GM-23`, `GM-30`), so an in-game filter cannot express jewel modifier combinations.
- **Modifying or deleting the frozen crafting-base snapshot or `packages/advisor`.** Both remain 100% intact.

**What changes in the existing product.**

| What | Stays | Changes | Added | Must not change |
| --- | --- | --- | --- | --- |
| Root crafting-base data snapshot (`tracked`, `dataset`, `sync-report`, `sync-progress`) | yes (frozen) | | | Byte-for-byte intact while syncing `rare-jewels`. |
| Crafting Bases web view and `packages/advisor` | yes | | Mode switch in web header | Crafting Bases ranking, Pick-up Filter, Settings Line, and all Advisor contracts. |
| Shared `config`, `currencies`, `weights` and `catalogue` files | yes | | Read-only second consumer (`rare-jewels`) | Existing schemas and `currencies:refresh` flow. |
| Shared `TradeClient` pacer (`AD-8`) | yes | Equilibrium utilization tuned from 50% to ~88% (`AD-45`) | | Dynamic `X-Rate-Limit-*` parsing, `Retry-After` `notBefore`, `POESESSID` downgrade safety (`AD-30`). |
| Pi sync service and publish tick (`ops/pi/`) | yes | Profile switch and expanded drift-guard ownership (`AD-46`) | `rare-jewels` sync profile | Single sync lock, zero force-push, graceful stop, drift rejection of unowned paths. |
| Offline curation tooling | yes | | Offline Jev curation CLI (`AD-52`) | Zero AI dependency in runtime packages or Pi deploy. |

## Invariants

Every epic inherits these rules.

**Scope and offline curation.**

- **INV-1 — Three jewel types only:** The rare-jewels workload shall accept only `Ruby`, `Emerald` and `Sapphire` jewels and refuse every other base type.
- **INV-2 — Valid 3-mod triples only:** The rare-jewels workload shall admit only valid `2P+1S` or `1P+2S` triples obeying mutual-exclusion groups (`GM-15`, `GM-66`) and blocking tags (`GM-16`).
- **INV-3 — Deduplicated pricing:** The rare-jewels sync shall store and price each canonical `(jewelType, 3 statIds)` triple at most once across all Archetypes.
- **INV-4 — Curated workload only:** The rare-jewels sync shall query only declared triples from the curated rare-jewels tracked list and never scan live listings to discover modifiers (`AD-12`).
- **INV-17 — Offline-only AI curation:** The curation CLI shall confine all TypeSafe Jev calls offline and add zero AI calls or keys to runtime packages or Pi sync (`AD-52`).

**Query semantics and rate-limit safety.**

- **INV-5 — Exact 3-mod uncorrupted rare queries:** WHEN the rare-jewels sync builds a trade search, the builder shall require `rarity: "rare"`, `corrupted: "false"`, exact jewel type and exact three affix modifiers (`GM-68`, `GM-69`).
- **INV-6 — Shared currency normalisation:** The rare-jewels sync shall query without a listing currency filter (`GM-65`) and normalise fetched listings to Divine via the shared exchange rates (`AD-16`, `AD-20`).
- **INV-7 — Governed pacer safety:** The tuned spread pacer shall read every bucket limit from live `X-Rate-Limit-*` headers and honour `Retry-After` `notBefore` across processes (`AD-7`, `AD-8`).
- **INV-8 — Four-state price honesty:** The rare-jewels dataset shall record every triple in the four-state price model (`AD-9`) and never represent a missing price as zero.

**Valuation honesty (no crafting EV).**

- **INV-9 — Pure read-time derivation:** The rare-jewels core shall compute leaderboard rows, mod-synergy summaries and 4-mod jackpots purely at read time with zero I/O (`AD-1`, `AD-4`).
- **INV-10 — Inferred jackpots marked clearly:** The rare-jewels view shall label every 4-mod jackpot row as inferred from 3-mod constituents and display its constituent coverage out of four.
- **INV-11 — No crafting EV or invented weights:** The rare-jewels core shall compute no Regal or Exalt EV and never read or invent jewel spawn weights (`GM-66`).
- **INV-12 — Active-league isolation:** IF an observation belongs to another league, THEN the rare-jewels core shall exclude it from rankings, synergy and jackpot inference (`AD-19`, FR-31).

**Coexistence and snapshot isolation.**

- **INV-13 — Frozen crafting-base snapshot:** WHILE the `rare-jewels` sync profile runs, the sync process shall never modify or delete any root crafting-base data file.
- **INV-14 — Single shared sync lock:** The `crafting-bases` and `rare-jewels` sync profiles shall share one mutual-exclusion lock so two sync sessions never run concurrently (`AD-7`).
- **INV-15 — Untouched Crafting Bases and Advisor:** The rare-jewels initiative shall preserve all Crafting Bases behaviour, published root artifacts and `packages/advisor` contracts without regression.
- **INV-16 — Lazy web isolation:** WHEN the player opens Crafting Bases, the browser shall fetch no rare-jewels data and load no rare-jewels bundle until Rare Jewels is selected.

## Shared nouns and seams

The price checker's §3 nouns (`Tracked List`, `Dataset`, `Price Observation`, `Price State`, `Divine`, `Payout Threshold`, `Trade Catalogue`, `Sync Report`, `Chunk`, `Curation Status`) keep their meaning here. This table adds only nouns specific to Rare Jewels.

| Noun | What it is | Major states | Record held by |
| --- | --- | --- | --- |
| **Jewel Type** | Strictly one of `Ruby`, `Emerald` or `Sapphire` (`GM-22`, INV-1) | `Ruby`, `Emerald`, `Sapphire` | Curated rare-jewels tracked list |
| **Archetype** | A named patch 1.0 build theme on one Jewel Type, informed by `poe.ninja` meta popularity, used to seed modifier pools and label triples via committed multi-label tags | active | Curated rare-jewels tracked list |
| **Jewel Triple** | One deduplicated, valid `2P+1S` or `1P+2S` set of three unbounded explicit stat ids on one Jewel Type (`GM-67`, INV-2, INV-3), carrying committed multi-label archetype tags | `active`, `pinned`, `pruned` (`AD-12`) | Curated rare-jewels tracked list; priced in rare-jewels dataset |
| **Synergy Anchor** | A single modifier or a valid 2-modifier pair (`2P`, `2S` or `1P+1S`) summarised across qualifying `priced` Jewel Triples at or above the Payout Threshold | derived per filter change | `core` read-time output (never stored) |
| **Inferred Jackpot** | A valid `2P+2S` quadruple valued solely from its $\binom{4}{3} = 4$ constituent Jewel Triples via $J(Q)$, $B(Q)$ and $\text{lift}(m)$ | coverage `0/4` to `4/4` | `core` read-time output (never stored) |
| **Sync Profile** | The active workload profile selected for sync and Pi operation: `crafting-bases` or `rare-jewels` | `crafting-bases` (default), `rare-jewels` | Operator environment (`AD-46`) |

**Seams.**

| System | What crosses | Owner of the other side |
| --- | --- | --- |
| TypeSafe Jev API (`jev-1.16.0`) | Offline curation requests only: candidate triple state + bundled `Noul` judgments during operator curation (`AD-52`); zero runtime traffic | TypeSafe (offline operator key only) |
| PoE 2 `trade2` API | Exact-3-mod uncorrupted rare jewel searches and cheapest-10 fetches (`GM-68`, `GM-69`) through the governed client (`AD-8`, `AD-48`) | GGG |
| Shared repository data | Read-only config, currencies, weights (for pool membership and `GM-15`/`GM-16` validation only, never spawn weights) and catalogue | Crafting-base price checker (`AD-3`, `AD-25`) |
| Raspberry Pi sync host | One systemd session and 4-hour publish tick switching between profiles (`AD-46`) | Operator runbook (`ops/pi/README.md`) |
| GitHub Pages bundle | Frozen root crafting-base artifacts plus isolated rare-jewels published artifacts, served from one static site (`AD-50`) | Deploy workflow (`AD-24`) |

```mermaid
flowchart LR
  Curator((Owner)) -- curated pools & overrides --> CurateCLI[Offline Curation CLI]
  CurateCLI -. offline Noul judgments only .-> Jev[TypeSafe Jev jev-1.16.0]
  CurateCLI -- commits static tracked list & archetype tags --> RJTracked[Rare Jewels Tracked List]
  Shared[Shared config, currencies, weights, catalogue] -- read only --> RJSync[Rare Jewels Sync Profile]
  RJTracked --> RJSync
  RJSync -- governed TradeClient ~88% pacer --> Trade[PoE 2 trade2 API]
  RJSync -- writes isolated snapshot --> RJData[Rare Jewels Dataset & Report]
  RJData -- lazy fetch on mode switch --> RJWeb[Rare Jewels Web Mode]
  Shared -- shared catalogue/config --> RJWeb
  RootData[Frozen Crafting Bases Snapshot] -- untouched --> CBWeb[Crafting Bases Web View & Advisor]
```

## Valuation and query rules

### Offline Jev curation and multi-archetype tagging (`AD-52`)

- Starting from deterministic curated modifier pools per Jewel Type (`Ruby`, `Emerald`, `Sapphire`), candidate `2P+1S` and `1P+2S` triples are filtered for structural legality (`GM-15` distinct `modGroup`, `GM-16` blocking tags).
- The offline operator curation command evaluates each candidate triple by sending its human-readable modifier texts, Jewel Type, slot split and a compact patch 1.0 `poe.ninja` build-archetype summary to TypeSafe Jev (`jev-1.16.0`) with bundled atomic `Noul` judgments:
  - Cross-slot build coherence (all three modifiers serve one coherent patch 1.0 build setup rather than clashing),
  - Weapon, skill and ailment compatibility (catching cross-`modGroup` mechanical clashes),
  - One separate `Noul` per UI archetype tag so multi-build triples receive every matching tag.
- Deterministic code applies explicit probability thresholds, an explicit unresolved-band rule and auditable hard-keep overrides to decide inclusion and emit committed `archetypeTags` per tracked triple (`AD-47`, `AD-52`).
- Every runtime consumer (`core`, `web`, `advisor`, Pi sync) reads only the committed static tracked list and makes zero AI calls (INV-17).

### Exact-3-mod query semantics (`AD-48`)

- Every Jewel Triple searches for uncorrupted rare jewels of its exact Jewel Type with three unbounded explicit stat filters (`GM-68`) and exact-3-affix filtering (`GM-69`).
- The search omits any listing currency filter (`GM-65`), sorts ascending by price, fetches at most the cheapest 10 listings (`AD-16`), normalises each listing to Divine through shared exchange rates (`AD-20`), sorts the normalised sample ascending (`GM-35`) and records the rounded mean of the cheapest two listings as `priceDivine` (`AD-16`).
- Zero listings record `no-listings`; an unresolvable stat id records `unresolvable` without issuing a search (`AD-9`, `AD-25`). Roll magnitudes inside `T1` are not persisted in v1 (`OQ-52`).

### Sync budget and pacer utilization (`AD-45`)

- The existing spread pacer equilibrates at 50% of GGG's limiting bucket ceiling ($r = H / 2T$).
- Tuning the spread pacer to target ~88% of the limiting bucket ceiling (~1.76× faster) multiplies throughput across every policy dynamically declared in `X-Rate-Limit-*` headers without hardcoding any GGG limit (`AD-8`, `AD-45`).
- **Expected full-pass cycle times for 1,800 to 3,600 deduplicated triples (1 search + up to 1 fetch per triple; search bucket is the bottleneck):**

| Limiting 6 h search bucket | Ceiling (searches/hr) | Old 50% pacer | Tuned ~88% pacer | 1,800 triples at ~88% | 3,600 triples at ~88% |
| --- | --- | --- | --- | --- | --- |
| `300:21600` (measured live unauth IP, 2026-12-30) | 50 / hr | ~25 / hr | ~44 / hr | ~41 h (~1.7 d) | ~82 h (~3.4 d) |
| `600:21600` (historical unauth / baseline) | 100 / hr | ~50 / hr | ~88 / hr | ~20.5 h (~0.9 d) | ~41 h (~1.7 d) |
| `1200:21600` (cookie tier reference) | 200 / hr | ~100 / hr | ~176 / hr | ~10.2 h (~0.4 d) | ~20.5 h (~0.9 d) |

- Because the 2026-12-30 unauthenticated probe observed `300:21600`, running with `POESESSID` (`AD-30`) on the Pi and keeping the curated workload tightly deduplicated inside 1,800–3,600 triples are both load-bearing for OKR-1 (`OQ-49`).

### View 1 — 3-Mod Price Leaderboard

- Lists every active (non-`pruned`) Jewel Triple that is `priced` in the active league (INV-12) and whose `priceDivine >= Payout Threshold`.
- Ordered by `priceDivine` descending; ties break by `sampleSize` descending, then canonical triple key ascending.
- Filterable at read time (`AD-4`) by Jewel Type (`All`, `Ruby`, `Emerald`, `Sapphire`), committed multi-label Archetype tags, one or more explicit modifiers (triples containing all selected modifiers) and Payout Threshold (Divine dial, persisted in browser storage).
- Each row shows Jewel Type, the three modifier texts, slot split (`2P+1S` or `1P+2S`), Archetype tags, `priceDivine`, trust marks for sample size and observation age (`AD-10`, FR-10 to FR-12) and a direct outbound link to the `trade2` search (`AD-24`, `GM-40`).
- Triples in `no-listings`, `not-yet-synced` or `unresolvable` state are countable and inspectable in a secondary status group so the curator can prune dead triples (UJ-14, INV-8).

### View 2 — Mod-Synergy Summary

- Derived purely at read time (`AD-4`) over the triples matching the active Jewel Type and Archetype filters, evaluated against the active Payout Threshold.
- **Single-modifier anchors:** for each modifier $m$ appearing in the scoped curated workload, reports `qualifyingCount` (count of `priced` active-league triples containing $m$ with `priceDivine >= Payout Threshold`), `pricedCount` (total `priced` active-league triples containing $m$), hit rate (`qualifyingCount / pricedCount`), and `medianDivine` and `maxDivine` over the qualifying triples (absent when `qualifyingCount === 0`).
- **2-modifier pair anchors:** for each valid unordered pair $\{m_1, m_2\}$ (`2P`, `2S` or `1P+1S`) appearing in at least one scoped curated triple, reports `qualifyingCount`, `pricedCount`, `medianDivine`, `maxDivine` and the top completing third modifiers ranked by triple price.
- Supports sorting by both `medianDivine` and `qualifyingCount` (`OQ-50`): defaults to `medianDivine` descending among anchors meeting minimum qualifying support, with a one-click toggle to `qualifyingCount` descending.

### View 3 — 4-Mod Jackpot Inference

- Enumerates every valid `2P+2S` candidate quadruple $Q = \{p_1, p_2, s_1, s_2\}$ whose four $\binom{4}{3} = 4$ constituent triples are tracked on the same Jewel Type and satisfy `GM-15` (distinct `modGroup`) and `GM-16` (no blocking-tag conflict):
  - $T_1 = \{p_1, p_2, s_1\}$ (`2P+1S`),
  - $T_2 = \{p_1, p_2, s_2\}$ (`2P+1S`),
  - $T_3 = \{p_1, s_1, s_2\}$ (`1P+2S`),
  - $T_4 = \{p_2, s_1, s_2\}$ (`1P+2S`).
- For a quadruple with all 4 constituents `priced` in the active league at positive Divine prices $(v_1, v_2, v_3, v_4)$, computes purely at read time (`AD-49`):
  - **Synergy-Adjusted Jackpot Score** (homogeneous of degree 1 in Divines):

    ```text
    J(Q) = sqrt( v_min * (v_1 * v_2 * v_3 * v_4)^(1/4) )
    ```

  - **Coherence Ratio** (dimensionless in `(0, 1]`, measuring balance across all four subsets):

    ```text
    B(Q) = v_min / v_max
    ```

  - **Per-Mod Leave-One-Out Lift** (for each modifier `m` in `Q`, where `v_{-m}` is the constituent omitting `m` and `G_{+m}` is the geometric mean of the three constituents containing `m`):

    ```text
    lift(m) = G_{+m} / v_{-m}
    ```

  - A quadruple containing three strong modifiers plus one dead fourth modifier collapses on $v_{\min}$, $B(Q)$ and $\text{lift}(m)$ for the dead modifier, preventing fake jackpots from outranking true 4-mod synergies.
- **Coverage gating (`OQ-48`):** defaults to **`4/4` priced** quadruples ordered by $J(Q)$ descending (ties break by $B(Q)$ descending, then canonical quadruple key ascending). A separate **`3/4` scarce-subset toggle** surfaces quadruples where three constituents are `priced` and the fourth is `no-listings`, scored over the three priced constituents without substituting zero for the missing constituent (INV-8) and badged as `3/4`.
- Every 4-mod row is visibly badged as **inferred from constituent 3-mod prices** (INV-10) and expands to show all four constituent triples, their individual prices, states, per-mod $\text{lift}(m)$ values and outbound trade links.

## Journeys

The price checker holds UJ-1 to UJ-7 and Augment Advisor holds UJ-8 to UJ-10. These continue the numbering.

- **UJ-11 — Pre-session rare-jewel scan.** The player opens the web app in Rare Jewels mode, filters to `Sapphire` and an Archetype tag, and sets a 2 Divine threshold. The 3-Mod Price Leaderboard shows the highest-value exact-3-mod Sapphire triples immediately, each with a direct trade link to inspect current market depth.
- **UJ-12 — Rolling check on a 1-mod or 2-mod jewel.** The player finds a magic Sapphire with `#% increased maximum Energy Shield` and `#% increased Critical Damage Bonus`. In the Mod-Synergy Summary, the player filters for that modifier or pair, checks `medianDivine` and `qualifyingCount` across curated 3-mod triples plus the top completing third modifiers, and decides whether to Regal and Exalt.
- **UJ-13 — 4-mod jackpot hunt.** The player switches to the 4-Mod Jackpot Inference view, scans top `4/4` quadruples ranked by Synergy-Adjusted Jackpot Score $J(Q)$, checks Coherence Ratio $B(Q)$ and per-mod $\text{lift}(m)$ to confirm no dead fourth mod is riding along, and optionally toggles `3/4` scarce-subset candidates.
- **UJ-14 — Offline Jev curation pass.** After a league week or meta shift on `poe.ninja`, the player updates curated pools or hard-keep overrides, runs the offline curation CLI (`AD-52`) to prune incoherent triples and refresh committed multi-label `archetypeTags`, verifies the static tracked list offline, and commits. The Pi picks up the updated list on the next tick.
- **UJ-15 — Operator profile switch on the Pi.** The player freezes Crafting Bases for patch 1.0 and dedicates the Pi's rate budget to Rare Jewels (`AD-46`). Root crafting-base files stay untouched while rare-jewel prices publish every 4 hours.

## Capabilities Matrix

| ID | Capability | Owning Epics | OKRs Moved |
| --- | --- | --- | --- |
| **CAP-1 — High-utilization governed pacing & profile routing** | Shared ~88% spread pacer (`AD-45`) and profile routing with single lock and Pi tick drift-guard coverage (`AD-46`). | E01 | OKR-1, OKR-4 |
| **CAP-2 — Curated archetype schema & offline Jev curation** | Validated schemas (`AD-47`), deterministic `GM-15`/`GM-16` candidate enumeration and offline TypeSafe Jev curation/tagging CLI (`AD-52`) producing 1,800–3,600 deduplicated valid triples with committed `archetypeTags`. | E02 | OKR-1, OKR-2 |
| **CAP-3 — Exact-3-mod live sync** | Live `trade2` search builder (`AD-48`, `GM-68`, `GM-69`), Divine normalisation, fixture-backed dry-run and isolated dataset persistence. | E03 | OKR-1, OKR-2, OKR-4 |
| **CAP-4 — 3-Mod Leaderboard & Mod-Synergy core** | Pure read-time leaderboard ranking/filtering and 1-mod / 2-mod synergy anchor aggregation (`AD-49`). | E04 | OKR-3 |
| **CAP-5 — 4-Mod Jackpot Inference core** | Pure read-time `2P+2S` quadruple assembly with $J(Q)$, $B(Q)$, leave-one-out $\text{lift}(m)$, `4/4` default and `3/4` scarce-subset toggle (`AD-49`). | E04 | OKR-3 |
| **CAP-6 — Lazy-loaded Rare Jewels web mode** | Mode switch (`?mode=rare-jewels`) in the single GitHub Pages app sharing `DESIGN.md`, lazy-fetching rare-jewel artifacts and rendering all three views without disturbing Crafting Bases (`AD-50`, `AD-51`). | E05 | OKR-3, OKR-4 |

## Epic map

### E01: Shared pacer speedup and sync profile plumbing

Owns CAP-1. Delivers the ~88% spread pacer tuning (`AD-45`), sync profile routing (`crafting-bases` default vs `rare-jewels`), shared sync lock and expanded drift-guard paths in the Pi publish tick (`AD-46`). Done when `pnpm check` passes, unit tests prove ~88% steady-state utilization across variable bucket shapes without violating hard-window pacing, and Pi tick tests prove both profiles commit only changed owned files while rejecting stray paths. Moves OKR-1, OKR-4.

### E02: Rare-jewel contracts, offline Jev curation and workload seeding

Owns CAP-2. Delivers rare-jewel contract schemas (`AD-47`), the deterministic `GM-15`/`GM-16` candidate generator and validator, the offline TypeSafe Jev (`jev-1.16.0`) curation and multi-archetype tagging CLI (`AD-52`) with unit tests over faked HTTP responses (zero live API calls in CI), and the committed curated workload (~1,800–3,600 deduplicated triples across `Ruby`, `Emerald` and `Sapphire` with `archetypeTags`). Done when the workload validator passes with zero invalid jewel types, zero mutual-exclusion violations, zero duplicate triples and `dependency-cruiser` proves zero TypeSafe imports in runtime packages. Moves OKR-1, OKR-2.

### E03: Exact-3-mod trade2 sync pipeline

Owns CAP-3. Delivers the exact-3-mod search builder (`AD-48`, `GM-68`, `GM-69`), pricing step reusing the governed `TradeClient` and shared exchange rates, offline fixture-backed tests against the recorded rare-jewel captures (`AD-13`) and frozen-snapshot immutability tests proving root crafting-base files never change under the `rare-jewels` profile. Done when dry-run and unit tests pass offline and the first live Pi pass populates the isolated rare-jewel dataset and report. Moves OKR-1, OKR-2, OKR-4. Needs E01 and E02.

### E04: Pure valuation core (leaderboard, synergy, 4-mod inference)

Owns CAP-4 and CAP-5. Delivers pure read-time functions (`AD-49`) for the 3-Mod Price Leaderboard, 1-mod and 2-mod Synergy Anchors (sortable by `medianDivine` or `qualifyingCount`), and `2P+2S` 4-Mod Jackpot Inference computing $J(Q)$, $B(Q)$ and leave-one-out $\text{lift}(m)$ with `4/4` default and `3/4` scarce-subset mode (zero I/O, zero EV, zero spawn-weight dependency). Done when unit and property tests verify ranking, active-league isolation (INV-12), dead-mod rejection via $\text{lift}(m)$, `GM-15`/`GM-16` quadruple validity and read-time performance under 100 ms on 3,600 triples. Moves OKR-3. Needs E02 (can run in parallel with E03).

### E05: Lazy-loaded Rare Jewels web mode and Pages delivery

Owns CAP-6. Delivers static Pages publishing of the isolated rare-jewel artifacts (`AD-50`), a lazy-loaded `Rare Jewels` mode switch with bookmarkable `?mode=rare-jewels` routing sharing `DESIGN.md` (`AD-51`), and the three interactive views (3-Mod Leaderboard, Mod-Synergy Summary, 4-Mod Jackpot Inference) with Payout Threshold, Jewel Type, Archetype tag and modifier filters plus outbound trade links. Done when browser QA confirms zero rare-jewel requests or bundles on initial Crafting Bases load (INV-16), all three views work cleanly on synced data and existing Crafting Bases and Advisor tests pass unchanged. Moves OKR-3, OKR-4. Needs E03 and E04.

**Order: E01 and E02 start in parallel; E03 and E04 follow in parallel; E05 ships the UI and Pages publish.**

## Deferred decisions and risks

Continues the shared `OQ-n` numbering from `OQ-47` and `R-n` numbering from `R-18`. `OQ-48` and `OQ-50` to `OQ-52` are settled (*Owner decisions*).

| Id | Decision or question | Who settles it | Needed by |
| --- | --- | --- | --- |
| **OQ-49 — Authenticated 1.0 search bucket on Pi** | Confirm the live `POESESSID`-authenticated 6-hour search bucket in patch 1.0 from `pnpm sync:auth-status` and the Pi journal (the 2026-12-30 unauthenticated probe observed `300:21600`, half of September's `600:21600`). Determines whether full-pass cycle time at 3,600 triples sits near ~20 h or ~41 h. | Operator | Operational check on Pi before expanding workload above 3,600 triples |

**Risks to the whole.**

- **R-19 — Tighter GGG rate limits lengthen full-pass refresh.** Unauthenticated IP search dropped from `600:21600` to `300:21600` (measured 2026-12-30). Action: ~88% pacer tuning (E01), deduplicated curated triples capped at 1,800–3,600 (E02), and `POESESSID` rotation runbook (`ops/pi/README.md`).
- **R-20 — Curated pool bloat or sparse signal.** Too many niche or clashing modifiers multiply triples cubically and dilute signal with `no-listings` entries. Action: offline Jev coherence filtering + explicit truth-table thresholds (E02), automated deduplication, OKR-2 yield tracking and UJ-14 pruning.
- **R-21 — Pacer tuning triggers `429` bursts on short buckets.** Aggressive utilization on short windows (`5:10`, `15:60`) could trip penalties if bursty. Action: apply the ~88% utilization target with conservative deceleration over the final 12% of each bucket (`AD-45`), keep hard-window pacing intact, and verify via CM-1.
- **R-22 — Misreading inferred 4-mod jackpots as live 4-mod prices.** A 4-mod jewel can have zero actual buyers or sell far above/below constituent 3-mod subsets. Action: INV-10 structural badge, explicit `$k/4$` coverage, dead-mod rejection via $B(Q)$ and $\text{lift}(m)$, and constituent drill-down links.
- **R-23 — Patch changes jewel modifier pools or trade pseudo filters.** A patch can rename/remove jewel stats (`GM-39`) or change `pseudo_number_of_affix_mods` semantics. Action: catalogue validation marks missing stats `unresolvable` (`AD-9`, `AD-25`); committed live fixtures (`fixtures/trade-rare-jewel-exact3-*.json`) catch response-shape drift.
- **R-24 — Jev model or threshold drift during curation runs.** Misjudged coherence or archetype `Noul` probabilities could drop a chase triple or mislabel a build. Action: version-pinned `jev-1.16.0`, single auditable question/threshold module, explicit unresolved-band review, hard-keep overrides and git-reviewed diffs on `data/rare-jewels/tracked.json` (`AD-52`).

## Owner decisions

Settled on 2026-12-30. Closed `OQ-n` ids are never reused.

| Topic / Id | Decision |
| --- | --- |
| Jewel types | Strictly `Ruby`, `Emerald` and `Sapphire` only — never `Diamond`, never `Time-Lost_*`. |
| Workload strategy & offline Jev curation | Hand-curated modifier pools and `poe.ninja` 1.0 meta archetypes (~1,800–3,600 deduplicated valid `2P+1S` / `1P+2S` triples), filtered and multi-label tagged offline via `pnpm jewels:curate` using TypeSafe `jev-1.16.0` `Noul` judgments + deterministic code truth tables and hard-keep overrides; zero runtime AI calls (`AD-52`). No top-down market scanning. |
| Query semantics | Exact 3-mod uncorrupted rare jewels (`rarity: "rare"`, `corrupted: "false"`, `pseudo_number_of_affix_mods: { min: 3, max: 3 }`), any currency normalised via shared exchange rates (`AD-48`). |
| Capabilities | 3-Mod Price Leaderboard, Mod-Synergy Summary (1-mod & 2-mod), 4-Mod Jackpot Inference (`2P+2S` from 4 constituent 3-mod prices). Explicitly no Regal/Exalt EV. |
| Coexistence | Freeze root crafting-base data verbatim; isolate rare-jewel data and domain code in `rare-jewels/` namespaces; share read-only config/currencies/weights/catalogue, governed `TradeClient`, `POESESSID` and single sync lock (`AD-44`, `AD-46`). |
| Pi operation | Single Pi switched via `POE_SYNC_PROFILE` (`rare-jewels` vs `crafting-bases`), with expanded `OWNED` drift guard in `ops/pi/tick.sh` (`AD-46`). |
| Pacer speedup | Tune `spreadBeforeNext` from 50% equilibrium to ~88% of GGG's limiting bucket ceiling (~1.76×), preserving dynamic `X-Rate-Limit-*` adaptation and `Retry-After` safety (`AD-45`). |
| **OQ-48 — 4-Mod Jackpot scoring & gate** | Closed: default `4/4` priced coverage with a separate `3/4` scarce-subset toggle; rank by Synergy-Adjusted Jackpot Score $J(Q)$ descending (tie-break Coherence Ratio $B(Q)$), with per-mod leave-one-out $\text{lift}(m)$ rejecting dead-4th-mod fakes (`AD-49`). |
| **OQ-50 — Mod-Synergy sort** | Closed: support sorting by both `medianDivine` and `qualifyingCount`; default `medianDivine` descending among anchors meeting minimum support, with a 1-click toggle (`AD-49`, `AD-51`). |
| **OQ-51 — URL routing for mode switch** | Closed: query parameter `?mode=rare-jewels` for bookmarkable URLs compatible with Vite MPA and static GitHub Pages (`AD-51`). |
| **OQ-52 — Roll-quality visibility** | Closed: keep v1 strictly price-only (`AD-16`); do not persist roll magnitudes inside `T1`. |
