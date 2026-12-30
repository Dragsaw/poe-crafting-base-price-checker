---
title: "Rare jewels price intelligence"
template: prd
version: 0.1.0
status: draft
created: "2026-12-30"
updated: "2026-12-30"
sources:
  - docs/initiative-rare-jewels/forge-rare-jewels/forge-rare-jewels.md
  - docs/domain/game-mechanics.md (GM-15, GM-16, GM-22, GM-35, GM-38, GM-39, GM-40, GM-65, GM-66, GM-67, GM-68, GM-69)
  - fixtures/trade-rare-jewel-exact3-search.json
  - fixtures/trade-rare-jewel-exact3-fetch.json
  - docs/prds/prd-poe-crafting-base-price-checker-2026-09-12/prd.md (§3, FR-9 to FR-12, FR-15, FR-20, FR-31, FR-33)
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md (AD-1, AD-3, AD-4, AD-7, AD-8, AD-9, AD-10, AD-12, AD-13, AD-15, AD-16, AD-19, AD-20, AD-24, AD-30)
  - ops/pi/README.md
  - PRODUCT.md
depends_on:
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md (shared pacer speedup in AD-8; coexistence snapshot isolation in AD-3 and AD-24)
---

# PRD: Rare jewels price intelligence

## Table of Contents

- [Problem and users](#problem-and-users): pricing 3-mod jewels, mod synergy and 4-mod jackpots from curated archetypes
- [OKRs](#okrs): full-pass freshness, decision speed, curated signal density, zero coexistence regression
- [Scope and non-goals](#scope-and-non-goals): Ruby, Emerald, Sapphire only; no EV, no market-scan seeding, no Diamond or Time-Lost
- [Invariants](#invariants): scope, query semantics, valuation honesty, coexistence, rate-limit safety
- [Shared nouns and seams](#shared-nouns-and-seams): Jewel Type, Archetype, Jewel Triple, Synergy Anchor, Inferred Jackpot, Sync Profile
- [Valuation and query rules](#valuation-and-query-rules): exact-3-mod queries, sync budget, leaderboard, synergy summary, 4-mod inference
- [Journeys](#journeys): pre-session scan, 1- and 2-mod synergy check, 4-mod jackpot hunt, archetype curation, profile switch
- [Capabilities Matrix](#capabilities-matrix)
- [Epic map](#epic-map): E01 to E05
- [Deferred decisions and risks](#deferred-decisions-and-risks): open questions OQ-48 to OQ-52 and risks R-19 to R-23
- [Locked owner decisions](#locked-owner-decisions): settled on 2026-12-30

## Problem and users

**Readers and inputs.** This document is for the agents that architect, slice and build Rare Jewels price intelligence. Its main input is the [hardened forge](../forge-rare-jewels/forge-rare-jewels.md) and the 2026-12-30 live `trade2` verification spike (`GM-68`, `GM-69`). Rare Jewels is a separate initiative beside the [crafting-base price checker PRD](../../prds/prd-poe-crafting-base-price-checker-2026-09-12/prd.md), which stays scoped to normal and magic crafting bases. Game facts are cited by `GM-n` from [game-mechanics.md](../../domain/game-mechanics.md). System mechanisms and file layouts live in the [architecture outline](../arch-outline-rare-jewels/arch-outline-rare-jewels.md) (`AD-44` to `AD-51`) and the price checker's [architecture spine](../../architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md).

**The problem.** Endgame Path of Exile 2 players accumulate hundreds of `Ruby`, `Emerald` and `Sapphire` jewels. Because every jewel modifier has a single tier (`GM-66`) and Regal and Exalted Orbs cost little compared to multi-divine jewel sales, the real bottleneck is market knowledge rather than crafting odds:

1. Which exact 3-modifier rare jewels (`2P+1S` or `1P+2S`, `GM-67`) actually sell above the player's payout threshold?
2. Which single modifiers and 2-modifier pairs consistently anchor valuable 3-modifier outcomes, making a 1-mod or 2-mod jewel worth slamming?
3. Which 4-modifier `2P+2S` jackpots combine four mutually compatible modifiers whose constituent 3-modifier subsets all hold value?

Checking combinations by hand on the trade site is slow, and top-down market scans of 1–2+ divine listings fail because dump-tab pricing floods the upper tiers with irrational asking prices. Every league reset wipes out learned market knowledge (`GM-38`).

**What this is.** A curated rare-jewel price intelligence mode inside the existing static web app, fed by the existing governed background sync on the Raspberry Pi. It prices a hand-curated, deduplicated set of roughly 1,800 to 3,600 exact 3-modifier uncorrupted rare `Ruby`, `Emerald` and `Sapphire` triples, then derives three read-time views: a **3-Mod Price Leaderboard**, a **Mod-Synergy Summary** and a **4-Mod Jackpot Inference** view. Crafting EV is deliberately absent, which eliminates any dependency on poe2db's absent jewel spawn weights (`GM-66`).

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
- **CM-2 — Inferred jackpot false confidence.** The player treats an inferred 4-mod jackpot as a guaranteed 4-mod trade quote and misprices a drop. Tracked qualitatively by the owner in the first two weeks; guarded structurally by INV-10.

## Scope and non-goals

**In now.**

- Uncorrupted rare `Ruby`, `Emerald` and `Sapphire` jewels only (`GM-22`, `GM-66`, `GM-67`).
- Hand-curated modifier pools grouped into build **Archetypes** informed by `poe.ninja` patch 1.0 meta popularity, expanded into deduplicated valid `2P+1S` and `1P+2S` triples (~1,800–3,600 entries).
- Exact-3-mod live trade pricing (`GM-68`, `GM-69`) in any currency (`GM-65`), normalised to Divine (`AD-16`, `AD-20`), using the existing four-state price model (`AD-9`) and freshness/sample trust marks (`AD-10`, FR-10 to FR-12).
- Shared pacer speedup to ~88% of GGG's limiting bucket ceiling while keeping dynamic `X-Rate-Limit-*` header adaptation (`AD-8`) and cross-process `notBefore` safety (`AD-7`, `AD-8`).
- Three pure read-time views (`AD-4`): **3-Mod Price Leaderboard**, **Mod-Synergy Summary** (1-mod and 2-mod anchors) and **4-Mod Jackpot Inference** (from $\binom{4}{3} = 4$ constituent 3-mod prices within each Archetype).
- Coexistence with the frozen patch 1.0 crafting-base snapshot, isolated rare-jewel data and code namespaces, Pi profile toggle (`POE_SYNC_PROFILE`) and a lazy-loaded `Rare Jewels` mode switch in the single GitHub Pages app sharing `DESIGN.md`.

**Later, and what would bring each in.**

- **In-game clipboard lookup for rare jewels (Advisor extension).** Brought in only if manual stash review becomes a bottleneck after E05 proves its value; requires a separate initiative or amendment to the Augment Advisor PRD (which excludes rare items today).
- **Historical price trend diffs across snapshots.** Brought in if the owner wants week-over-week movement beyond git history (`AD-19`).

**Never.**

- **`Diamond` or `Time-Lost_*` jewels.** Explicitly excluded by the owner, always.
- **Top-down market scanning of 1–2+ divine listings to seed or discover modifiers.** Dump-tab pricing ruins signal quality.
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
| Shared `TradeClient` pacer (`AD-8`) | yes | Equilibrium utilization tuned from 50% to ~88% | | Dynamic `X-Rate-Limit-*` parsing, `Retry-After` `notBefore`, `POESESSID` downgrade safety (`AD-30`). |
| Pi sync service and publish tick (`ops/pi/`) | yes | Profile switch (`POE_SYNC_PROFILE`) and expanded drift-guard ownership | `rare-jewels` sync profile | Single sync lock, zero force-push, graceful stop, drift rejection of unowned paths. |

## Invariants

Every epic inherits these rules.

**Scope and workload curation.**

- **INV-1 — Three jewel types only:** The rare-jewels workload shall accept only `Ruby`, `Emerald` and `Sapphire` jewels and refuse every other base type.
- **INV-2 — Valid 3-mod triples only:** The rare-jewels workload shall admit only valid `2P+1S` or `1P+2S` triples obeying mutual-exclusion groups (`GM-15`, `GM-66`) and blocking tags (`GM-16`).
- **INV-3 — Deduplicated pricing:** The rare-jewels sync shall store and price each canonical `(jewelType, 3 statIds)` triple at most once across all Archetypes.
- **INV-4 — Curated workload only:** The rare-jewels sync shall query only declared triples from the curated rare-jewels tracked list and never scan live listings to discover modifiers (`AD-12`).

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
| **Archetype** | A named build theme on one Jewel Type, declaring curated prefix and suffix stat pools informed by `poe.ninja` 1.0 meta popularity | active | Curated rare-jewels tracked list |
| **Jewel Triple** | One deduplicated, valid `2P+1S` or `1P+2S` set of three unbounded explicit stat ids on one Jewel Type (`GM-67`, INV-2, INV-3) | `active`, `pinned`, `pruned` (`AD-12`) | Curated rare-jewels tracked list; priced in rare-jewels dataset |
| **Synergy Anchor** | A single modifier or a valid 2-modifier pair (`2P`, `2S` or `1P+1S`) summarised across qualifying `priced` Jewel Triples at or above the Payout Threshold | derived per filter change | `core` read-time output (never stored) |
| **Inferred Jackpot** | A valid `2P+2S` quadruple within one Archetype, valued solely from its $\binom{4}{3} = 4$ constituent Jewel Triples | coverage `0/4` to `4/4` | `core` read-time output (never stored) |
| **Sync Profile** | The active workload profile selected for sync and Pi operation: `crafting-bases` or `rare-jewels` | `crafting-bases` (default), `rare-jewels` | Operator environment (`POE_SYNC_PROFILE`) |

**Seams.**

| System | What crosses | Owner of the other side |
| --- | --- | --- |
| PoE 2 `trade2` API | Exact-3-mod uncorrupted rare jewel searches and cheapest-10 fetches (`GM-68`, `GM-69`) through the governed client (`AD-8`) | GGG |
| Shared repository data | Read-only `config`, `currencies`, `weights` (for pool membership and `GM-15`/`GM-16` validation only, never spawn weights) and `catalogue` | Crafting-base price checker (`AD-3`, `AD-25`) |
| Raspberry Pi sync host | One systemd session and 4-hour publish tick switching between profiles via `POE_SYNC_PROFILE` | Operator runbook (`ops/pi/README.md`) |
| GitHub Pages bundle | Frozen root crafting-base artifacts plus isolated `rare-jewels` published artifacts, served from one static site | Deploy workflow (`AD-24`) |

```mermaid
flowchart LR
  Curator((Owner)) -- curates Archetypes & pools --> RJTracked[Rare Jewels Tracked List]
  Shared[Shared config, currencies, weights, catalogue] -- read only --> RJSync[Rare Jewels Sync Profile]
  RJTracked --> RJSync
  RJSync -- governed TradeClient ~88% pacer --> Trade[PoE 2 trade2 API]
  RJSync -- writes isolated snapshot --> RJData[Rare Jewels Dataset & Report]
  RJData -- lazy fetch on mode switch --> RJWeb[Rare Jewels Web Mode]
  Shared -- shared catalogue/config --> RJWeb
  RootData[Frozen Crafting Bases Snapshot] -- untouched --> CBWeb[Crafting Bases Web View & Advisor]
```

## Valuation and query rules

### Exact-3-mod query semantics

- Every Jewel Triple searches for uncorrupted rare jewels of its exact Jewel Type with three unbounded explicit stat filters (`GM-68`) and `pseudo.pseudo_number_of_affix_mods` bounded to `{ min: 3, max: 3 }` (`GM-69`).
- The search omits any listing currency filter (`GM-65`), sorts ascending by price, fetches at most the cheapest 10 listings (`AD-16`), normalises each listing to Divine through shared exchange rates (`AD-20`), sorts the normalised sample ascending (`GM-35`) and records the rounded mean of the cheapest two listings as `priceDivine` (`AD-16`).
- Zero listings record `no-listings`; an unresolvable stat id records `unresolvable` without issuing a search (`AD-9`, `AD-25`).

### Sync budget and pacer utilization

- The existing spread pacer computes `(seconds * 1000) / (hits - used)` per bucket, which equilibrates at 50% of the limiting bucket's ceiling rate ($r = H / 2T$).
- Tuning the spread pacer to target ~88% of the limiting bucket ceiling (~1.76× faster) multiplies throughput across every policy dynamically declared in `X-Rate-Limit-*` headers without hardcoding any GGG limit (`AD-8`).
- **Expected full-pass cycle times for 1,800 to 3,600 deduplicated triples (1 search + up to 1 fetch per triple; search bucket is the bottleneck):**

| Limiting 6 h search bucket | Ceiling (searches/hr) | Old 50% pacer | Tuned ~88% pacer | 1,800 triples at ~88% | 3,600 triples at ~88% |
| --- | --- | --- | --- | --- | --- |
| `300:21600` (measured live unauth IP, 2026-12-30) | 50 / hr | ~25 / hr | ~44 / hr | ~41 h (~1.7 d) | ~82 h (~3.4 d) |
| `600:21600` (historical unauth / baseline) | 100 / hr | ~50 / hr | ~88 / hr | ~20.5 h (~0.9 d) | ~41 h (~1.7 d) |
| `1200:21600` (cookie tier reference) | 200 / hr | ~100 / hr | ~176 / hr | ~10.2 h (~0.4 d) | ~20.5 h (~0.9 d) |

- Because the 2026-12-30 unauthenticated probe observed `300:21600` rather than `600:21600`, running with `POESESSID` (`AD-30`) on the Pi and keeping the curated workload tightly deduplicated inside 1,800–3,600 triples are both load-bearing for OKR-1 (`OQ-49`).

### View 1 — 3-Mod Price Leaderboard

- Lists every active (non-`pruned`) Jewel Triple that is `priced` in the active league (INV-12) and whose `priceDivine >= Payout Threshold`.
- Ordered by `priceDivine` descending; ties break by `sampleSize` descending, then canonical triple key ascending.
- Filterable at read time (`AD-4`) by:
  - Jewel Type (`All`, `Ruby`, `Emerald`, `Sapphire`),
  - Archetype (multi-select or single-select),
  - One or more explicit modifiers (showing triples containing all selected modifiers),
  - Payout Threshold (Divine dial, persisted in browser storage).
- Each row shows: Jewel Type, the three modifier texts, slot split (`2P+1S` or `1P+2S`), Archetype tags, `priceDivine`, trust marks for sample size and observation age (reusing `AD-10` / FR-10 to FR-12 rules), and a direct outbound link to the `trade2` search via `lastSearchId` (`AD-24`, `GM-40`).
- Triples in `no-listings`, `not-yet-synced` or `unresolvable` state are countable and inspectable in a secondary status group so the curator can prune dead triples (UJ-14, INV-8).

### View 2 — Mod-Synergy Summary

- Derived purely at read time (`AD-4`) over the triples matching the active Jewel Type and Archetype filters, evaluated against the active Payout Threshold.
- **Single-modifier anchors:** for each modifier $m$ appearing in the scoped curated workload, reports:
  - `qualifyingCount`: count of `priced` active-league triples containing $m$ with `priceDivine >= Payout Threshold`,
  - `pricedCount`: total `priced` active-league triples containing $m$ (giving hit rate `qualifyingCount / pricedCount`),
  - `medianDivine` and `maxDivine` over the qualifying triples (absent when `qualifyingCount === 0`).
- **2-modifier pair anchors:** for each valid unordered pair $\{m_1, m_2\}$ (`2P`, `2S` or `1P+1S`) appearing in at least one scoped curated triple, reports `qualifyingCount`, `pricedCount`, `medianDivine`, `maxDivine`, and the top completing third modifiers ranked by triple price.
- Default ordering ranks anchors with highest `qualifyingCount` and `medianDivine` first (exact default tie-break/sort toggle settled in `OQ-50`).

### View 3 — 4-Mod Jackpot Inference

- For each curated Archetype on one Jewel Type, generates every valid `2P+2S` quadruple $\{p_1, p_2, s_1, s_2\}$ from the Archetype's prefix pool ($\binom{|P|}{2}$ pairs) and suffix pool ($\binom{|S|}{2}$ pairs) that satisfies `GM-15` (distinct `modGroup`) and `GM-16` (no blocking-tag conflict).
- Deduplicates identical quadruples across Archetypes (carrying all matching Archetype labels).
- Each quadruple maps to its exact $\binom{4}{3} = 4$ constituent Jewel Triples:
  - $T_1 = \{p_1, p_2, s_1\}$ (`2P+1S`),
  - $T_2 = \{p_1, p_2, s_2\}$ (`2P+1S`),
  - $T_3 = \{p_1, s_1, s_2\}$ (`1P+2S`),
  - $T_4 = \{p_2, s_1, s_2\}$ (`1P+2S`).
- For each quadruple, computes purely from its active-league `priced` constituents:
  - `coverage`: count $k \in \{0, 1, 2, 3, 4\}$ of constituents that are `priced` in the active league,
  - `floorMaxDivine`: $\max$ of constituent prices (conservative observed lower bound on a 4-mod jewel containing all four synergistic mods),
  - `medianDivine`: median of constituent prices (measures sustained synergy across the four 3-mod subsets),
  - `minDivine`: $\min$ of constituent prices (exposes whether a weak 4th modifier drags down half the subsets).
- Every 4-mod row is visibly badged as **inferred from $k/4$ 3-mod prices** (INV-10) and expands to show all four constituent triples with their individual prices, states and outbound trade links (`OQ-48` settles the default minimum coverage gate and primary sort metric).

## Journeys

The price checker holds UJ-1 to UJ-7 and Augment Advisor holds UJ-8 to UJ-10. These continue the numbering.

- **UJ-11 — Pre-session rare-jewel scan.** The player switches the web app to `Rare Jewels`, filters to `Sapphire` and sets a 2 Divine threshold. The 3-Mod Price Leaderboard shows the highest-value exact-3-mod Sapphire triples immediately, each with a direct trade link to inspect current market depth.
- **UJ-12 — Rolling check on a 1-mod or 2-mod jewel.** The player finds a magic Sapphire with `#% increased maximum Energy Shield` and `#% increased Critical Damage Bonus`. In the Mod-Synergy Summary, the player filters for that modifier or pair, sees how many curated 3-mod triples it anchors above threshold and which third modifiers pay off, and decides immediately whether to Regal and Exalt.
- **UJ-13 — 4-mod jackpot hunt.** The player switches to the 4-Mod Jackpot Inference tab, filters to an Archetype, sees `2P+2S` quadruples where all `4/4` constituent 3-mod triples are priced high, and expands a row to verify each constituent's live 3-mod trade price.
- **UJ-14 — Archetype curation pass.** After a league week or meta shift on `poe.ninja`, the player reviews triples stuck in `no-listings` or `unresolvable`, adjusts an Archetype's modifier pools, regenerates the deduplicated rare-jewels tracked list, verifies with the check command and commits. The Pi picks up the updated list on the next tick.
- **UJ-15 — Operator profile switch on the Pi.** The player decides to freeze Crafting Bases for patch 1.0 and dedicate the Pi's rate budget to Rare Jewels. The operator sets `POE_SYNC_PROFILE=rare-jewels` on the Pi and restarts the sync service. Root crafting-base files stay untouched while rare-jewel prices publish every 4 hours.

## Capabilities Matrix

| ID | Capability | Owning Epics | OKRs Moved |
| --- | --- | --- | --- |
| **CAP-1 — High-utilization governed pacing & profile routing** | Shared ~88% spread pacer and `POE_SYNC_PROFILE` routing with single lock and Pi tick drift-guard coverage. | E01 | OKR-1, OKR-4 |
| **CAP-2 — Curated archetype & triple workload** | Validated schemas and deterministic generator producing 1,800–3,600 deduplicated valid `Ruby`/`Emerald`/`Sapphire` triples from curated Archetypes. | E02 | OKR-1, OKR-2 |
| **CAP-3 — Exact-3-mod live sync** | Live `trade2` search builder (`GM-68`, `GM-69`), Divine normalisation, fixture-backed dry-run and isolated dataset persistence. | E03 | OKR-1, OKR-2, OKR-4 |
| **CAP-4 — 3-Mod Leaderboard & Mod-Synergy core** | Pure read-time leaderboard ranking/filtering and 1-mod / 2-mod synergy anchor aggregation. | E04 | OKR-3 |
| **CAP-5 — 4-Mod Jackpot Inference core** | Pure read-time `2P+2S` quadruple assembly from $\binom{4}{3} = 4$ constituent 3-mod triples with coverage and floor/median/min metrics. | E04 | OKR-3 |
| **CAP-6 — Lazy-loaded Rare Jewels web mode** | Mode switch in the single GitHub Pages app sharing `DESIGN.md`, lazy-fetching rare-jewel artifacts and rendering all three views without disturbing Crafting Bases. | E05 | OKR-3, OKR-4 |

## Epic map

### E01: Shared pacer speedup and sync profile plumbing

Owns CAP-1. Delivers the ~88% spread pacer tuning in `packages/sync/src/trade/ledger.ts` (preserving dynamic `X-Rate-Limit-*` adaptation and `Retry-After` safety), profile routing via `POE_SYNC_PROFILE` (`crafting-bases` default vs `rare-jewels`), shared `data/sync.lock`, and expanded `OWNED` drift-guard paths in `ops/pi/tick.sh`. Done when `pnpm check` passes, unit tests prove ~88% steady-state utilization across variable bucket shapes without violating `paceBeforeNext`, and Pi tick tests prove both profiles commit only changed owned files while rejecting stray paths. Moves OKR-1, OKR-4.

### E02: Rare-jewel contracts and curated archetype workload

Owns CAP-2. Delivers `packages/contracts/src/rare-jewels/` schemas for Archetypes, exact-3-mod Jewel Triples and rare-jewel dataset/report envelopes; a deterministic `GM-15`/`GM-16`-validated triple generator and curation checker; and the initial owner-approved `data/rare-jewels/tracked.json` (~1,800–3,600 deduplicated triples across `Ruby`, `Emerald` and `Sapphire`, landing from the parallel pool-curation stream). Done when the workload validator passes with zero invalid jewel types, zero mutual-exclusion violations and zero duplicate triples. Moves OKR-1, OKR-2.

### E03: Exact-3-mod trade2 sync pipeline

Owns CAP-3. Delivers `packages/sync/src/rare-jewels/` exact-3-mod search builder (`GM-68`, `GM-69`), pricing step reusing the governed `TradeClient` and shared `data/currencies.json`, offline fixture-backed tests against `fixtures/trade-rare-jewel-exact3-*.json`, and frozen-snapshot immutability tests proving root `data/*.json` never changes under `POE_SYNC_PROFILE=rare-jewels`. Done when dry-run and unit tests pass offline and the first live Pi pass populates `data/rare-jewels/{dataset,sync-report,sync-progress}.json`. Moves OKR-1, OKR-2, OKR-4. Needs E01 and E02.

### E04: Pure valuation core (leaderboard, synergy, 4-mod inference)

Owns CAP-4 and CAP-5. Delivers `packages/core/src/rare-jewels/` pure functions for the 3-Mod Price Leaderboard, 1-mod and 2-mod Synergy Anchors, and `2P+2S` 4-Mod Jackpot Inference with coverage and constituent drill-down (zero I/O, zero EV, zero spawn-weight dependency). Done when unit and property tests verify ranking, active-league isolation (INV-12), `GM-15`/`GM-16` quadruple validity, coverage arithmetic and read-time performance on a 3,600-triple dataset. Moves OKR-3. Needs E02 (can run in parallel with E03).

### E05: Lazy-loaded Rare Jewels web mode and Pages delivery

Owns CAP-6. Delivers `tools/prune-pages.mjs` allowlist support for `data/rare-jewels/*.json`, a lazy-loaded `Rare Jewels` mode switch in `packages/web` sharing `DESIGN.md`, and the three interactive views (3-Mod Leaderboard, Mod-Synergy Summary, 4-Mod Jackpot Inference) with Payout Threshold, Jewel Type, Archetype and modifier filters plus outbound trade links. Done when browser QA confirms zero rare-jewel requests or bundles on initial Crafting Bases load (INV-16), all three views work cleanly on live synced data, and existing Crafting Bases and Advisor tests pass unchanged. Moves OKR-3, OKR-4. Needs E03 and E04.

**Order: E01 and E02 start in parallel; E03 and E04 follow in parallel; E05 ships the UI and Pages publish.**

## Deferred decisions and risks

Continues the shared `OQ-n` numbering from `OQ-47` and `R-n` numbering from `R-18`.

| Id | Decision or question | Who settles it | Needed by |
| --- | --- | --- | --- |
| **OQ-48 — 4-Mod Jackpot default gate and sort** | Minimum constituent coverage to show by default (`3/4` vs `4/4`, recommended: default `4/4` with a toggle to include `3/4`) and default sort metric (`medianDivine` vs `minDivine` vs `floorMaxDivine`, recommended: `medianDivine` descending, tie-break `minDivine` then `floorMaxDivine`). | Owner | Before E04 |
| **OQ-49 — Authenticated 1.0 search bucket on Pi** | Confirm the live `POESESSID`-authenticated 6-hour search bucket in patch 1.0 from the Pi's journal (unauthenticated probe observed `300:21600`, half of September's `600:21600`). Determines whether full-pass cycle time at 3,600 triples sits near ~20 h or ~41 h. | Operator / Architecture | Before E02 workload cap freeze |
| **OQ-50 — Mod-Synergy default ranking** | Whether 1-mod and 2-mod synergy tables sort by `qualifyingCount` first (breadth of profitable completions) or `medianDivine` first (peak payout), with the other as a one-click sort toggle. Recommended: `qualifyingCount` descending, tie-break `medianDivine`. | Owner / UX | Before E04 / E05 |
| **OQ-51 — URL routing for mode switch** | Hash or query parameter (`?mode=rare-jewels` vs `#/rare-jewels`) so a bookmarked Rare Jewels link opens directly in Rare Jewels mode on static GitHub Pages. | Architecture | Before E05 |
| **OQ-52 — Roll-quality visibility on fetched listings** | Whether E03 discards individual listing roll magnitudes (matching `AD-16`) or later stories should note high-roll skew. Recommended: stay strictly on `AD-16` price-only observations in v1. | Owner | Before E03 |

**Risks to the whole.**

- **R-19 — Tighter GGG rate limits lengthen full-pass refresh.** Unauthenticated IP search dropped from `600:21600` to `300:21600` (measured 2026-12-30). Action: ~88% pacer tuning (E01), deduplicated curated triples capped at 1,800–3,600 (E02), and `POESESSID` rotation runbook (`ops/pi/README.md`).
- **R-20 — Curated pool bloat or sparse signal.** Too many niche modifiers multiply triples cubically and dilute signal with `no-listings` entries. Action: per-archetype pool budgets, automated deduplication, OKR-2 yield tracking and UJ-14 pruning.
- **R-21 — Pacer tuning triggers `429` bursts on short buckets.** Aggressive utilization on short windows (`5:10`, `15:60`) could trip penalties if bursty. Action: apply the ~88% utilization factor uniformly per bucket in `spreadBeforeNext`, keep `paceBeforeNext` hard-window floor intact, and verify via CM-1.
- **R-22 — Misreading inferred 4-mod jackpots as live 4-mod prices.** A 4-mod jewel can have zero actual buyers or sell far above/below constituent 3-mod subsets. Action: INV-10 structural badge, explicit `$k/4$` coverage, and constituent drill-down links.
- **R-23 — Patch changes jewel modifier pools or trade pseudo filters.** A patch can rename/remove jewel stats (`GM-39`) or change `pseudo_number_of_affix_mods` semantics. Action: catalogue validation marks missing stats `unresolvable` (`AD-9`, `AD-25`); committed live fixtures (`fixtures/trade-rare-jewel-exact3-*.json`) catch response-shape drift.

## Locked owner decisions

Settled by the owner on 2026-12-30 before PRD authoring.

| Topic | Decision |
| --- | --- |
| Jewel types | Strictly `Ruby`, `Emerald` and `Sapphire` only — never `Diamond`, never `Time-Lost_*`. |
| Workload strategy | Hand-curated modifier pools and `poe.ninja` 1.0 meta archetypes (~1,800–3,600 deduplicated valid `2P+1S` / `1P+2S` triples); no top-down market scanning. |
| Query semantics | Exact 3-mod uncorrupted rare jewels (`rarity: "rare"`, `corrupted: "false"`, `pseudo_number_of_affix_mods: { min: 3, max: 3 }`), any currency normalised via `data/currencies.json`. |
| Capabilities | 3-Mod Price Leaderboard, Mod-Synergy Summary (1-mod & 2-mod), 4-Mod Jackpot Inference (`2P+2S` from 4 constituent 3-mod prices). Explicitly no Regal/Exalt EV. |
| Coexistence | Freeze root crafting-base data verbatim; isolate rare-jewel data and domain code in `rare-jewels/` namespaces; share read-only config/currencies/weights/catalogue, governed `TradeClient`, `POESESSID` and `data/sync.lock`. |
| Pi operation | Single Pi switched via `POE_SYNC_PROFILE` (`rare-jewels` vs `crafting-bases`), with expanded `OWNED` drift guard in `ops/pi/tick.sh`. |
| Pacer speedup | Tune `spreadBeforeNext` from 50% equilibrium to ~88% of GGG's limiting bucket ceiling (~1.76×), preserving dynamic `X-Rate-Limit-*` adaptation and `Retry-After` safety. |
| Web delivery | Single GitHub Pages app with lazy-loaded `Rare Jewels` mode switch sharing `DESIGN.md`. |
| Governance | Separate BMAD v7 initiative under `docs/initiative-rare-jewels/`; game and live `trade2` facts owned in `docs/domain/game-mechanics.md` (`GM-66` to `GM-69`). |
