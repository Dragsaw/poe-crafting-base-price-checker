---
idea: "Rare jewels price intelligence: track curated 3-mod uncorrupted Ruby, Emerald and Sapphire rare jewels, surface 1- and 2-mod synergy anchors, and infer 4-mod jackpots without crafting EV"
goal: "Lock scope, workload strategy, offline Jev curation boundary, query semantics, valuation capabilities, sync budget and coexistence boundaries before requirements and architecture"
status: hardened
created: "2026-12-30"
updated: "2026-12-30"
sources:
  - docs/domain/game-mechanics.md (GM-15, GM-16, GM-35, GM-40, GM-65, GM-66, GM-67, GM-68, GM-69)
  - fixtures/trade-rare-jewel-exact3-search.json
  - fixtures/trade-rare-jewel-exact3-fetch.json
  - docs/prds/prd-poe-crafting-base-price-checker-2026-09-12/prd.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md
---

# Forged idea: Rare jewels price intelligence

Outcome: **hardened**, 2026-12-30. Owner decisions and the live `trade2` exact-3-mod verification spike settle the direction. This file keeps only what is locked, rejected and exposed.

## Locked

- **Jewel types in scope:** strictly `Ruby`, `Emerald` and `Sapphire` only, always. Never `Diamond` and never `Time-Lost_*`.
- **Workload selection and offline Jev curation (`pnpm jewels:curate`):** hand-curated modifier pools and build archetypes informed by `poe.ninja` patch 1.0 meta popularity, generating roughly 1,800 to 3,600 deduplicated valid `2P+1S` and `1P+2S` triples (`GM-67`, `GM-15`, `GM-16`). An offline operator curation CLI (`pnpm jewels:curate`) uses TypeSafe System One (`jev-1.16.0`) to supply atomic `Noul` judgments per candidate triple (cross-slot build coherence, weapon/skill/ailment compatibility, and one `Noul` per UI archetype tag), while deterministic truth-table code applies thresholds and hard-keep overrides to emit static `data/rare-jewels/tracked.json` with committed `archetypeTags`. Jev never runs in `core`, `web`, `advisor` or the Pi sync loop.
- **Exact-3-mod trade query:** uncorrupted rare jewels of the exact jewel type with three unbounded explicit stat filters (`GM-68`) and `pseudo.pseudo_number_of_affix_mods` `{ min: 3, max: 3 }` (`GM-69`), any listing currency (`GM-65`), normalised to Divine via shared exchange rates (`AD-16`, `AD-20`).
- **Three pure read-side capabilities:**
  1. **3-Mod Price Leaderboard** — filterable by jewel type, committed `archetypeTags`, modifier and payout threshold, with direct trade links (`GM-40`).
  2. **Mod-Synergy Summary** — single modifiers and 2-mod pairs that consistently anchor high-value 3-mod jewels, sortable by median Divine price (default above minimum support) or qualifying count.
  3. **4-Mod Jackpot Inference** — valid `2P+2S` quadruples assembled purely from their four constituent 3-mod prices via Synergy-Adjusted Jackpot Score $J(Q)$, Coherence Ratio $B(Q)$ and per-mod leave-one-out $\text{lift}(m)$ (`4/4` default with a `3/4` scarce-subset toggle), at zero extra trade queries.
- **No Regal or Exalt EV:** crafting currency cost is negligible relative to endgame jewel sales, so prices, synergy and 4-mod jackpot assembly are the product. This also removes all dependency on poe2db's absent jewel spawn weights (`GM-66`).
- **Coexistence and frozen snapshot:** root crafting-base data files stay frozen verbatim as the patch 1.0 snapshot, leaving the Crafting Bases view and `packages/advisor` untouched. Rare-jewel data and domain code live in isolated `rare-jewels` namespaces, sharing read-only config, currencies, weights, catalogue, the governed trade client, `POESESSID` auth and one sync lock.
- **Pi sync profile toggle:** one environment switch (`POE_SYNC_PROFILE`) selects `rare-jewels` or `crafting-bases` on the Raspberry Pi, while the publish tick's drift guard owns both namespaces.
- **Shared pacer speedup:** tune the spread pacer from its current 50% equilibrium to roughly 88% of GGG's limiting bucket ceiling (~1.76× throughput), keeping dynamic `X-Rate-Limit-*` header adaptation (`AD-8`) and cross-process `Retry-After` safety (`AD-7`, `AD-8`).
- **One static web app:** add a lazy-loaded `Rare Jewels` mode switch (`?mode=rare-jewels`) to the existing GitHub Pages app, sharing the Rarity Dark Mantine theme (`DESIGN.md`).
- **Separate BMAD initiative:** keep the crafting-base PRD scoped to normal and magic bases; own rare jewels under `docs/initiative-rare-jewels/`.

## Rejected

- **Top-down market scanning of 1–2+ divine listings to discover mods:** irrational dump-tab pricing contaminates discovery with noise and false positives.
- **Runtime AI calls in `core`, `web`, `advisor` or Pi sync:** violates static zero-key delivery (`AD-15`), read-time purity (`AD-1`, `AD-4`) and offline test determinism (`AD-13`). Jev stays strictly in the offline `pnpm jewels:curate` CLI.
- **`Diamond` and `Time-Lost_*` jewels:** distinct pools, mechanics and pricing structures outside the owner's rare-jewel farming loop.
- **Regal and Exalt EV calculation:** negligible orb cost makes EV uninformative, and poe2db publishes no jewel spawn weights (`GM-66`), so EV would require invented priors.
- **Direct 4-mod trade queries:** the combinatorial space of `2P+2S` quadruples explodes the search budget; assembling them from the four synced 3-mod constituents costs zero extra requests.
- **In-game Pick-up Filter or Augment Advisor integration:** jewels drop unidentified and the crafting-base advisor covers magic bases only; rare-jewel lookup is a pre-session and stash-review web job.
- **Second repository or second GitHub Pages site:** duplicates the governed trade client, rate-limit ledger, currency normalisation, Pi runbook and design system.

## Weak points

- **Live unauthenticated rate ceiling is tighter than September's:** the 2026-12-30 unauthenticated probe observed a `300:21600` (50 searches/hr) 6-hour IP bucket rather than the historical `600:21600` (100 searches/hr). Even at 88% pacer utilization (~44 searches/hr unauthenticated), a 1,800–3,600 triple pass takes 41–82 hours without `POESESSID`; authenticated throughput depends on the current 1.0 account bucket (`OQ-49`).
- **Curated coverage blind spots:** a profitable off-meta triple outside the curated pools or pruned by curation thresholds is never priced. Accepted — hard-keep overrides in `pnpm jewels:curate` protect known chase triples, and the owner prefers clean curated signal over dump-tab noise.
- **Inferred 4-mod jackpots are inferred estimates, not live 4-mod quotes:** a 4-mod jewel can command a steep multiplicative premium above its best 3-mod subset, or have thin real demand. The view must mark every 4-mod row as inferred from 3-mod constituents.
- **Roll quality inside `T1`:** rare jewel modifiers have one tier (`GM-66`) with roll ranges (for example 12–18% Energy Shield). Unbounded stat filters (`GM-68`) price the floor of any roll, not max-roll premiums. Accepted (`OQ-52`).
