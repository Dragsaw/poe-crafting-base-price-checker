---
title: "Rare jewels — architecture spine"
template: arch-spine
version: 1.8.0
status: final
created: "2026-12-30"
updated: "2027-01-02"
altitude: initiative
paradigm: "functional core / imperative shell, with rare-jewels submodules in four packages, one chunk runner with two profiles, and offline AI curation"
binds: [E01, E02, E03, E04, E05, E06, E07]
sources:
  - docs/initiative-rare-jewels/initiative-rare-jewels.md
  - docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md
  - docs/initiative-rare-jewels/forge-rare-jewels/forge-rare-jewels.md
  - docs/initiative-rare-jewels/seed/README.md
  - docs/initiative-rare-jewels/seed/jev-curation-report.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md (AD-1, AD-3, AD-4, AD-7, AD-8, AD-9, AD-10, AD-12, AD-13, AD-15, AD-16, AD-17, AD-19, AD-20, AD-24, AD-25, AD-30, revision 64)
  - docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md (AD-32 to AD-43 id allocation)
  - docs/domain/game-mechanics.md (GM-15, GM-16, GM-35, GM-39, GM-40, GM-65, GM-66, GM-67, GM-68, GM-69, GM-70, GM-73 to GM-85, GM-87 to GM-90)
  - fixtures/trade-rare-jewel-exact3-search.json
  - fixtures/trade-rare-jewel-exact3-fetch.json
  - data/weights.json
---

# Rare jewels — architecture spine

## Table of Contents

- [Context and inherited invariants](#context-and-inherited-invariants): OKR bounds, PRD invariants by AD, price checker ADs, facts from the code
- [Coupling radar](#coupling-radar): cross-epic seams and the AD that settles each
- [Design paradigm and boundaries](#design-paradigm-and-boundaries): modules, dependency fence, telemetry
- [AI and probabilistic boundaries](#ai-and-probabilistic-boundaries): where the one model runs
- [Invariants and decisions](#invariants-and-decisions): AD-44 to AD-54
- [Consistency conventions](#consistency-conventions): files, keys, fixtures, names
- [Stack](#stack): inherited versions and the offline API
- [Structural seed and operations](#structural-seed-and-operations): deployment, scaffold, entities, operational bounds
- [Contract index](#contract-index): shared contracts and their paths
- [Capability map](#capability-map): E01 to E07 against the ADs
- [Cross-initiative changes to the price checker](#cross-initiative-changes-to-the-price-checker): what the other spine and PRD now say
- [Explicitly deferred decisions](#explicitly-deferred-decisions): owner and trigger for each
- [Assumptions](#assumptions): A-1 to A-12
- [Open questions](#open-questions): OQ-49

## Context and inherited invariants

**Driving documents.** The [initiative](../initiative-rare-jewels.md) and its [PRD](../prd-rare-jewels/prd-rare-jewels.md) state what to build. The [price checker spine](../../architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md) owns every AD below AD-32. This spine cites those by id. Game facts are cited from [game-mechanics.md](../../domain/game-mechanics.md) by `GM-n`.

**Id ranges.** This spine holds `AD-44` to `AD-54`. The price checker spine allocates the next id, `AD-55`.

**Numeric bounds.**

| OKR | Passable | Good | What binds it here |
| --- | --- | --- | --- |
| OKR-1 — Full-pass time | 72 h | 36 h | AD-45, AD-46, AD-47 |
| OKR-2 — Curated signal yield | 50% | 70% | AD-47, AD-52 |
| OKR-3 — Pre-session lookup time | 60 s | 30 s | AD-49, AD-51 |

**PRD invariants by AD.**

| Invariants | Carried by |
| --- | --- |
| INV-1 to INV-4 | AD-46, AD-47 |
| INV-5, INV-6, INV-8 | AD-48, AD-49 |
| INV-23 | AD-47 |
| INV-7, INV-14 | AD-45, AD-46 |
| INV-9, INV-10, INV-12, INV-19, INV-20 | AD-49 |
| INV-11, INV-25 | AD-54 |
| INV-13, INV-15 | AD-44, AD-46, AD-50, AD-51 |
| INV-16, INV-18, INV-21 | AD-51 |
| INV-17 | AD-52 |
| INV-22 | price checker AD-19 |
| INV-24 | AD-53 |

**Price checker ADs that this spine uses.**

| AD | Short title | Use here |
| --- | --- | --- |
| AD-1, AD-4 | Pure valuation, ranking at read time | Inherited (AD-49) |
| AD-3 | One writer per file | Four more files with the same writers (AD-44) |
| AD-7 | Chunk runner, lock and rotation | Inherited. The runner takes a profile (AD-46) |
| AD-8 | One governed trade client | The spread rule is AD-45 |
| AD-9, AD-10 | Four-state price, provenance | Inherited (AD-48, AD-49) |
| AD-12 | Declared workload | A second workload, one at a time (AD-46) |
| AD-13, AD-15 | No network in tests, no backend | Inherited |
| AD-16, AD-20 | Two cheapest, Divine unit | Inherited (AD-48) |
| AD-17 | Cross-file checks and price trust | Same `partial-pool` rule and trust bounds (AD-46, AD-49) |
| AD-19 | League identity | Inherited. It also states which league Crafting Bases shows after a league change (INV-22) |
| AD-24 | Published artifacts and trade link | Three more artifacts (AD-50) and the same link rule (AD-51) |
| AD-25, AD-30 | Trade catalogue, session cookie | Shared, unchanged |

**Facts from the code and data (2026-12-31).**

- `data/weights.json` holds these jewel pools. No entry on these three types has a `blockedByTags` value. Five suffixes add tags.

  | Jewel type | Prefixes | Suffixes | Pool coverage |
  | --- | --- | --- | --- |
  | `Ruby` | 29 | 24 | `complete` |
  | `Emerald` | 34 | 42 | `complete` |
  | `Sapphire` | 26 | 33 | `partial` |

- The missing `Sapphire` suffix is the one in GM-70. The producer drops it because its source page shows no text for it.
- `packages/sync/src/chunk/` and `packages/core/src/chunk-order.ts` accept only `TrackedEntry` and use fixed root paths.
- `packages/sync/src/pinned-cap.ts` caps pinned entries at half of `minChunkSearches`, which is 1. One pinned entry stops every run.
- `packages/web/src/App.tsx` loads the crafting-base artifacts when it mounts.
- `header-bar.test.tsx` and `level-toggle.test.tsx` fix the children of `[data-header-bar]` and its `aria-current` elements.
- `test/directory-structure.test.ts` caps a directory at 25 files and forbids a nested `index.ts`.

## Coupling radar

| Signal | Epics | Settled by |
| --- | --- | --- |
| Spread rule of the shared pacer | E01, E03 | AD-45 |
| Profile paths, lock, penalty memory and publish tick | E01, E03 | AD-46 |
| One runner for two entry types | E01, E03 | AD-46 |
| Entry schema, canonical key and slot of each stat | E02, E03, E04, E05 | AD-47 |
| Curation method and AI fence | E02 | AD-52 |
| Search body and dry-run fixture | E03 | AD-48 |
| Row shapes, filters and order | E04, E05 | AD-49 |
| Published files, mode router and lazy code | E05 | AD-50, AD-51 |

## Design paradigm and boundaries

**Paradigm.** Functional core and imperative shell, as in AD-1. Rare-jewels code lives in submodules of four of the five existing packages. `advisor` has none.

```mermaid
flowchart LR
  subgraph offline[Operator machine only — AD-52]
    curate[tools/jewels-curate]
  end
  subgraph runtime[Runtime packages — no AI]
    contracts[contracts/src/rare-jewels]
    core[core/src/rare-jewels]
    sync[sync/src/rare-jewels]
    web[web/src/rare-jewels]
  end
  curate --> contracts
  curate --> core
  core --> contracts
  sync --> contracts
  sync --> core
  web --> contracts
  web --> core
```

**Enforcement.** `depcruise.rules.mjs` forbids an import from `packages/` to any file of `tools/`. `tools/boundary-check/` holds one forbidden edge for each rule, and the edge for this rule starts in `sync`. A source scan test also fails when a file under `packages/` contains the TypeSafe host, the key name or the name `jewels-curate`.

**Telemetry.** No new report field is necessary.

| Measure | Read from |
| --- | --- |
| OKR-1 | `data/rare-jewels/dataset.json` over the tick commits of the first full pass: from the earliest `lastAttemptedAt` to the latest first attempt of an active entry |
| OKR-2 | `data/rare-jewels/dataset.json`: `priced` entries over active entries |
| OKR-3 | The owner's timed check. No client telemetry (AD-15) |
| CM-1 | The `429` lines in the journal of `poe-sync` |
| CM-2 | The owner's note at each curation pass |

## AI and probabilistic boundaries

One probabilistic model is in use: TypeSafe Jev, in the offline curation tool (AD-52).

- **Deterministic control:** Jev returns two probabilities for each candidate. Code in the tool makes each decision.
- **Fallback:** without Jev, the committed list still serves sync and web. The operator can also edit the committed list by hand and run the check of AD-47.
- **Spend and quality limits:** AD-52 sets the token cap, the request cap and the test set that a new model version must pass.

## Invariants and decisions

### AD-44 — Rare-jewels namespaces inside the existing packages

- **Binds:** all (INV-13, INV-15)
- **Prevents:** a sixth package, and writes into the frozen crafting-base files.
- **Rule:**
  - Code lives in `packages/{contracts,core,sync,web}/src/rare-jewels/`. Curation lives in `tools/jewels-curate/`.
  - Each package exports its rare-jewels symbols from its root `src/index.ts`.
  - Data lives in `data/rare-jewels/`: `tracked.json`, `dataset.json`, `sync-report.json` and `sync-progress.json`.
  - The rare-jewels profile only reads `data/config.json`, `data/currencies.json`, `data/weights.json` and `data/catalogue/`.
  - `advisor` imports no rare-jewels symbol.
- **Why:** the existing build, test and lint plumbing covers a submodule without new configuration.

### AD-45 — Spread rule at 65% of each limit (amends AD-8)

- **Binds:** E01, E03 (INV-7, OKR-1, CM-1)
- **Prevents:** a pace that leaves half of the allowance unused, and bursts that cause a `429`.
- **Rule:** `spreadBeforeNext` in `packages/sync/src/trade/ledger.ts` computes one gap for each bucket and waits for the largest.
  - `threshold = floor(0.65 × hits)`.
  - Below the threshold, the gap is `seconds / (0.65 × hits)`.
  - From the threshold up, the gap is `seconds / (hits − used)`. A bucket with one hit always uses this gap.
  - A full bucket or an active penalty waits as before.
  - `TARGET_UTILIZATION = 0.65` is one named constant. Every `hits` and `seconds` value comes from the response headers.
- **Effect:** the gap almost doubles at the threshold. On `300:21600` it goes from 111 s to 206 s. The step is deliberate: it leaves room for other traffic on the same address.
- **Modelled rate:** a closed-loop model of one sliding window gives these values. They are not measurements.

  | Bucket | Share of the limit | Searches per hour |
  | --- | --- | --- |
  | `300:21600` | 64.6% | 32.3 |
  | `600:21600` | 64.8% | 64.8 |
  | `1200:21600` | 64.9% | 129.8 |
  | `30:300` | 60% | not limiting |
  | `15:60` | 54% | not limiting |
  | `5:10` | 46% | not limiting |

- **Verification:** a closed-loop test with a sliding window runs each bucket shape. It asserts that `used` never reaches `hits`, and that the 6 h buckets hold a share from 64% to 65%.
- **Why:** the short buckets lose little, because the 6 h bucket limits the pass.
- **Why 65%:** owner decision, 2026-12-31. The trade API blocked the owner's home address for one hour. The host was at 313 of 600 searches in 6 h, at about 80 per hour, and the owner made price checks from the same address. The shared address limit is the likely cause, but this is not proven. The owner chose a value between the old 50 per hour and the 80 of that day.

| Option | For | Against | Verdict |
| --- | --- | --- | --- |
| Fixed gap, then a step at 65% | Two branches, and room for other traffic | One long gap at the threshold | Chosen |
| Fixed gap everywhere | Simplest | It can spend the last hit when another process shares the address | Rejected |
| A ramp inside the last 35% | No step | More code for no gain on the limiting bucket | Rejected |

### AD-46 — One runner, two sync profiles (extends AD-3, AD-7, AD-12)

- **Binds:** E01, E03 (INV-2, INV-7, INV-13, INV-14)
- **Prevents:** a copied runner, a sync during a live penalty after a switch, and a publish tick that commits frozen files.
- **Rule:**
  - **Selection:** `POE_SYNC_PROFILE` is `crafting-bases` or `rare-jewels`. Unset or blank means `crafting-bases`. Any other value exits `1` before the lock and before any request.
  - **Where it is read:** `sync`, `sync:batch` and `sync:auth-status` read it from the environment or `.env`. `sync:dry` reads only the process environment, so an offline run never loads secrets.
  - **Paths:** each profile has its own `tracked`, `dataset`, `sync-report` and `sync-progress` path. Both use `data/sync.lock` and the shared inputs of AD-44.
  - **Profile descriptor:** the runner takes one object. It holds the paths, the tracked-file parser, the key function, the entry order, the pricing step and the run-start checks. The crafting-bases descriptor is the default, so its callers do not change.
  - **Places that take the descriptor:** `runChunk` and its helpers, `chunkOrder`, `buildDatasetFile`, `checkPinnedCap`, `inputSignature`, `WaitPorts`, `isRefusal` and `auth-status`. An error message names the path of the active profile.
  - **Sequence:** the change that adds the descriptor lands first, in E01, and changes no behaviour. The penalty memory and the publish tick follow in E01. E03 adds the rare-jewels descriptor.
  - **Penalty memory:** a run reads both progress files, and in a session also the times that no write took (AD-8). It honours the later `notBefore`, and the `authHoldOffUntil` that price checker AD-30 selects. It never writes the file of the other profile. An absent file counts as no pause. A session that waits without an end time, for example for the repair of the other file, continues when that file changes. A wait with an end time ignores that change.
  - **Run-start checks for rare jewels, in this order:**
    1. The catalogue check. A missing entry stat marks that entry `unresolvable` (AD-9).
    2. The legality check of AD-47. A violation refuses the run and writes a record that names the check.
    3. The league check of AD-19.
  - **Partial pool:** a stat that is missing from a `partial` pool gives `unvalidated: partial-pool`, as in AD-17. It never refuses the run. An absent Weights File gives `weights-absent`.
  - **Refusals:** a refusal from check 2 counts as a refusal in `isRefusal`. The session then waits for an input change and does not retry.
  - **Publish tick:** `ops/pi/tick.sh` reads the profile from the same `.env` as the service. It extracts that one line and does not source the file. It owns the three output files of the active profile and `data/currencies.json`.
  - **Staging:** the tick stages an owned path that exists or that git tracks. A deleted owned file is therefore staged.
  - **Switch:** the operator stops the service, runs one tick, changes `.env` and starts the service. The tick publishes the last output of the old profile. If the operator omits that tick, the next one exits `3` and names the files.
  - **Omitted tick:** the operator keeps the new profile, stops the sync, and commits the named files by hand. The next tick pushes that commit. The operator does so only when the session log shows that the files are unpublished output of the old profile. Any other change to them is a wrong write, and the operator restores the files from git. The tick never commits them itself, because it cannot tell the two apart (INV-13).
  - **Search allowance:** the sync writes the search limits of its last response into `.sync-auth-status.json`. `sync:auth-status` prints them, so that OQ-49 has evidence.
- **Why:** one runner keeps one lock rule, one rotation rule and one failure path.

### AD-47 — Tracked triples and their check

- **Binds:** E02, E03, E04, E05 (INV-1 to INV-4, INV-19, INV-23)
- **Prevents:** two prices for one triple, a price of an earlier search that shows as a present one, labels that drift from the pools, and a slot that no reader can find.
- **Rule:** `packages/contracts/src/rare-jewels/` defines `data/rare-jewels/tracked.json`, `schemaVersion` `1.0.0`.

  ```text
  archetypes: [{ id, name, jewelType, summary, prefixStatIds[], suffixStatIds[] }]
  entries:    [{
    kind: 'rare-jewel-3mod',
    jewelType: 'Ruby' | 'Emerald' | 'Sapphire',
    split: '2P+1S' | '1P+2S',
    statIds: [id, id, id],        sorted by code unit, all different
    archetypeTags: [id, ...],     sorted, no duplicate, at least one
    status: 'active' | 'pruned',
    prunedReason?: string         present only when pruned
  }]
  ```

  - **Reuse:** `StatIdSchema`, `PrunedReasonSchema` and `compareByCodeUnit` come from the existing contracts. `status` is `CurationStatusSchema` without `pinned` (A-8).
  - **Pruned entries stay:** each pruned candidate is a tombstone with its reason, as in AD-12.
  - **Key:** `rareJewelCanonicalKey` serialises `["rare-jewel-min3", jewelType, id, id, id]`. Tags and status are not part of it.
  - **Key and search:** the first element of the key names the search that gives the price. It is not the `kind` of the entry. A change to what the search of AD-48 finds takes a new first element. Each earlier result then has an unknown key, so sync and page treat its triple as never searched, and the next write of the dataset drops it. The trade pauses in `sync-progress.json` have no key and stay (INV-7). `rare-jewel-3mod` was the element of the search for exactly three modifiers. Never use it again for a key.
  - **Slot of a stat:** the archetype pools give the slot. The file is the only source, so readers do not need the Weights File.
  - **Load refuses each of these:**
    - a duplicate key
    - an unknown tag, or a tag of another jewel type
    - a stat in both slots of one jewel type
    - a stat outside the pools of its tags
    - a `split` that disagrees with the slots
  - **Other files:** `dataset`, `sync-report` and `sync-progress` use the existing envelopes with this key. `CrossFileCheckSchema` has one new value for each rare-jewels legality check.
  - **Check command:** `pnpm rare-jewels:check` runs the legality check offline. It exits `1` on a violation. It lists unvalidated entries and does not fail on them.
  - **Legality:** a triple must obey GM-15 and GM-16 as the Weights File states them, with each stat in the pool of its slot.
    One pure function in `packages/core/src/rare-jewels/` holds the check, as in AD-17. The check command, the curation tool and the run start of AD-46 call it.
- **Why:** the producer of the Weights File can lag behind the game. GM-70 is the present case: 48 active triples are unvalidated, and none is a violation.

### AD-48 — Search body and price for a triple

- **Binds:** E03 (INV-5, INV-6, INV-8)
- **Prevents:** a price from a jewel without one of the three modifiers, and a dry run that prices nothing.
- **Rule:**
  - `buildRareJewelSearchBody` in `packages/sync/src/rare-jewels/` emits this shape in this key order.

    ```json
    {
      "query": {
        "status": { "option": "securable" },
        "type": "<jewelType>",
        "stats": [
          {
            "type": "and",
            "filters": [
              { "id": "<statIds[0]>", "value": {}, "disabled": false },
              { "id": "<statIds[1]>", "value": {}, "disabled": false },
              { "id": "<statIds[2]>", "value": {}, "disabled": false }
            ]
          }
        ],
        "filters": {
          "type_filters": { "filters": { "category": { "option": "jewel" }, "rarity": { "option": "rare" } } },
          "misc_filters": { "filters": { "corrupted": { "option": "false" } } }
        }
      },
      "sort": { "price": "asc" }
    }
    ```

  - The body has no filter on the number of modifiers, so a jewel with a fourth modifier is also a result (PRD INV-5).
  - The price follows AD-16 and AD-20: one search, at most one fetch, listings sorted in Divine (GM-35), mean of the two cheapest. The missing-rate rule of AD-20 holds here too, by owner decision of 2026-12-31.
  - **Mirror rate:** `data/currencies.json` holds a `mirror` rate. `pnpm currencies:refresh` adds the entry when it is absent, and refreshes it as it does the others. The tick commits it, so nobody edits the file by hand.
  - **Mirror serves this profile only** (PRD OQ-54, an owner decision of 2026-12-31). The crafting-bases profile leaves the rate out before it resolves its rates. Its prices, its published rates and its report records stay as they are (AD-20).
  - A price state follows AD-9. Roll values are not stored (OQ-52).
  - **Fixtures:** `fixtures/trade-rare-jewel-exact3-search.json` and `-fetch.json` are live captures of one active `Sapphire` triple. They come from the earlier search for exactly three modifiers. Each listing in them also satisfies the present search, but they do not show what the present search returns. Their names stay outside the digest pattern, so `fixtures:record` does not delete them.
  - **Dry run:** the rare-jewels dry run maps the search request of that triple, and the fetch that follows it, to those two files. Every other request stays `unrecorded`. The test asserts that this triple is `priced`.
- **Why:** an owner decision of 2026-12-31 (PRD, *Owner decisions*). Too few jewels with exactly three modifiers are listed. A-12 holds what is not measured yet.

### AD-49 — Read-time derivations

- **Binds:** E04, E05, E07 (INV-8 to INV-12, INV-19, INV-20, OQ-48)
- **Prevents:** two readings of the PRD rules, and a figure with no input shown as a number.
- **Rule:** `packages/core/src/rare-jewels/` implements the PRD's *Price and view rules*. The PRD owns the formulas. This AD settles only what the PRD leaves open.
  - **Input:** the tracked file, the dataset, the active league, the clock, a filter and optionally the Weights File. The filter holds `jewelType`, `archetypeTags`, `statIds` and `threshold`. `core` filters and orders, and `web` does not (AD-4).
  - **Priced:** a `priced` observation of an active entry in the active league. A price at the published minimum of AD-20, 0.0001 Divine, counts as priced.
  - **`rankRareJewels`:** orders by price, then `sampleSize`, both descending, then the entry key. It returns the unpriced entries grouped by price state. A price from another league resolves to `league-mismatch`, as in AD-19.
  - **`inferFourModJackpots`:** pairs each two-prefix triple set with each two-suffix set. The slot comes from AD-47. All four triples must be active.
    - With a Weights File it also applies GM-15 and GM-16 to the whole set. Without one it relies on the four triples, because each pair of modifiers occurs in at least one of them.
    - A row needs a price above the published minimum of AD-20 in each priced constituent, at `coverage` 3 and 4. The dataset schema refuses 0, so a test for a positive price never fails. `sync` and `core` read that minimum from one constant in `packages/contracts`.
    - A scarce row needs `no-listings` on the fourth triple, with `lastSearchLeague` equal to the active league.
    - `lift` is absent for all four modifiers when `coverage` is 3.
    - The key is `["rare-jewel-4mod", jewelType, p1, p2, s1, s2]`, with each pair sorted by code unit.
    - The order is `coverage`, `jackpotScoreDivine` and `coherenceRatio`, all descending, then the key.
    - `archetypeTags` is the intersection of the four tag sets. An empty list means a mixed set, which matches no chosen archetype.
    - Each row holds `inferred: true`, `coverage`, the four constituents with their price state and link fields, and `lift`.
  - **Trust:** `entryTrust` takes `Pick<TrackedEntry, 'status'>`, so both modes use the same age and sample bounds.
  - **No weights:** the code never reads `ModifierWeight.weight` (INV-11).
  - **Ended:** the synergy summary of this AD and its names ended with E07. AD-54 holds what replaced it.
  - **Budget:** the leaderboard and the jackpots together take under 100 ms on 3,600 triples, checked by hand. `packages/core/src/rare-jewels/budget.data.test.ts` holds the timed gate at 250 ms, under the `RANK_BUDGET_TIMING` rule of `AGENT-WORKFLOW.md`.
- **Why:** pure functions over published files need no new sync work and no new request.

### AD-50 — Published rare-jewels artifacts (extends AD-24)

- **Binds:** E05 (INV-15, INV-16)
- **Prevents:** a build that deletes the new files, and a Crafting Bases load that fetches them.
- **Rule:**
  - `ALLOWLIST` in `tools/prune-pages.mjs` holds the seven root artifacts and three optional ones: `rare-jewels/tracked.json`, `rare-jewels/dataset.json` and `rare-jewels/sync-report.json`.
  - `ARTIFACTS` in `packages/web/src/load/artifacts.ts` keeps its seven entries. The rare-jewels loader has its own descriptor set.
  - `prune-allowlist.test.ts` compares `ALLOWLIST` with the union of both descriptor sets.
  - `rare-jewels/sync-progress.json` is never published.
- **Why:** the loader descriptors stay the one source, so the build and the page cannot disagree.

### AD-51 — Mode router and lazy Rare Jewels mode

- **Binds:** E05, E07 (INV-10, INV-15, INV-16, INV-18, INV-21, OQ-51)
- **Prevents:** one mode that fails because of the other, and new code or requests in Crafting Bases.
- **Rule:**
  - **Router:** a thin component above the present `App` reads `?mode`. `rare-jewels` opens Rare Jewels. An absent or unknown value opens Crafting Bases.
  - **Address:** a mode change calls `history.replaceState`. It adds no history entry and does not reload the page.
  - **Isolation:** the present `App` mounts only in Crafting Bases. Rare Jewels code loads through `React.lazy`, and its data loads when it mounts.
  - **Data of the mode:** its three artifacts, `config.json` and `catalogue/stats.json`. The first view that reads `weights.json` adds it as optional. The mode never fetches the root `tracked.json` or `dataset.json`.
  - **Failure:** a refused or failed file shows a failure state in this mode only, with a retry. An error boundary catches a lazy chunk that fails to load, for example after a new deployment, and offers a reload.
  - **Absent data:** an absent `tracked.json` or `dataset.json` is the empty state, not a failure.
  - **Mode switch:** it sits above the header bar, outside `[data-header-bar]`.
  - **Threshold:** the mode stores its Payout Threshold under its own `localStorage` key.
  - **Trade link:** AD-24's rule holds: active entry, `lastSearchId` present and `lastSearchLeague` equal to the active league. The link of the Craft tab has no stored search and follows AD-54.
  - **Words and look:** `EXPERIENCE.md`, *Rare Jewels mode*, owns strings, states and controls. `DESIGN.md`, *Rare Jewels mode*, owns tokens.
- **Verification:** a test proves that `/` does not load the lazy module. A test proves that a refused root file does not block `?mode=rare-jewels`. The last browser check runs on the built and pruned `dist`.
- **Why:** a query parameter works on static hosting without a router dependency or a Vite change.

### AD-52 — Curation method and its fence

- **Binds:** E02 (INV-1 to INV-4, INV-17)
- **Prevents:** a later curation run that changes the list because the method changed, and AI calls or keys in the runtime.
- **Rule:** the [approved seed](../seed/README.md) is the first list. The tool does not run again to make it. `pnpm jewels:curate` repeats the method below when the operator changes the pools.
  - **Terms:** a *Noul* is a yes-or-no question that Jev answers with a probability from 0 to 1. A *hole-heal* promotes the one triple that keeps an otherwise strong jackpot from having four active triples.
  - **Candidates:** code combines the prefix and suffix pools of each archetype into every legal triple. It keeps one copy of each triple across archetypes.
  - **Tags:** `archetypeTags` lists each archetype whose pools hold all three stats. Jev decides no tag.
  - **Questions:** two Nouls for each candidate.

    | Id | Question |
    | --- | --- |
    | `no_clash` | Are these three jewel modifiers mechanically compatible on one build per `poe2_mechanical_rules`? |
    | `single_build_synergy` | Would a single build in `active_1_0_archetypes` want all three modifiers on an endgame rare jewel? |

  - **Request:** one request holds up to 100 triples of one jewel type, which is 200 Nouls. They share one `state` with the build archetypes and the mechanical rules. Each Noul carries the three modifier texts and its true and false criteria.
  - **Decision, first gate:**

    | Condition, first match wins | Result |
    | --- | --- |
    | `no_clash` < 0.70 | pruned, `mechanic_clash` |
    | `single_build_synergy` < 0.30 | pruned, `split_or_weak_synergy` |
    | `single_build_synergy` < 0.70 | pruned, `borderline_synergy_below_0_70` |
    | otherwise | active, `jev_pass` |

  - **Decision, hole-heal gate:** it runs once, on the results of the first gate. It looks at each legal four-modifier set inside one archetype that has exactly one pruned triple. It makes that triple active, `4mod_hole_heal`, when all of these hold:
    - its `no_clash` is at least 0.90 and its `single_build_synergy` is at least 0.55
    - each of the other three has a `no_clash` of at least 0.90
    - the mean `single_build_synergy` of the other three is at least 0.92
  - **Exceptions by hand:** a committed file can force a canonical key to active or pruned after both gates. A key in both lists, or a key that is not a candidate, exits `1`. The seed used no exception.
  - **One place:** questions, criteria and thresholds live in one module each under `tools/jewels-curate/`. The model id `jev-1.16.0` is one constant there.
- **HTTP contract:** `POST https://api.typesafe.ai/v1/systemone`, with the header `Authorization: Bearer <TYPESAFE_API_KEY>`.

  ```text
  request:  { model, state, questions: { "<triple>__<question>": { type: "noul",
                instructions: { question, modifiers: [text, text, text] },
                criteria: { true: text, false: text } }, ... } }
  response: { model, answers: { "<same key>": { type: "noul", noul: 0..1 }, ... },
              usage: { input_tokens, output_tokens } }
  ```

- **Limits:**
  - `--dry-run` prints the number of candidates and requests, an estimate of the input tokens and the limits of a run. It sends nothing.
  - One live run is active at a time, and a lock file enforces this. One request runs at a time. A run stops at 100 requests or 1,800,000 input tokens (A-10).
  - A `429` or `5xx` answer receives at most five attempts. The wait follows `Retry-After`, or doubles up to 15 s. Any other error exits `1` at once.
  - A missing or malformed answer is an error, never a "no". The run saves the complete answers of that request, then exits `1`.
  - Finished answers go to a checkpoint file that git ignores. Its key holds the model id, a digest of `state` and questions, and the triple. A new run resumes from it.
- **Quality gate:** the 25 calibration cases of the seed run become a committed test set. A change of model, state or question must first pass it: each positive case active and each negative case pruned. The edge cases are listed for the operator and do not gate (A-3). The seed run gave 14 positive, 7 negative and 4 edge cases. Four more negative cases come from pruned triples of the seed.
  - **Retirement (A-11):** the operator can retire a case that no longer describes a real build. The case stays in `calibration.ts` with the reason, and it does not gate. The operator can also add a case.
  - **Minimum (A-11):** at least 10 positive and 5 negative cases gate. Each jewel type keeps at least one positive and two negative cases, so that a prompt that approves every triple of one type fails. A run with fewer exits `1` before it reads the key.
  - **Failure message:** it names each wrong case and `calibration.ts`.
- **Output:** the tool writes `data/rare-jewels/tracked.json` in the format of AD-47. Before the write, it prints the difference to the list at `HEAD` by key. When the file on disk has uncommitted changes, it also prints the difference to that file. When the file changes during the run, the tool does not write and exits `1`. The operator reviews and commits the list.
- **Tests:** an injected HTTP port answers every test. No test calls the API.
- **Build registration:** `tools/jewels-curate/` joins three hand-written lists: `tsconfig.tools.json`, the `root` project of `vitest.config.ts`, and `TARGETS` in `test/hand-listed-coverage.test.ts`. Its data test lives in `packages/sync/src/rare-jewels/`.
- **Why:** the method is the one that the owner's approved list came from, so a difference in a later run means a changed input.

### AD-53 — Stash search texts

- **Binds:** E06 (INV-16, INV-24, CAP-7)
- **Prevents:** a text that misses a triple that the page claims, a wait after the click, and a second reading of the game's search rules.
- **Rule:**
  - **Form:** `emerald "a|b" "c|d"`: the plain type word, then groups that must all match (GM-77). Lower case, at most 250 characters (GM-74), and at most ten groups, which is what the in-game test proves. The text never holds the exact line `^emerald$` (GM-85).
  - **Construction:** each group holds at least one piece of each chosen triple. A chosen triple can therefore never be lost. The builder adds the group that removes the most wrong kinds for each character. It stops at the share of OQ-56 or when no group fits. Seeded tries decide whether a list fits, so "does not fit" is a search result and not a proof.
  - **Values:** the limit of OQ-55 and the share of OQ-56 are two named constants in one file. The caller gives every active triple of the type (OQ-57).
  - **Jackpot:** all triples at or above the limit are chosen, and all characters may serve accuracy. **Good:** triples join by price, highest first. A triple that breaks the share is left out. Several orders run from a fixed seed, and the one with the highest total price wins. The characters that are left then serve accuracy.
  - **Piece:** a part of the modifier's stat line with only letters and spaces, at least four characters, or five for a single word, with no space at either end. It may end in `$` or start with `^\d.+` (GM-81). It matches no fixed line of a jewel, no tag and no header word (GM-75). It matches no affix name, unless the stat line of that modifier holds the piece too. A stat line has more than one possible wording, for example with and without a `+`. A piece matches all of them or none.
  - **Check:** before the page offers a text, it tests the text again on rebuilt item texts. The stated counts come from this test and not from the construction.
  - **Kinds:** two prefixes and two suffixes of the pool that GM-15 and GM-16 allow together.
  - **Jewel pool:** the modifiers of one type with slot, item text, affix name and the pairs that can exist together. A pure function makes it from `weights.json`, the stat catalogue, the archetype pools and one table of affix names in `core`. The table comes from the public data of poe.re, because `weights.json` holds no names. A data test fails when a modifier of a pool has no name.
  - **Delivery to the page:** `pnpm jewels:pools` writes the three pools to `packages/web/src/rare-jewels/stash-search/jewel-pools.json`, a committed file. The web worker that builds the texts bundles it, so it loads with the worker and only when Rare Jewels opens (INV-16, AD-51). It is no published artifact of AD-50: it needs no schema, no loader descriptor and no row in the allowlist, and the page does not fetch `weights.json` for it. A data test fails when the file differs from the pools of the committed data.
  - **Missing pool:** the searches are off with a reason. The three views work.
  - **Place:** a pure function in `packages/core/src/rare-jewels/`. `web` runs it away from the main thread after the data or the Payout Threshold changes, and never on the click. A click copies a finished text.
  - **Budget:** under 8 s for all six texts in the background, and no step on the main thread above 50 ms. `packages/core/src/rare-jewels/stash-search-budget.data.test.ts` holds the timed gate.
- **Rejected:** one text for all types (PA-14), one group for each triple (too long), and guessed Jackpot Scores as input (INV-10).
- **Why:** the game reads each line alone (GM-82), so a text cannot say "these three or those three" directly. A list of groups that all must match can say the same.

### AD-54 — Craft chances

- **Binds:** E07 (INV-8, INV-11, INV-12, INV-16, INV-19, INV-25, CAP-8)
- **Prevents:** a sampled chance, a second reading of the exclusion rules, a page that stops while it computes, and a half-priced type that ranks as a complete one.
- **Rule:** the PRD's *Craft tab* owns the rule of a craft, a hit and the order.
  - **Two halves:** `craftChances` needs the jewel pool, so it runs in the worker. `craftBoard` needs the filters, the clock and the trust marks, so it runs on the page. Both are pure functions in `packages/core/src/rare-jewels/`.
  - **`craftChances`:** takes a pool, every active triple of the type (`stashSearchTriples`) and the Payout Threshold. It returns one row for each modifier and for each pair of one prefix and one suffix that can stand together, also when the chance is 0. So a missing pair means that no magic jewel can hold it.
  - **Chance:** each row holds the chance of a hit and of a jackpot, as `{ share, withoutRough, atMost }`. `withoutRough` leaves out the hits that only a price with a trust mark makes, and `stashSearchTriples` says which prices have one. The jackpot limit is `JACKPOT_LIMIT_DIVINE` of AD-53. `atMost` adds the finished jewels without a hit that hold an active triple without a price (INV-25). The page compares the three at the precision that it prints.
  - **Exact sum:** the function adds the probability of each finished jewel over every order of the additions. It uses no random number. Each step divides by the count of modifiers that can still join at that step.
  - **Legality:** only the pool's `excludedPairs` decide (AD-53). Those pairs are barred in both orders. A block in one order only (GM-16) would need the order too. No jewel modifier has one now, and a data test fails when one appears.
  - **`craftBoard`:** takes the `RareJewelInput` and the chances of each type. It drops the rows with no chance of a hit, applies the three filters, orders, adds the best third modifiers with the trust of each price and the count of triples that can still be one (INV-8), and splits the types into complete ones and ones that are still being priced. The bound of PA-15 is one named constant. The ranked part says if it can have the player's choice, and each type that is still being priced says if it has a row or can still get one. So the page reads no tracked entry for that.
  - **Filters:** no filter except the Payout Threshold reaches `craftChances`. A change of another filter starts no new computation.
  - **Worker:** the worker file and the pool file of AD-53 serve both. A request names its kind. The Craft tab starts an instance of its own when it opens and stops it when it closes, because a running build of stash texts cannot stop and can take seconds. Crafting Bases loads none of it (INV-16).
  - **Threshold change:** the tab keeps the last list until the new answer arrives. Its column label prints the limit of the list that it shows, so label and figures always agree.
  - **Failure:** when the worker or the pool does not load, the tab says so. The other views work.
  - **Trade link:** the page writes the search into the address (GM-88): the jewel type, rarity `magic`, uncorrupted, and the modifiers of the row, with the listing status that AD-48 uses. For a single modifier it also asks for one empty modifier slot (GM-90). One function makes the address, so the form can change in one place. GM-89 gives another form, without an order, if the site no longer accepts this one. The page never opens or prefetches a link by itself, because each load costs the visitor one search of their own allowance.
  - **Budget:** under 1 s for all three types in the worker, and no step above 50 ms on the main thread. `packages/core/src/rare-jewels/craft-budget.data.test.ts` holds a timed gate for each: the chances of the three types, and `craftBoard` on the page.
- **Rejected:** random trials (PRD), the computation on the main thread (it needs the pool file, AD-53), one queue for both kinds of request (the tab would wait for the texts), and a fetch of `weights.json`.
- **Why:** the pool, the legality and the prices exist already, so a chance needs no new data and no new request.

## Consistency conventions

| Concern | Convention |
| --- | --- |
| Inherited | Every convention of the price checker spine holds in `rare-jewels/`. |
| Files | kebab-case, at most 25 files in a directory, no nested `index.ts`. |
| Keys | `rare-jewel-min3` and `rare-jewel-4mod` arrays with stat ids sorted by code unit. |
| Fixtures | `fixtures/trade-rare-jewel-*.json`, without personal identifiers, outside the digest pattern. |
| Names | `prunedReason`. No other spelling. |
| Live data in tests | A check of a committed `data/` file goes in a `*.data.test.ts` file. Other tests use a small frozen list. |

## Stack

The price checker spine holds the versions: Node 24.21.0, TypeScript 6.0.3, pnpm 12.5.1, React 19.3.0, Vite 8.3.0, Mantine 9.6.1, Zod 4.6.5, Vitest 5.0.1, ESLint 10.11.0, dependency-cruiser 18.4.0.

| Name | Version | Use |
| --- | --- | --- |
| TypeSafe System One | `jev-1.16.0` over HTTP, with native `fetch` | Offline curation only. No npm package |

## Structural seed and operations

**Deployment.** The sync host keeps its one service and one timer. AD-46 states the switch. GitHub Pages publishes both modes in one build, and `pnpm check` gates that build.

**Rollout.** After E03 merges, the operator switches the host and completes one full live pass. That pass reads OKR-1, OKR-2 and CM-1, answers OQ-49, and tests A-12.

**Rollback.** The operator switches the profile back. The crafting-base files are unchanged, so nothing needs a restore.

```text
data/rare-jewels/             tracked, dataset, sync-report, sync-progress
packages/contracts/src/rare-jewels/
packages/core/src/rare-jewels/
packages/sync/src/rare-jewels/
packages/web/src/rare-jewels/
tools/jewels-curate/
docs/initiative-rare-jewels/seed/
```

```mermaid
erDiagram
  Archetype ||--o{ RareJewelTrackedEntry : "tags"
  RareJewelTrackedEntry ||--o| DatasetEntry : "canonical key"
  DatasetEntry ||--o| PriceObservation : "when priced"
  RareJewelTrackedEntry }o--o{ CraftRow : "read time"
  RareJewelTrackedEntry }o--o{ InferredJackpot : "four of, read time"
```

| Concern | Bound |
| --- | --- |
| Workload | 2,982 active triples now, and 1,800 to 3,600 as the lasting band |
| Full-pass time | PRD OKR-1 table, from the rates of AD-45 |
| Pass interruptions | The publish tick stops the service every 4 h. The modelled times leave that out |
| Published size | Estimated 1.5 to 3 MB before compression, loaded only in this mode |
| Curation cost | About 40 requests for the present pools. The seed run cost about 0.05 USD |

## Contract index

| Contract | Status | Owning epic | Canonical path |
| --- | --- | --- | --- |
| Spread rule | proposed (AD-45) | E01 | `packages/sync/src/trade/ledger.ts` |
| Sync profile and paths | proposed (AD-46) | E01 | `packages/sync/src/rare-jewels/` |
| Profile descriptor of the runner | proposed (AD-46) | E01 | `packages/sync/src/chunk/` |
| Tracked file, entry and key | proposed (AD-47) | E02 | `packages/contracts/src/rare-jewels/` |
| Curation method | proposed (AD-52) | E02 | `tools/jewels-curate/` |
| Search body and pricing step | proposed (AD-48) | E03 | `packages/sync/src/rare-jewels/` |
| Read-time derivations and row shapes | proposed (AD-49) | E04 | `packages/core/src/rare-jewels/` |
| Published files and loader descriptors | proposed (AD-50, AD-51) | E05 | `packages/web/src/rare-jewels/` |
| Jewel pool and search texts | proposed (AD-53) | E06 | `packages/core/src/rare-jewels/` |
| Craft chances and the Craft tab | proposed (AD-54) | E07 | `packages/core/src/rare-jewels/` |

## Capability map

| Epic | Capability | Lives in | Governed by |
| --- | --- | --- | --- |
| E01 | CAP-1 | `sync/src/trade/`, `sync/src/chunk/`, `core/src/chunk-order.ts`, `sync/src/rare-jewels/`, `ops/pi/` | AD-45, AD-46 |
| E02 | CAP-2 | `contracts/src/rare-jewels/`, `tools/jewels-curate/`, `data/rare-jewels/tracked.json` | AD-44, AD-47, AD-52 |
| E03 | CAP-3 | `sync/src/rare-jewels/` and the `sync` shells | AD-44, AD-46, AD-48 |
| E04 | CAP-4, CAP-5 | `core/src/rare-jewels/` | AD-44, AD-49 |
| E05 | CAP-4, CAP-5, CAP-6 | `web/src/`, `tools/prune-pages.mjs` | AD-44, AD-50, AD-51, price checker AD-19 |
| E06 | CAP-7 | `core/src/rare-jewels/`, `web/src/rare-jewels/`, `tools/` | AD-44, AD-49, AD-50, AD-51, AD-53 |
| E07 | CAP-8 | `core/src/rare-jewels/`, `web/src/rare-jewels/` | AD-49, AD-51, AD-53, AD-54 |

## Cross-initiative changes to the price checker

The price checker documents hold these changes since spine revision 64 and PRD revision 53.

| Change | Where | Code to follow |
| --- | --- | --- |
| Rare-jewels submodules obey the one-way graph | AD-1 | E02: `depcruise.rules.mjs`, `tools/boundary-check/` |
| Rare-jewels files and their writers | AD-3 | E01, E02, E03 |
| The runner serves two profiles | AD-7, AD-12 | E01, E03 |
| Spread rule | AD-8 | E01 |
| `core` reads the search fields for Rare Jewels, and only a search with 0 results gives `no-listings` | AD-9 | E03, E04 |
| Crafting Bases shows the previous league under a label until the first price of the active league | AD-19, PRD FR-31 | E05 |
| The crafting-bases profile leaves out the `mirror` rate | AD-20, PRD FR-23 | E04, story 4.3 |
| Three more published files | AD-24 | E05 |
| Id allocation from AD-55 | *Retired AD map* | none |

## Explicitly deferred decisions

| Deferred | Owner | Revisit when |
| --- | --- | --- |
| Component layout and storage key names of the mode | E05 | Story design |
| File names inside `tools/jewels-curate/` | E02 | Story design |
| Fix of the `Sapphire` pool in the Weights File producer | Producer repository | Before anyone reads "unvalidated" as a defect of the list |
| Rare-jewel advice in the Advisor | PRD, *Later* | Stash review by hand is a bottleneck |
| Price trends | PRD, *Later* | The owner asks for them |
| The most to pay for a magic jewel | PRD, *Later* | The owner asks for it. It needs new searches on the sync host |
| Automatic pool updates from build statistics | E02 | Manual updates feel repetitive |

## Assumptions

The owner has not decided these. The PRD's PA-n entries hold the player-facing ones.

- **A-1 — Searches limit the pass, not fetches.** The observed fetch limit is more than three times wider. A pass sends at most one fetch for each search, also when almost every search finds a listing.
- **A-3 — The quality gate of AD-52 is enough.** All 21 graded cases pass in the seed run.
- **A-4 — The `Sapphire` pool can stay `partial`.** Nothing may require a `complete` pool.
- **A-5 — Only `no-listings` makes a scarce row.** An entry that no run searched gives no evidence.
- **A-8 — No `pinned` status.** The present pinned cap allows no pinned entry. See PRD PA-8.
- **A-10 — Curation limits.** The caps leave room for one full run of the present pools.
- **A-11 — Retirement of calibration cases.** The coordinator of the build set this working default: a stated reason retires a case. The builder chose the minimum of 10 positive and 5 negative cases. The coordinator added the minimum of two negative cases for each jewel type.
- **A-12 — The present search is not measured yet.** Each result should have the three modifiers, and some should have a fourth, on each jewel type. The coordinator checks this live after the merge, and story 3.3 records it.

A-9 is retired: no search uses the filter of GM-69. A-2 ended with the synergy summary. The ids are never reused.

## Open questions

- **OQ-49 — Search allowance with the session cookie.** The operator reads it from `sync:auth-status` after the first authenticated search on the host. E03's live pass needs it. It does not block E01, E02, E04 or E05.
